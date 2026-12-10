import { describe, expect, test } from "bun:test"
import { randomUUID } from "node:crypto"
import { existsSync, promises as fsp } from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { Effect } from "effect"
import type { DaemonStatus } from "./daemon.js"
import {
	buildLaunchAgentSpec,
	createLaunchAgentManager,
	defaultLaunchAgentOperations,
	type LaunchAgentOperations,
	type LaunchAgentSpec,
	renderLaunchAgentPlist,
} from "./launchAgent.js"
import { MOTEL_SERVICE_ID, MOTEL_VERSION } from "./registry.js"

const enabled =
	process.platform === "darwin" && process.env.MOTEL_LAUNCHD_INTEGRATION === "1"

const domain = `gui/${process.getuid?.() ?? 0}`

const preflight = async (): Promise<string | null> => {
	try {
		const process = Bun.spawn({
			cmd: ["launchctl", "print", domain],
			stdout: "pipe",
			stderr: "pipe",
		})
		const [exitCode, stderr] = await Promise.all([
			process.exited,
			new Response(process.stderr).text(),
		])
		return exitCode === 0
			? null
			: stderr.trim() || `launchctl print ${domain} exited ${exitCode}`
	} catch (error) {
		return error instanceof Error ? error.message : String(error)
	}
}

const skipReason = enabled
	? await preflight()
	: "MOTEL_LAUNCHD_INTEGRATION=1 is required on macOS"

if (enabled && skipReason !== null) {
	console.warn(`launchd integration suite did not run: ${skipReason}`)
}

describe.skipIf(skipReason !== null)("launchAgent launchd integration", () => {
	test("installs, reports, stops, starts, and uninstalls a temporary LaunchAgent", async () => {
		const label = `dev.motel.test-${randomUUID()}`
		const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "motel-launchd-"))
		const spec: LaunchAgentSpec = {
			...buildLaunchAgentSpec({ home: os.homedir(), environment: {} }),
			label,
			target: `${domain}/${label}`,
			plistPath: path.join(dir, `${label}.plist`),
			workingDirectory: dir,
			logPath: path.join(dir, "test.log"),
			identity: {
				runtimeDir: dir,
				databasePath: path.join(dir, "telemetry.sqlite"),
				baseUrl: "http://127.0.0.1:27699",
				host: "127.0.0.1",
				port: 27699,
			},
			programArguments: ["/bin/sh", "-c", "sleep 30"],
		}
		const base = defaultLaunchAgentOperations(spec)
		const operations: Partial<LaunchAgentOperations> = {
			// The `sleep` child cannot serve `/api/health`, so report the daemon
			// as running for exactly as long as launchd holds the job.
			getDaemonStatus: async (): Promise<DaemonStatus> => {
				const printed = await base.run("launchctl", ["print", spec.target])
				const loaded = printed.exitCode === 0
				const pid = Number.parseInt(
					printed.stdout.match(/^\s*pid\s*=\s*(\d+)\s*$/m)?.[1] ?? "",
					10,
				)
				return {
					running: loaded,
					managed: true,
					service: MOTEL_SERVICE_ID,
					pid: Number.isFinite(pid) ? pid : null,
					url: spec.identity.baseUrl,
					databasePath: spec.identity.databasePath,
					workdir: spec.identity.runtimeDir,
					startedAt: null,
					version: MOTEL_VERSION,
					sameWorkdir: true,
					reason: null,
					logPath: spec.logPath,
					lockPath: path.join(spec.identity.runtimeDir, "daemon.lock"),
					registryPid: null,
				}
			},
			probeIngest: async () => true,
		}
		const manager = createLaunchAgentManager({
			spec,
			operations,
			readinessTimeoutMs: 10_000,
			readinessPollMs: 50,
		})
		const print = () => base.run("launchctl", ["print", spec.target])

		try {
			const installed = await Effect.runPromise(manager.install(false))
			expect(installed.configuration).toBe("equivalent")
			expect(installed.manager).toBe("loaded")
			expect(typeof installed.jobPid).toBe("number")

			const lint = await base.run("plutil", ["-lint", "-s", spec.plistPath])
			expect(lint.exitCode).toBe(0)
			const converted = await base.run("plutil", [
				"-convert",
				"json",
				"-o",
				"-",
				spec.plistPath,
			])
			expect(converted.exitCode).toBe(0)
			const parsed = JSON.parse(converted.stdout) as Record<string, unknown>
			expect(parsed.Label).toBe(label)
			expect(parsed.ProgramArguments).toEqual(spec.programArguments)
			expect(await fsp.readFile(spec.plistPath, "utf8")).toBe(
				renderLaunchAgentPlist(spec),
			)

			const status = await Effect.runPromise(manager.status)
			expect(status.manager).toBe("loaded")
			expect(status.jobPid).not.toBeNull()

			const stopped = await Effect.runPromise(manager.stop)
			expect(stopped.manager).toBe("not-loaded")
			expect((await print()).exitCode).toBe(113)

			const started = await Effect.runPromise(manager.start)
			expect(started.manager).toBe("loaded")
			expect(started.jobPid).not.toBeNull()

			const uninstalled = await Effect.runPromise(manager.uninstall)
			expect(uninstalled).toEqual({ removed: true, unloaded: true })
			expect(existsSync(spec.plistPath)).toBe(false)
			expect((await print()).exitCode).toBe(113)

			const launchAgents = path.join(os.homedir(), "Library", "LaunchAgents")
			const entries = await fsp
				.readdir(launchAgents)
				.catch(() => [] as string[])
			expect(entries.filter((entry) => entry.includes(label))).toEqual([])
			expect(existsSync(path.join(launchAgents, `${label}.plist`))).toBe(false)
		} finally {
			await base.run("launchctl", ["bootout", spec.target])
			await fsp.rm(dir, { recursive: true, force: true })
		}
	}, 60_000)
})
