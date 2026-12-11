import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import type { createDaemonManager } from "./daemon.js"
import {
	LaunchAgentError,
	type LaunchAgentManager,
	type LaunchAgentStatus,
} from "./launchAgent.js"
import { MOTEL_SERVICE_ID } from "./registry.js"
import type { MotelLifecycle } from "./serviceLifecycle.js"
import {
	type ConflictingDaemonStatus,
	readDaemonStatus,
	startDaemon,
	stopConflictingDaemon,
} from "./startupLifecycle.js"

const conflictStatus = (
	overrides: Partial<ConflictingDaemonStatus> = {},
): ConflictingDaemonStatus => ({
	running: true,
	managed: false,
	service: MOTEL_SERVICE_ID,
	pid: 91744,
	url: "http://127.0.0.1:27686",
	databasePath: "/tmp/motel-test/telemetry.sqlite",
	workdir: "/tmp/motel-test",
	startedAt: null,
	version: null,
	sameWorkdir: false,
	reason:
		"Port 27686 is serving motel with /tmp/motel-test/telemetry.sqlite, expected another database.",
	logPath: "/tmp/motel-test/daemon.log",
	lockPath: "/tmp/motel-test/daemon.lock",
	registryPid: null,
	ingest: "ready",
	...overrides,
})

const serviceStatus = (
	overrides: Partial<LaunchAgentStatus> = {},
): LaunchAgentStatus => ({
	label: "dev.motel.local-server",
	plistPath:
		"/Users/motel-test/Library/LaunchAgents/dev.motel.local-server.plist",
	logPath: "/tmp/motel-test/launchd.log",
	configuration: "equivalent",
	configurationDetails: [],
	manager: "loaded",
	jobPid: 91744,
	lastExitStatus: 0,
	running: true,
	health: conflictStatus(),
	registryIdentity: "verified",
	missingExecutables: [],
	version: { cli: "0.2.8", server: "0.2.8", drift: false },
	...overrides,
})

const fakeService = (
	status: LaunchAgentStatus | LaunchAgentError,
	calls: string[],
	available = true,
): Pick<LaunchAgentManager, "available" | "status" | "stop"> => ({
	available,
	status:
		status instanceof LaunchAgentError
			? Effect.fail(status)
			: Effect.sync(() => {
					calls.push("service.status")
					return status
				}),
	stop: Effect.sync(() => {
		calls.push("service.stop")
		return serviceStatus()
	}),
})

const fakeManager = (
	calls: string[],
	observed: Array<{
		readonly workdir?: string
		readonly databasePath?: string
		readonly port?: number
	}> = [],
) =>
	((options: {
		readonly workdir?: string
		readonly databasePath?: string
		readonly port?: number
	}) => {
		observed.push(options)
		return {
			stop: Effect.sync(() => {
				calls.push("daemon.stop")
				return conflictStatus()
			}),
		}
	}) as unknown as typeof createDaemonManager

describe("stopConflictingDaemon", () => {
	test("boots out a matching loaded service on the global runtime", async () => {
		const calls: string[] = []
		await stopConflictingDaemon(conflictStatus(), {
			service: fakeService(serviceStatus(), calls),
			createManager: fakeManager(calls),
			runtime: () => true,
		})

		expect(calls).toEqual(["service.status", "service.stop"])
	})

	test("refuses to boot out a launchd child from an isolated runtime", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(serviceStatus(), calls),
				createManager: fakeManager(calls),
				runtime: () => false,
			}),
		).rejects.toThrow(/isolated runtime/)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses when the launchd job belongs to a different process", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(serviceStatus({ jobPid: 80000 }), calls),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/different process/)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses when a loaded job has no pid to match", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(
					serviceStatus({ manager: "loaded", jobPid: null }),
					calls,
				),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/definition is present/)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses when launchctl state is unknown", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(serviceStatus({ manager: "unknown" }), calls),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/inspected reliably/)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses when a definition is present but not loaded", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(
					serviceStatus({ manager: "not-loaded", jobPid: null }),
					calls,
				),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/definition is present/)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses a loaded job with no definition and no pid", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(
					serviceStatus({
						configuration: "missing",
						manager: "loaded",
						jobPid: null,
					}),
					calls,
				),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/motel service uninstall/)
		expect(calls).toEqual(["service.status"])
	})

	test("stops a detached daemon when no definition is present", async () => {
		const calls: string[] = []
		const observed: Array<{
			readonly workdir?: string
			readonly databasePath?: string
			readonly port?: number
		}> = []
		await stopConflictingDaemon(conflictStatus(), {
			service: fakeService(
				serviceStatus({
					configuration: "missing",
					manager: "not-loaded",
					jobPid: null,
				}),
				calls,
			),
			createManager: fakeManager(calls, observed),
			runtime: () => true,
		})

		expect(calls).toEqual(["service.status", "daemon.stop"])
		expect(observed).toEqual([
			{
				workdir: "/tmp/motel-test",
				databasePath: "/tmp/motel-test/telemetry.sqlite",
				port: 27686,
			},
		])
	})

	test("falls through to the detached manager when the service is unavailable", async () => {
		const calls: string[] = []
		await stopConflictingDaemon(conflictStatus(), {
			service: fakeService(serviceStatus(), calls, false),
			createManager: fakeManager(calls),
			runtime: () => true,
		})

		expect(calls).toEqual(["daemon.stop"])
	})

	test("refuses when service inspection fails", async () => {
		const calls: string[] = []
		await expect(
			stopConflictingDaemon(conflictStatus(), {
				service: fakeService(
					new LaunchAgentError("command-failed", "launchctl print failed"),
					calls,
				),
				createManager: fakeManager(calls),
				runtime: () => true,
			}),
		).rejects.toThrow(/can be inspected: launchctl print failed/)
		expect(calls).toEqual([])
	})
})

describe("readDaemonStatus and startDaemon", () => {
	test("delegate to the supplied lifecycle", async () => {
		const status = conflictStatus()
		const lifecycle = {
			status: Effect.succeed(status),
			start: Effect.succeed(status),
			stop: Effect.succeed(status),
			restart: Effect.succeed(status),
		} as MotelLifecycle

		expect(await readDaemonStatus(lifecycle)).toEqual(status)
		expect(await startDaemon(lifecycle)).toEqual(status)
	})

	test("starts only through the supplied lifecycle start effect", async () => {
		const events: string[] = []
		const status = conflictStatus()
		const record = (name: string) =>
			Effect.sync(() => {
				events.push(name)
				return status
			})
		const lifecycle = {
			status: record("lifecycle:status"),
			start: record("lifecycle:start"),
			stop: record("lifecycle:stop"),
			restart: record("lifecycle:restart"),
		} as MotelLifecycle

		await startDaemon(lifecycle)

		expect(events).toEqual(["lifecycle:start"])
	})
})
