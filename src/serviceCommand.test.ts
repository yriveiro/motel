import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import type { DaemonStatus } from "./daemon.js"
import type { LaunchAgentManager, LaunchAgentStatus } from "./launchAgent.js"
import { MOTEL_SERVICE_ID } from "./registry.js"
import {
	parseServiceCommand,
	runServiceCommand,
	serviceUsage,
} from "./serviceCommand.js"

const daemonStatus = (): DaemonStatus => ({
	running: true,
	managed: true,
	service: MOTEL_SERVICE_ID,
	pid: 2000,
	url: "http://127.0.0.1:27686",
	databasePath: "/tmp/state/motel/telemetry.sqlite",
	workdir: "/tmp/state/motel",
	startedAt: null,
	version: "0.2.8",
	sameWorkdir: true,
	reason: null,
	logPath: "/tmp/state/motel/daemon.log",
	lockPath: "/tmp/state/motel/daemon.lock",
	registryPid: 2000,
	ingest: "ready",
})

const serviceStatus = (): LaunchAgentStatus => ({
	label: "dev.motel.local-server",
	plistPath:
		"/Users/motel-test/Library/LaunchAgents/dev.motel.local-server.plist",
	logPath: "/tmp/state/motel/launchd.log",
	configuration: "equivalent",
	configurationDetails: [],
	manager: "loaded",
	jobPid: 2000,
	lastExitStatus: 0,
	running: true,
	health: daemonStatus(),
	registryIdentity: "verified",
	missingExecutables: [],
	version: { cli: "0.2.8", server: "0.2.8", drift: false },
})

const fakeService = (
	calls: string[],
): LaunchAgentManager & { readonly calls: string[] } => {
	const status = serviceStatus()
	return {
		calls,
		available: true,
		status: Effect.sync(() => {
			calls.push("status")
			return status
		}),
		install: (replace) =>
			Effect.sync(() => {
				calls.push(`install:${replace}`)
				return status
			}),
		uninstall: Effect.sync(() => {
			calls.push("uninstall")
			return { removed: true, unloaded: true }
		}),
		start: Effect.sync(() => {
			calls.push("start")
			return status
		}),
		stop: Effect.sync(() => {
			calls.push("stop")
			return status
		}),
		restart: Effect.sync(() => {
			calls.push("restart")
			return status
		}),
	}
}

describe("parseServiceCommand", () => {
	test("routes empty and help forms to usage", () => {
		expect(parseServiceCommand([])).toEqual({ kind: "help" })
		expect(parseServiceCommand(["help"])).toEqual({ kind: "help" })
		expect(parseServiceCommand(["--help"])).toEqual({ kind: "help" })
		expect(parseServiceCommand(["install", "--help"])).toEqual({
			kind: "help",
		})
		expect(parseServiceCommand(["-h"])).toEqual({ kind: "help" })
		expect(parseServiceCommand(["status", "--help"])).toEqual({
			kind: "help",
		})
		expect(parseServiceCommand(["bogus", "--help"])).toEqual({
			kind: "help",
		})
	})

	test("parses install with and without replace", () => {
		expect(parseServiceCommand(["install"])).toEqual({
			kind: "install",
			replace: false,
		})
		expect(parseServiceCommand(["install", "--replace"])).toEqual({
			kind: "install",
			replace: true,
		})
	})

	test("parses status and uninstall", () => {
		expect(parseServiceCommand(["status"])).toEqual({ kind: "status" })
		expect(parseServiceCommand(["uninstall"])).toEqual({ kind: "uninstall" })
	})

	test("rejects unknown commands and extra arguments", () => {
		expect(parseServiceCommand(["install", "--bad"])).toEqual({
			kind: "invalid",
			message: "Unknown option: --bad",
		})
		expect(parseServiceCommand(["install", "foo"])).toEqual({
			kind: "invalid",
			message: "Unexpected argument: foo",
		})
		expect(parseServiceCommand(["status", "extra"])).toEqual({
			kind: "invalid",
			message: "motel service status takes no arguments.",
		})
		expect(parseServiceCommand(["unknown"])).toEqual({
			kind: "invalid",
			message: "Unknown service command: unknown",
		})
	})

	test("usage names the replace flag", () => {
		expect(serviceUsage).toContain("--replace")
	})
})

describe("runServiceCommand", () => {
	test("installs with and without replace", async () => {
		const calls: string[] = []
		const service = fakeService(calls)

		const first = await Effect.runPromise(
			runServiceCommand({ kind: "install", replace: false }, { service }),
		)
		const second = await Effect.runPromise(
			runServiceCommand({ kind: "install", replace: true }, { service }),
		)

		expect(first.kind).toBe("status")
		expect(second.kind).toBe("status")
		expect(calls).toEqual(["install:false", "install:true"])
	})

	test("reads status and uninstalls", async () => {
		const calls: string[] = []
		const service = fakeService(calls)

		const status = await Effect.runPromise(
			runServiceCommand({ kind: "status" }, { service }),
		)
		const uninstall = await Effect.runPromise(
			runServiceCommand({ kind: "uninstall" }, { service }),
		)

		expect(status.kind).toBe("status")
		expect(uninstall).toEqual({
			kind: "uninstall",
			result: { removed: true, unloaded: true },
		})
		expect(calls).toEqual(["status", "uninstall"])
	})

	test("refuses install and uninstall from an isolated runtime", async () => {
		const calls: string[] = []
		const service = fakeService(calls)
		const runtime = () => false

		await expect(
			Effect.runPromise(
				runServiceCommand(
					{ kind: "install", replace: false },
					{ service, runtime },
				),
			),
		).rejects.toThrow(/isolated runtime/)
		await expect(
			Effect.runPromise(
				runServiceCommand(
					{ kind: "install", replace: true },
					{ service, runtime },
				),
			),
		).rejects.toThrow(/isolated runtime/)
		await expect(
			Effect.runPromise(
				runServiceCommand({ kind: "uninstall" }, { service, runtime }),
			),
		).rejects.toThrow(/isolated runtime/)
		expect(calls).toEqual([])
	})

	test("allows status from an isolated runtime", async () => {
		const calls: string[] = []
		const service = fakeService(calls)

		const result = await Effect.runPromise(
			runServiceCommand({ kind: "status" }, { service, runtime: () => false }),
		)

		expect(result.kind).toBe("status")
		expect(calls).toEqual(["status"])
	})
})
