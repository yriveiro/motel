import { describe, expect, test } from "bun:test"
import { Effect } from "effect"
import type { DaemonStatus } from "./daemon.js"
import type { LaunchAgentStatus } from "./launchAgent.js"
import { MOTEL_SERVICE_ID } from "./registry.js"
import {
	createMotelLifecycle,
	usesLaunchAgentRuntime,
} from "./serviceLifecycle.js"

const daemonStatus = (overrides: Partial<DaemonStatus> = {}): DaemonStatus => ({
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
	...overrides,
})

const serviceStatus = (
	overrides: Partial<LaunchAgentStatus> = {},
): LaunchAgentStatus => ({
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
	...overrides,
})

const fakeService = (
	status: LaunchAgentStatus,
	calls: string[],
	available = true,
) => ({
	available,
	status: Effect.sync(() => {
		calls.push("service.status")
		return status
	}),
	start: Effect.sync(() => {
		calls.push("service.start")
		return status
	}),
	stop: Effect.sync(() => {
		calls.push("service.stop")
		return status
	}),
	restart: Effect.sync(() => {
		calls.push("service.restart")
		return status
	}),
})

const fakeDaemon = (status: DaemonStatus, calls: string[]) => ({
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
})

const identity = { environment: { XDG_STATE_HOME: "/tmp/state" } }

describe("usesLaunchAgentRuntime", () => {
	test("matches the default identity", () => {
		expect(usesLaunchAgentRuntime(identity)).toBe(true)
	})

	test("rejects isolated runtime, database, host, port, and URL overrides", () => {
		expect(usesLaunchAgentRuntime({ runtimeDir: "/tmp/isolated" })).toBe(false)
		expect(usesLaunchAgentRuntime({ databasePath: "/tmp/other.sqlite" })).toBe(
			false,
		)
		expect(usesLaunchAgentRuntime({ host: "0.0.0.0" })).toBe(false)
		expect(usesLaunchAgentRuntime({ port: 3000 })).toBe(false)
		expect(
			usesLaunchAgentRuntime({
				environment: {
					XDG_STATE_HOME: "/tmp/state",
					MOTEL_RUNTIME_DIR: "/tmp/isolated",
				},
			}),
		).toBe(false)
		expect(
			usesLaunchAgentRuntime({
				environment: {
					XDG_STATE_HOME: "/tmp/state",
					MOTEL_OTEL_BASE_URL: "http://localhost:3000",
				},
			}),
		).toBe(false)
	})

	test("rejects a divergent query URL even when the base URL is global", () => {
		expect(
			usesLaunchAgentRuntime({
				environment: {
					XDG_STATE_HOME: "/tmp/state",
					MOTEL_OTEL_BASE_URL: "http://127.0.0.1:27686",
					MOTEL_OTEL_QUERY_URL: "http://127.0.0.1:27687",
				},
			}),
		).toBe(false)
		expect(
			usesLaunchAgentRuntime({
				environment: {
					XDG_STATE_HOME: "/tmp/state",
					MOTEL_OTEL_BASE_URL: "https://127.0.0.1:27686",
				},
			}),
		).toBe(false)
		expect(
			usesLaunchAgentRuntime({
				environment: {
					XDG_STATE_HOME: "/tmp/state",
					MOTEL_OTEL_QUERY_URL: "not a url",
					MOTEL_OTEL_BASE_URL: "http://127.0.0.1:27686",
				},
			}),
		).toBe(false)
	})
})

