import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import type { DaemonStatus } from "./daemon.js"
import {
	LaunchAgentError,
	type LaunchAgentManager,
	type LaunchAgentStatus,
} from "./launchAgent.js"
import { MOTEL_SERVICE_ID } from "./registry.js"
import { createMotelLifecycle } from "./serviceLifecycle.js"
import {
	createServiceManager,
	createUnsupportedServiceManager,
	ServiceError,
	type ServiceStatus,
} from "./serviceManager.js"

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

const launchAgentStatus = (): LaunchAgentStatus => ({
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

const expectedServiceStatus = (): ServiceStatus => {
	const { plistPath, manager, jobPid, health, ...rest } = launchAgentStatus()
	return {
		...rest,
		definitionPath: plistPath,
		state: manager,
		pid: jobPid,
		daemon: health,
	}
}

const fakeManager = (
	status: LaunchAgentStatus,
	calls: string[],
	available = true,
): LaunchAgentManager => {
	const record = (name: string) =>
		Effect.sync(() => {
			calls.push(name)
			return status
		})
	return {
		available,
		status: record("status"),
		install: (replace) => record(`install:${replace}`),
		uninstall: Effect.sync(() => {
			calls.push("uninstall")
			return { removed: true, unloaded: true }
		}),
		start: record("start"),
		stop: record("stop"),
		restart: record("restart"),
	}
}

describe("createServiceManager on unsupported platforms", () => {
	test.each(["linux", "win32"] as const)(
		"%s returns an unavailable manager failing with the neutral typed error",
		async (platform) => {
			const calls: string[] = []
			const manager = createServiceManager(platform, {
				manager: fakeManager(launchAgentStatus(), calls),
			})

			expect(manager.available).toBe(false)
			const operations: Array<Effect.Effect<unknown, ServiceError>> = [
				manager.status,
				manager.install(false),
				manager.uninstall,
				manager.start,
				manager.stop,
				manager.restart,
			]
			for (const operation of operations) {
				const error = await Effect.runPromise(Effect.flip(operation))
				expect(error).toBeInstanceOf(ServiceError)
				expect(error.reason).toBe("unsupported-platform")
				expect(error.message).toBe(
					"Motel service management is available only on macOS LaunchAgent hosts.",
				)
			}
			expect(calls).toEqual([])
		},
	)

	test("createUnsupportedServiceManager is unavailable without a platform", async () => {
		const manager = createUnsupportedServiceManager()

		expect(manager.available).toBe(false)
		await expect(Effect.runPromise(manager.status)).rejects.toThrow(
			"available only on macOS",
		)
	})
})

describe("createServiceManager on darwin wrapping the LaunchAgent adapter", () => {
	test("maps status fields to the neutral contract", async () => {
		const calls: string[] = []
		const manager = createServiceManager("darwin", {
			manager: fakeManager(launchAgentStatus(), calls),
		})

		expect(manager.available).toBe(true)
		expect(await Effect.runPromise(manager.status)).toEqual(
			expectedServiceStatus(),
		)
		expect(await Effect.runPromise(manager.install(true))).toEqual(
			expectedServiceStatus(),
		)
		expect(await Effect.runPromise(manager.start)).toEqual(
			expectedServiceStatus(),
		)
		expect(await Effect.runPromise(manager.stop)).toEqual(
			expectedServiceStatus(),
		)
		expect(await Effect.runPromise(manager.restart)).toEqual(
			expectedServiceStatus(),
		)
		expect(await Effect.runPromise(manager.uninstall)).toEqual({
			removed: true,
			unloaded: true,
		})
		expect(calls).toEqual([
			"status",
			"install:true",
			"start",
			"stop",
			"restart",
			"uninstall",
		])
	})

	test("passes through an unavailable adapter", () => {
		const manager = createServiceManager("darwin", {
			manager: fakeManager(launchAgentStatus(), [], false),
		})

		expect(manager.available).toBe(false)
	})

	test("maps adapter errors to ServiceError preserving the message", async () => {
		const sentinel = { detail: "original" }
		const cause = new LaunchAgentError(
			"plist-invalid",
			"invalid plist boom",
			sentinel,
		)
		const failing: LaunchAgentManager = {
			...fakeManager(launchAgentStatus(), []),
			status: Effect.fail(cause),
		}
		const manager = createServiceManager("darwin", { manager: failing })

		const error = await Effect.runPromise(Effect.flip(manager.status))
		expect(error).toBeInstanceOf(ServiceError)
		expect(error.reason).toBe("invalid-definition")
		expect(error.message).toBe("invalid plist boom")
		expect(error.cause).toBe(sentinel)
	})

	test("defaults to the host platform", () => {
		if (process.platform === "darwin") {
			expect(createServiceManager().available).toBe(true)
		} else {
			expect(createServiceManager().available).toBe(false)
		}
	})
})

describe("createMotelLifecycle fallback", () => {
	test("falls back to the daemon manager when the service is unsupported", async () => {
		const calls: string[] = []
		const status = daemonStatus()
		const daemon = {
			getStatus: Effect.sync(() => {
				calls.push("daemon.getStatus")
				return status
			}),
			ensure: Effect.sync(() => {
				calls.push("daemon.ensure")
				return status
			}),
			stop: Effect.sync(() => {
				calls.push("daemon.stop")
				return status
			}),
		}
		const lifecycle = createMotelLifecycle({
			service: createServiceManager("linux"),
			daemon,
		})

		expect(await Effect.runPromise(lifecycle.start)).toEqual(status)
		expect(await Effect.runPromise(lifecycle.status)).toEqual(status)
		expect(await Effect.runPromise(lifecycle.stop)).toEqual(status)
		expect(await Effect.runPromise(lifecycle.restart)).toEqual(status)
		expect(calls).toEqual([
			"daemon.ensure",
			"daemon.getStatus",
			"daemon.stop",
			"daemon.stop",
			"daemon.ensure",
		])
	})
})
