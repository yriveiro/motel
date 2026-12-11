import { describe, expect, test } from "bun:test"
import * as path from "node:path"
import { Effect } from "effect"
import type { DaemonStatus } from "./daemon.js"
import {
	buildLaunchAgentSpec,
	createLaunchAgentManager,
	LaunchAgentError,
	type LaunchAgentOperations,
	type LaunchAgentSpec,
} from "./launchAgent.js"
import { MOTEL_SERVICE_ID } from "./registry.js"

const spec = buildLaunchAgentSpec({
	home: "/Users/motel-test",
	environment: {},
})

const plistValue = (value: LaunchAgentSpec) => ({
	Label: value.label,
	ProgramArguments: [...value.programArguments],
	WorkingDirectory: value.workingDirectory,
	EnvironmentVariables: { ...value.environment },
	RunAtLoad: true,
	KeepAlive: true,
	ProcessType: value.processType,
	StandardOutPath: value.logPath,
	StandardErrorPath: value.logPath,
})

const baseHealth = (): DaemonStatus => ({
	running: false,
	managed: false,
	service: null,
	pid: null,
	url: spec.identity.baseUrl,
	databasePath: spec.identity.databasePath,
	workdir: spec.identity.runtimeDir,
	startedAt: null,
	version: null,
	sameWorkdir: true,
	reason: null,
	logPath: spec.logPath,
	lockPath: path.join(spec.identity.runtimeDir, "daemon.lock"),
	registryPid: null,
	ingest: "ready",
})

const ok = { exitCode: 0, stdout: "", stderr: "" }

const makeHarness = (
	options: {
		readonly installed?: boolean
		readonly plist?: Record<string, unknown> | null
		readonly expectedPlist?: Record<string, unknown>
		readonly launchctl?: "loaded" | "not-loaded" | "unknown"
		readonly launchctlPrint?: {
			readonly exitCode: number
			readonly stdout?: string
			readonly stderr?: string
		}
		readonly health?: Partial<DaemonStatus>
		readonly lintFails?: boolean
		readonly programExists?: boolean
		readonly bootoutFails?: boolean
		readonly malformed?: boolean
		readonly plutilFails?: boolean
		readonly platform?: NodeJS.Platform
		readonly ingestAfterPolls?: number
	} = {},
) => {
	let installed = options.installed ?? false
	let plist = options.plist ?? null
	let malformed = options.malformed ?? false
	let launchctl = options.launchctl ?? "not-loaded"
	let health: DaemonStatus = { ...baseHealth(), ...options.health }
	const commands: string[] = []
	const events: string[] = []
	const files = new Set<string>()
	let writes = 0
	let written = ""
	let touches = 0
	let statusPolls = 0
	const expectedPlist = options.expectedPlist ?? plistValue(spec)

	const operations: LaunchAgentOperations = {
		platform: options.platform ?? "darwin",
		exists: async (file) => {
			touches += 1
			if (file === spec.plistPath) return installed
			if (
				file === spec.programArguments[0] ||
				file === spec.programArguments[1]
			) {
				return options.programExists ?? true
			}
			return files.has(file)
		},
		mkdir: async () => undefined,
		writeFile: async (file, contents) => {
			events.push("writeFile")
			writes += 1
			written = contents
			files.add(file)
		},
		rename: async (from, to) => {
			events.push(`rename:${to}`)
			files.delete(from)
			if (to === spec.plistPath) {
				installed = true
				malformed = false
				plist = expectedPlist
			}
		},
		unlink: async (file) => {
			events.push(`unlink:${file}`)
			files.delete(file)
			if (file === spec.plistPath) installed = false
		},
		run: async (command, args) => {
			const joined = [command, ...args].join(" ")
			commands.push(joined)
			events.push(`run:${joined}`)
			if (command === "plutil" && args[0] === "-lint") {
				return options.lintFails
					? { exitCode: 1, stdout: "", stderr: "bad plist" }
					: { exitCode: 0, stdout: "OK", stderr: "" }
			}
			if (command === "plutil" && args[0] === "-convert") {
				if (options.plutilFails) {
					return { exitCode: 1, stdout: "", stderr: "invalid plist" }
				}
				if (malformed) {
					return { exitCode: 0, stdout: "{", stderr: "" }
				}
				if (!installed || plist === null) {
					return { exitCode: 1, stdout: "", stderr: "missing" }
				}
				return { exitCode: 0, stdout: JSON.stringify(plist), stderr: "" }
			}
			if (command === "launchctl" && args[0] === "print") {
				if (options.launchctlPrint) {
					return {
						exitCode: options.launchctlPrint.exitCode,
						stdout: options.launchctlPrint.stdout ?? "",
						stderr: options.launchctlPrint.stderr ?? "",
					}
				}
				if (launchctl === "unknown") {
					return { exitCode: 1, stdout: "", stderr: "unexpected state" }
				}
				if (launchctl === "loaded") {
					const pid = health.running ? `pid = ${health.pid ?? 2000}\n` : ""
					return {
						exitCode: 0,
						stdout: `state = ${health.running ? "running" : "stopped"}\n${pid}last exit code = 0`,
						stderr: "",
					}
				}
				return {
					exitCode: 113,
					stdout: "",
					stderr: "Could not find service",
				}
			}
			if (command === "launchctl" && args[0] === "bootstrap") {
				launchctl = "loaded"
				health = {
					...health,
					running: true,
					managed: true,
					service: MOTEL_SERVICE_ID,
					pid: 2000,
					registryPid: 2000,
					version: "0.2.8",
				}
				return ok
			}
			if (command === "launchctl" && args[0] === "enable") return ok
			if (command === "launchctl" && args[0] === "kickstart") {
				health = {
					...health,
					running: true,
					managed: true,
					service: MOTEL_SERVICE_ID,
					pid: 2000,
					registryPid: 2000,
					version: "0.2.8",
				}
				return ok
			}
			if (command === "launchctl" && args[0] === "bootout") {
				if (options.bootoutFails) {
					return { exitCode: 1, stdout: "", stderr: "bootout failed" }
				}
				launchctl = "not-loaded"
				health = {
					...health,
					running: false,
					managed: false,
					pid: null,
					registryPid: null,
				}
				return ok
			}
			return ok
		},
		getDaemonStatus: async () => {
			touches += 1
			statusPolls += 1
			if (
				options.ingestAfterPolls !== undefined &&
				statusPolls > options.ingestAfterPolls
			) {
				health = { ...health, ingest: "ready" }
			}
			return health
		},
		stopDaemon: async () => {
			commands.push("daemon stop")
			health = {
				...health,
				running: false,
				managed: false,
				pid: null,
				registryPid: null,
			}
			return health
		},
		version: "0.2.8",
	}

	const manager = createLaunchAgentManager({
		spec,
		operations,
		readinessTimeoutMs: 100,
		readinessPollMs: 1,
	})

	return {
		manager,
		commands,
		events,
		files,
		get installed() {
			return installed
		},
		get plist() {
			return plist
		},
		get writes() {
			return writes
		},
		get written() {
			return written
		},
		get touches() {
			return touches
		},
		get statusPolls() {
			return statusPolls
		},
	}
}