describe("createMotelLifecycle", () => {
	test("routes a missing unloaded service to the daemon", async () => {
		const calls: string[] = []
		const daemon = daemonStatus({ running: false, managed: false })
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({ configuration: "missing", manager: "not-loaded" }),
				calls,
			),
			daemon: fakeDaemon(daemon, calls),
		})

		const result = await Effect.runPromise(lifecycle.start)

		expect(result).toEqual(daemon)
		expect(calls).toEqual(["service.status", "daemon.ensure"])
	})

	test("refuses a missing but loaded service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({ configuration: "missing", manager: "loaded" }),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await expect(Effect.runPromise(lifecycle.start)).rejects.toThrow(
			/loaded LaunchAgent job/,
		)
		expect(calls).toEqual(["service.status"])
	})

	test("starts an equivalent loaded service and projects its log path", async () => {
		const calls: string[] = []
		const service = serviceStatus()
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(service, calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		const result = await Effect.runPromise(lifecycle.start)

		expect(result.logPath).toBe(service.logPath)
		expect(calls).toEqual(["service.status", "service.start"])
	})

	test("refuses a divergent service with the replace hint", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({
					configuration: "divergent",
					configurationDetails: ["Label"],
				}),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await expect(Effect.runPromise(lifecycle.start)).rejects.toThrow(
			/install --replace/,
		)
	})

	test("stops an equivalent loaded service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus(), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.stop)

		expect(calls).toEqual(["service.status", "service.stop"])
	})

	test("stops a leftover detached daemon when the service is not loaded", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus({ manager: "not-loaded" }), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.stop)

		expect(calls).toEqual(["service.status", "daemon.stop"])
	})

	test("fails closed on unknown manager state", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus({ manager: "unknown" }), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		for (const operation of [
			lifecycle.start,
			lifecycle.stop,
			lifecycle.restart,
		]) {
			await expect(Effect.runPromise(operation)).rejects.toThrow(
				/Unable to determine/,
			)
		}
		expect(calls).toEqual([
			"service.status",
			"service.status",
			"service.status",
		])
	})

	test("never consults the service for a divergent query URL identity", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			environment: {
				XDG_STATE_HOME: "/tmp/state",
				MOTEL_OTEL_BASE_URL: "http://127.0.0.1:27686",
				MOTEL_OTEL_QUERY_URL: "http://127.0.0.1:27687",
			},
			service: fakeService(serviceStatus(), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.start)
		await Effect.runPromise(lifecycle.status)
		await Effect.runPromise(lifecycle.stop)
		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual([
			"daemon.ensure",
			"daemon.getStatus",
			"daemon.stop",
			"daemon.stop",
			"daemon.ensure",
		])
	})

	test("restarts a missing unloaded service through the daemon", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({ configuration: "missing", manager: "not-loaded" }),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual(["service.status", "daemon.stop", "daemon.ensure"])
	})

	test("starts an equivalent unloaded service on restart", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus({ manager: "not-loaded" }), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual(["service.status", "service.start"])
	})

	test("restarts an equivalent loaded service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus(), calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual(["service.status", "service.restart"])
	})

	test("refuses to stop a missing but loaded service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({ configuration: "missing", manager: "loaded" }),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await expect(Effect.runPromise(lifecycle.stop)).rejects.toThrow(
			/loaded LaunchAgent job/,
		)
		expect(calls).toEqual(["service.status"])
	})

	test("refuses to stop a divergent service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({
					configuration: "divergent",
					configurationDetails: ["Label"],
				}),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await expect(Effect.runPromise(lifecycle.stop)).rejects.toThrow(
			/install --replace/,
		)
		expect(calls).toEqual(["service.status"])
	})

	test("never falls through to PID control for a malformed service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(
				serviceStatus({
					configuration: "malformed",
					configurationDetails: ["invalid plist"],
					manager: "not-loaded",
				}),
				calls,
			),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		for (const operation of [
			lifecycle.start,
			lifecycle.stop,
			lifecycle.restart,
		]) {
			await expect(Effect.runPromise(operation)).rejects.toThrow(/malformed/)
		}
		expect(calls).toEqual([
			"service.status",
			"service.status",
			"service.status",
		])
	})

	test("routes to the daemon when the runtime is isolated", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			environment: {
				XDG_STATE_HOME: "/tmp/state",
				MOTEL_RUNTIME_DIR: "/tmp/isolated",
			},
			service: fakeService(serviceStatus(), calls, true),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.start)

		expect(calls).toEqual(["daemon.ensure"])
	})

	test("routes every operation to the daemon for an explicit isolated runtime directory without consulting the service", async () => {
		const calls: string[] = []
		const lifecycle = createMotelLifecycle({
			runtimeDir: "/tmp/motel-release-isolation",
			service: fakeService(serviceStatus(), calls, true),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		await Effect.runPromise(lifecycle.start)
		await Effect.runPromise(lifecycle.status)
		await Effect.runPromise(lifecycle.stop)
		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual([
			"daemon.ensure",
			"daemon.getStatus",
			"daemon.stop",
			"daemon.stop",
			"daemon.ensure",
		])
	})

	test("projects unknown state through status without failing", async () => {
		const calls: string[] = []
		const service = serviceStatus({ manager: "unknown" })
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(service, calls),
			daemon: fakeDaemon(daemonStatus(), calls),
		})

		const result = await Effect.runPromise(lifecycle.status)

		expect(result.logPath).toBe(service.logPath)
		expect(calls).toEqual(["service.status"])
	})

	test("routes every operation to the daemon when the service is unavailable", async () => {
		const calls: string[] = []
		const daemon = daemonStatus()
		const lifecycle = createMotelLifecycle({
			...identity,
			service: fakeService(serviceStatus(), calls, false),
			daemon: fakeDaemon(daemon, calls),
		})

		await Effect.runPromise(lifecycle.start)
		await Effect.runPromise(lifecycle.status)
		await Effect.runPromise(lifecycle.stop)
		await Effect.runPromise(lifecycle.restart)

		expect(calls).toEqual([
			"daemon.ensure",
			"daemon.getStatus",
			"daemon.stop",
			"daemon.stop",
			"daemon.ensure",
		])
	})
})
