import { afterAll, beforeAll, expect, it } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describeRepro, tuistoryPath } from "./tuistoryRepro.ts"

const SESSION = `motel-shutdown-${Date.now()}`
const SERVICE_NAME = "waterfall-repro"

const tui = async (
	args: readonly string[],
): Promise<{ code: number; stdout: string; stderr: string }> => {
	const proc = Bun.spawn({
		cmd: [tuistoryPath ?? "tuistory", ...args],
		stdout: "pipe",
		stderr: "pipe",
	})
	const [stdout, stderr] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	])
	const code = await proc.exited
	return { code, stdout, stderr }
}

const waitFor = async <A>(
	read: () => A | null,
	timeoutMs = 5_000,
): Promise<A> => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const value = read()
		if (value !== null) return value
		await Bun.sleep(50)
	}
	throw new Error(`condition was not met within ${timeoutMs}ms`)
}

describeRepro("TUI shutdown", () => {
	const tempDir = mkdtempSync(join(tmpdir(), "motel-shutdown-repro-"))
	const dbPath = join(tempDir, "telemetry.sqlite")
	const daemonPort = 45_000 + Math.floor(Math.random() * 5_000)
	const daemonBase = `http://127.0.0.1:${daemonPort}`
	const daemonEnv = {
		MOTEL_RUNTIME_DIR: tempDir,
		MOTEL_OTEL_DB_PATH: dbPath,
		MOTEL_OTEL_BASE_URL: daemonBase,
		MOTEL_OTEL_QUERY_URL: daemonBase,
		MOTEL_OTEL_PORT: String(daemonPort),
	}
	const lastServicePath = join(tempDir, "last-service.txt")
	const requests: Array<{ path: string; receivedAt: number }> = []
	let collector: ReturnType<typeof Bun.serve> | null = null
	let collectorBase = ""

	beforeAll(async () => {
		const server = Bun.serve({
			port: 0,
			fetch: (request) => {
				requests.push({
					path: new URL(request.url).pathname,
					receivedAt: Date.now(),
				})
				return Response.json({})
			},
		})
		collector = server
		collectorBase = `http://127.0.0.1:${server.port}`

		writeFileSync(lastServicePath, SERVICE_NAME)

		const seed = Bun.spawn({
			cmd: ["bun", "run", "src/ui/waterfallNav.repro.seed.ts"],
			cwd: process.cwd(),
			env: {
				...process.env,
				...daemonEnv,
				MOTEL_OTEL_ENABLED: "false",
				MOTEL_OTEL_RETENTION_HOURS: "24",
			},
			stdout: "pipe",
			stderr: "pipe",
		})
		const seedCode = await seed.exited
		if (seedCode !== 0) {
			const [out, err] = await Promise.all([
				new Response(seed.stdout).text(),
				new Response(seed.stderr).text(),
			])
			throw new Error(
				`Seed subprocess failed (${seedCode})\nstdout: ${out}\nstderr: ${err}`,
			)
		}

		await tui(["close", "--session", SESSION])

		const launch = await tui([
			"launch",
			"bun run src/index.tsx",
			"--session",
			SESSION,
			"--cols",
			"140",
			"--rows",
			"40",
			"--cwd",
			process.cwd(),
			"--env",
			`MOTEL_OTEL_DB_PATH=${dbPath}`,
			"--env",
			`MOTEL_RUNTIME_DIR=${tempDir}`,
			"--env",
			`MOTEL_OTEL_BASE_URL=${daemonBase}`,
			"--env",
			`MOTEL_OTEL_QUERY_URL=${daemonBase}`,
			"--env",
			`MOTEL_OTEL_PORT=${daemonPort}`,
			"--env",
			"MOTEL_OTEL_ENABLED=true",
			"--env",
			`MOTEL_OTEL_EXPORTER_URL=${collectorBase}/v1/traces`,
			"--env",
			`MOTEL_OTEL_LOGS_EXPORTER_URL=${collectorBase}/v1/logs`,
			"--timeout",
			"15000",
		])
		if (launch.code !== 0) {
			throw new Error(
				`tuistory launch failed: ${launch.stderr || launch.stdout}`,
			)
		}

		const appeared = await tui([
			"wait",
			"root.op",
			"--session",
			SESSION,
			"--timeout",
			"10000",
		])
		if (appeared.code !== 0) {
			const snap = (await tui(["snapshot", "--session", SESSION])).stdout
			throw new Error(
				`Trace did not appear in TUI after seed.\nstderr: ${appeared.stderr}\nstdout: ${appeared.stdout}\nSnapshot:\n${snap}`,
			)
		}
		await tui(["wait-idle", "--session", SESSION, "--timeout", "5000"])
	}, 60_000)

	afterAll(async () => {
		await tui(["close", "--session", SESSION])
		const stop = Bun.spawn({
			cmd: ["bun", "run", "src/motel.ts", "stop"],
			cwd: process.cwd(),
			env: { ...process.env, ...daemonEnv },
			stdout: "ignore",
			stderr: "ignore",
		})
		await stop.exited
		collector?.stop(true)
		try {
			rmSync(tempDir, { recursive: true, force: true })
		} catch {}
	})

	it("flushes a buffered span after q", async () => {
		// `r` creates a fresh store-query span. Quitting within the 5 s export
		// interval leaves it buffered unless the dispose path flushes it.
		await tui(["press", "r", "--session", SESSION])
		await Bun.sleep(300)

		const quitAt = Date.now()
		await tui(["press", "q", "--session", SESSION])

		const flushed = await waitFor(
			() =>
				requests.some(
					(request) =>
						request.receivedAt >= quitAt && request.path.endsWith("/traces"),
				)
					? true
					: null,
			5_000,
		)
		expect(flushed).toBe(true)
	}, 20_000)
})