describe("LaunchAgent manager", () => {
	test("reports a missing service without failing", async () => {
		const harness = makeHarness()
		const status = await Effect.runPromise(harness.manager.status)

		expect(status.configuration).toBe("missing")
		expect(status.manager).toBe("not-loaded")
		expect(status.running).toBe(false)
		expect(status.jobPid).toBeNull()
	})

	test("reports a plutil parse failure as a malformed configuration diagnostic", async () => {
		const harness = makeHarness({ installed: true, plutilFails: true })

		const status = await Effect.runPromise(harness.manager.status)

		expect(status.configuration).toBe("malformed")
		expect(status.configurationDetails).toEqual(["invalid plist"])
		expect(status.manager).toBe("not-loaded")
	})

	test("probes launchctl print for a divergent definition", async () => {
		const harness = makeHarness({
			installed: true,
			plist: { ...plistValue(spec), Label: "other" },
			launchctl: "loaded",
		})

		const status = await Effect.runPromise(harness.manager.status)

		expect(status.configuration).toBe("divergent")
		expect(status.configurationDetails).toEqual(["Label"])
		expect(status.manager).toBe("loaded")
		expect(
			harness.commands.some((command) =>
				command.startsWith(`launchctl print ${spec.target}`),
			),
		).toBe(true)
	})

	test("installs a fresh service and waits for readiness", async () => {
		const harness = makeHarness()
		const status = await Effect.runPromise(harness.manager.install(false))

		expect(harness.manager.available).toBe(true)
		expect(status.configuration).toBe("equivalent")
		expect(status.manager).toBe("loaded")
		expect(status.running).toBe(true)
		expect(harness.writes).toBe(1)
		expect(
			harness.commands.some((command) => command.startsWith("plutil -lint -s")),
		).toBe(true)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(true)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl enable"),
			),
		).toBe(true)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl kickstart -k"),
			),
		).toBe(true)
	})

	test("does not report success until the daemon can ingest", async () => {
		const harness = makeHarness({
			health: { ingest: "starting" },
			ingestAfterPolls: 3,
		})
		const status = await Effect.runPromise(harness.manager.install(false))

		expect(status.running).toBe(true)
		expect(status.health.ingest).toBe("ready")
		expect(harness.statusPolls).toBeGreaterThan(3)
	})

	test("fails install when the daemon never becomes ingest-ready", async () => {
		const harness = makeHarness({ health: { ingest: "starting" } })

		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(/did not become ready/)
	})

	test("refuses a divergent plist unless replace is set", async () => {
		const harness = makeHarness({
			installed: true,
			plist: { ...plistValue(spec), Label: "other" },
		})

		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(/diverges/)

		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(false)
		expect(harness.writes).toBe(0)
	})

	test("loads an equivalent but unloaded definition", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "not-loaded",
		})

		const status = await Effect.runPromise(harness.manager.install(false))

		expect(status.configuration).toBe("equivalent")
		expect(harness.writes).toBe(0)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(true)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl kickstart -k"),
			),
		).toBe(true)
	})

	test("preserves installed retention on replace", async () => {
		const installedPlist = {
			...plistValue(spec),
			Label: "other",
			EnvironmentVariables: {
				...spec.environment,
				MOTEL_OTEL_RETENTION_HOURS: "24",
			},
		}
		const expectedPlist = {
			...plistValue(spec),
			EnvironmentVariables: {
				...spec.environment,
				MOTEL_OTEL_RETENTION_HOURS: "24",
			},
		}
		const harness = makeHarness({
			installed: true,
			plist: installedPlist,
			expectedPlist,
		})

		const status = await Effect.runPromise(harness.manager.install(true))

		expect(status.configuration).toBe("equivalent")
		expect(harness.plist?.EnvironmentVariables).toMatchObject({
			MOTEL_OTEL_RETENTION_HOURS: "24",
		})
		expect(harness.written).toContain("<key>MOTEL_OTEL_RETENTION_HOURS</key>")
		expect(harness.written).toContain("<string>24</string>")
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootout"),
			),
		).toBe(true)
	})

	test("stops a same-identity detached daemon before install", async () => {
		const harness = makeHarness({
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 3000,
				registryPid: 3000,
			},
		})

		const status = await Effect.runPromise(harness.manager.install(false))

		expect(harness.commands).toContain("daemon stop")
		expect(status.running).toBe(true)
	})

	test("rejects a conflicting daemon on the same port", async () => {
		const harness = makeHarness({
			health: {
				running: false,
				managed: false,
				service: MOTEL_SERVICE_ID,
				pid: 3000,
				registryPid: 3000,
				databasePath: "/tmp/other.sqlite",
				reason:
					"Port 27686 is serving motel with /tmp/other.sqlite, expected the service database.",
			},
		})

		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(/serving motel/)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(false)
	})

	test("fails closed on unknown launchctl state", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "unknown",
		})

		await expect(
			Effect.runPromise(harness.manager.install(true)),
		).rejects.toThrow(/unknown/)
		await expect(Effect.runPromise(harness.manager.start)).rejects.toThrow(
			/unknown/,
		)
		await expect(Effect.runPromise(harness.manager.stop)).rejects.toThrow(
			/unknown/,
		)
		await expect(Effect.runPromise(harness.manager.restart)).rejects.toThrow(
			/unknown/,
		)
		await expect(Effect.runPromise(harness.manager.uninstall)).rejects.toThrow(
			/unknown/,
		)
		expect(harness.installed).toBe(true)
		expect(
			harness.commands.some((command) =>
				/launchctl (bootstrap|bootout|kickstart)|daemon stop/.test(command),
			),
		).toBe(false)
		expect(harness.writes).toBe(0)
	})

	test("classifies launchctl print exit 113 as not-loaded", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctlPrint: { exitCode: 113, stderr: "unrelated failure" },
		})

		const status = await Effect.runPromise(harness.manager.status)

		expect(status.manager).toBe("not-loaded")
		expect(status.jobPid).toBeNull()
	})

	test("classifies ESRCH and No such process print failures as not-loaded", async () => {
		for (const stderr of [
			'Could not find service "dev.motel.local-server": ESRCH',
			"No such process",
		]) {
			const harness = makeHarness({
				installed: true,
				plist: plistValue(spec),
				launchctlPrint: { exitCode: 1, stderr },
			})

			const status = await Effect.runPromise(harness.manager.status)

			expect(status.manager).toBe("not-loaded")
		}
	})

	test("classifies an unrecognized launchctl print failure as unknown", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctlPrint: { exitCode: 1, stderr: "permission denied" },
		})

		const status = await Effect.runPromise(harness.manager.status)

		expect(status.manager).toBe("unknown")
		expect(status.jobPid).toBeNull()
	})

	test("stops and uninstalls a loaded service", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 2000,
				registryPid: 2000,
				version: "0.2.8",
			},
		})

		const stopped = await Effect.runPromise(harness.manager.stop)
		expect(stopped.running).toBe(false)
		expect(stopped.manager).toBe("not-loaded")

		const uninstalled = await Effect.runPromise(harness.manager.uninstall)
		expect(uninstalled).toEqual({ removed: true, unloaded: false })
		expect(harness.installed).toBe(false)
	})

	test("refuses to install when the rendered plist does not lint", async () => {
		const harness = makeHarness({ lintFails: true })

		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(/bad plist/)
		expect(harness.installed).toBe(false)
	})

	test("accepts an equivalent loaded healthy service without rewriting", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 2000,
				registryPid: 2000,
				version: "0.2.8",
			},
		})

		const status = await Effect.runPromise(harness.manager.install(false))

		expect(status.configuration).toBe("equivalent")
		expect(harness.writes).toBe(0)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(false)
	})

	test("starts a loaded but stopped service", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
		})

		const status = await Effect.runPromise(harness.manager.start)

		expect(status.running).toBe(true)
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl kickstart -k"),
			),
		).toBe(true)
	})

	test("bootstraps an unloaded service before restarting it", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "not-loaded",
		})

		const status = await Effect.runPromise(harness.manager.restart)

		expect(status.running).toBe(true)
		const bootstrap = harness.commands.findIndex((command) =>
			command.startsWith("launchctl bootstrap"),
		)
		const enable = harness.commands.findIndex((command) =>
			command.startsWith("launchctl enable"),
		)
		const kickstart = harness.commands.findIndex((command) =>
			command.startsWith("launchctl kickstart -k"),
		)
		expect(bootstrap).toBeGreaterThan(-1)
		expect(enable).toBeGreaterThan(bootstrap)
		expect(kickstart).toBeGreaterThan(enable)
	})

	test("replaces a malformed plist when replace is set", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			malformed: true,
		})

		const status = await Effect.runPromise(harness.manager.install(true))

		expect(status.configuration).toBe("equivalent")
		expect(harness.writes).toBe(1)
	})

	test("uninstalls an orphan loaded job with no plist", async () => {
		const harness = makeHarness({
			installed: false,
			launchctl: "loaded",
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 2000,
				registryPid: 2000,
				version: "0.2.8",
			},
		})

		const result = await Effect.runPromise(harness.manager.uninstall)

		expect(result).toEqual({ removed: false, unloaded: true })
		expect(harness.commands).toContain(`launchctl bootout ${spec.target}`)
	})

	test("does not unlink the plist when bootout fails", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
			bootoutFails: true,
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 2000,
				registryPid: 2000,
				version: "0.2.8",
			},
		})

		await expect(Effect.runPromise(harness.manager.stop)).rejects.toThrow(
			/bootout failed/,
		)
		expect(harness.installed).toBe(true)
	})

	test("refuses install when the service executable is missing", async () => {
		const harness = makeHarness({ programExists: false })

		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(/required executable is missing/)
		const missingExecutable = spec.programArguments[1]
		expect(missingExecutable).toBeDefined()
		await expect(
			Effect.runPromise(harness.manager.install(false)),
		).rejects.toThrow(missingExecutable ?? "")
		expect(harness.writes).toBe(0)
		expect(harness.commands).toEqual([])
	})

	test.each(["linux", "win32"] as const)(
		"fails closed on %s hosts without spawning anything",
		async (platform) => {
			const harness = makeHarness({ platform })

			expect(harness.manager.available).toBe(false)
			const operations: Array<Effect.Effect<unknown, LaunchAgentError>> = [
				harness.manager.status,
				harness.manager.install(false),
				harness.manager.uninstall,
				harness.manager.start,
				harness.manager.stop,
				harness.manager.restart,
			]
			for (const operation of operations) {
				const error = await Effect.runPromise(Effect.flip(operation))
				expect(error).toBeInstanceOf(LaunchAgentError)
				expect(error.reason).toBe("unsupported-platform")
				expect(error.message).toBe(
					"Motel service management is available only on macOS LaunchAgent hosts.",
				)
			}
			expect(harness.commands).toEqual([])
			expect(harness.events).toEqual([])
			expect(harness.writes).toBe(0)
			expect(harness.touches).toBe(0)
		},
	)

	test("boots out the loaded target before replacing a divergent plist on install", async () => {
		const harness = makeHarness({
			installed: true,
			plist: { ...plistValue(spec), Label: "other" },
			launchctl: "loaded",
		})

		const status = await Effect.runPromise(harness.manager.install(true))

		expect(status.configuration).toBe("equivalent")
		const bootout = harness.events.indexOf(
			`run:launchctl bootout ${spec.target}`,
		)
		expect(bootout).toBeGreaterThan(-1)
		expect(
			harness.events.indexOf(`run:launchctl print ${spec.target}`),
		).toBeLessThan(bootout)
		expect(harness.events.indexOf("writeFile")).toBeGreaterThan(bootout)
		expect(harness.events.indexOf(`rename:${spec.plistPath}`)).toBeGreaterThan(
			bootout,
		)
		expect(
			harness.events.indexOf(
				`run:launchctl bootstrap ${spec.domain} ${spec.plistPath}`,
			),
		).toBeGreaterThan(bootout)
		expect(
			harness.commands.some((command) =>
				command.startsWith(`launchctl bootout ${spec.domain} `),
			),
		).toBe(false)
	})

	test("aborts install replacement before writing when target bootout fails", async () => {
		const harness = makeHarness({
			installed: true,
			plist: { ...plistValue(spec), Label: "other" },
			launchctl: "loaded",
			bootoutFails: true,
		})

		await expect(
			Effect.runPromise(harness.manager.install(true)),
		).rejects.toThrow(/bootout failed/)

		expect(harness.commands).toContain(`launchctl bootout ${spec.target}`)
		expect(harness.writes).toBe(0)
		expect(harness.events).not.toContain("writeFile")
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootstrap"),
			),
		).toBe(false)
		expect(harness.installed).toBe(true)
		expect(harness.plist?.Label).toBe("other")
	})

	test("boots out the loaded target before unlinking on stop and uninstall", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
			health: {
				running: true,
				managed: true,
				service: MOTEL_SERVICE_ID,
				pid: 2000,
				registryPid: 2000,
				version: "0.2.8",
			},
		})

		await Effect.runPromise(harness.manager.stop)
		expect(harness.events).toContain(`run:launchctl bootout ${spec.target}`)
		expect(
			harness.commands.some((command) =>
				command.startsWith(`launchctl bootout ${spec.domain} `),
			),
		).toBe(false)

		const removal = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
		})
		const result = await Effect.runPromise(removal.manager.uninstall)
		expect(result).toEqual({ removed: true, unloaded: true })
		const bootout = removal.events.indexOf(
			`run:launchctl bootout ${spec.target}`,
		)
		expect(bootout).toBeGreaterThan(-1)
		expect(removal.events.indexOf(`unlink:${spec.plistPath}`)).toBeGreaterThan(
			bootout,
		)
		expect(removal.installed).toBe(false)
	})

	test("does not unlink the plist when uninstall bootout fails", async () => {
		const harness = makeHarness({
			installed: true,
			plist: plistValue(spec),
			launchctl: "loaded",
			bootoutFails: true,
		})

		await expect(Effect.runPromise(harness.manager.uninstall)).rejects.toThrow(
			/bootout failed/,
		)

		expect(harness.commands).toContain(`launchctl bootout ${spec.target}`)
		expect(harness.events).not.toContain(`unlink:${spec.plistPath}`)
		expect(harness.installed).toBe(true)
	})

	test("keeps uninstall a no-op when neither plist nor job is present", async () => {
		const harness = makeHarness({ installed: false, launchctl: "not-loaded" })

		const result = await Effect.runPromise(harness.manager.uninstall)

		expect(result).toEqual({ removed: false, unloaded: false })
		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootout"),
			),
		).toBe(false)
		expect(harness.events).not.toContain(`unlink:${spec.plistPath}`)
	})

	test("refuses to stop a divergent loaded service without bootout", async () => {
		const harness = makeHarness({
			installed: true,
			plist: { ...plistValue(spec), Label: "other" },
			launchctl: "loaded",
		})

		await expect(Effect.runPromise(harness.manager.stop)).rejects.toThrow(
			/Cannot stop/,
		)

		expect(
			harness.commands.some((command) =>
				command.startsWith("launchctl bootout"),
			),
		).toBe(false)
		expect(harness.writes).toBe(0)
	})
})
