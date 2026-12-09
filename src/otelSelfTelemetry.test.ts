import { afterEach, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

const repoRoot = path.resolve(import.meta.dir, "..")
const tempDirs: Array<string> = []

const randomPort = () => 32000 + Math.floor(Math.random() * 2000)

const waitFor = async <A>(
	read: () => Promise<A | null>,
	timeoutMs = 8_000,
): Promise<A> => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const value = await read()
		if (value !== null) return value
		await Bun.sleep(100)
	}
	throw new Error(`condition was not met within ${timeoutMs}ms`)
}

afterEach(() => {
	for (const dir of tempDirs.splice(0))
		fs.rmSync(dir, { recursive: true, force: true })
})

describe("OTel self-telemetry", () => {
	test("exports a span and a correlated log through the NodeSdk layer", async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-otel-"))
		tempDirs.push(dir)
		const dbPath = path.join(dir, "telemetry.sqlite")
		const port = randomPort()
		const baseUrl = `http://127.0.0.1:${port}`

		const server = Bun.spawn([process.execPath, "run", "src/server.ts"], {
			cwd: repoRoot,
			env: {
				...process.env,
				MOTEL_RUNTIME_DIR: path.join(dir, "runtime"),
				MOTEL_OTEL_DB_PATH: dbPath,
				MOTEL_OTEL_PORT: String(port),
				MOTEL_OTEL_HOST: "127.0.0.1",
				MOTEL_OTEL_BASE_URL: baseUrl,
				MOTEL_OTEL_ENABLED: "false",
			},
			stdout: "ignore",
			stderr: "ignore",
		})

		try {
			await waitFor(async () => {
				try {
					const response = await fetch(`${baseUrl}/api/health`)
					return response.ok ? response : null
				} catch {
					return null
				}
			})

			// Health does not wait for the writer worker, and the probe opens the
			// store read-only. Wait until the worker has created the database.
			await waitFor(async () => (fs.existsSync(dbPath) ? true : null))

			// The NodeSdk layer is built by queryRuntime, not by server.ts. Set the
			// exporter environment before importing runtime.ts so config.ts sees it.
			const probeScript = `
				process.env.MOTEL_OTEL_ENABLED = "true"
				process.env.MOTEL_OTEL_SERVICE_NAME = "otel-probe"
				process.env.MOTEL_OTEL_BASE_URL = ${JSON.stringify(baseUrl)}
				process.env.MOTEL_OTEL_EXPORTER_URL = ${JSON.stringify(`${baseUrl}/v1/traces`)}
				process.env.MOTEL_OTEL_LOGS_EXPORTER_URL = ${JSON.stringify(`${baseUrl}/v1/logs`)}
				process.env.MOTEL_OTEL_DB_PATH = ${JSON.stringify(dbPath)}
				const { Effect } = await import("effect")
				const { queryRuntime } = await import(${JSON.stringify(path.join(repoRoot, "src/runtime.ts"))})
				await queryRuntime.runPromise(Effect.fn("otel-probe-span")(function*() {
					yield* Effect.log("otel-probe-log")
					yield* Effect.sleep("20 millis")
				})())
				await queryRuntime.dispose()
			`
			const probe = Bun.spawn([process.execPath, "-e", probeScript], {
				cwd: repoRoot,
				stdout: "ignore",
				stderr: "pipe",
			})
			const exitCode = await probe.exited
			if (exitCode !== 0) {
				throw new Error(
					`OTel probe failed: ${await new Response(probe.stderr).text()}`,
				)
			}

			const trace = await waitFor(async () => {
				const response = await fetch(
					`${baseUrl}/api/traces?service=otel-probe&lookback=1440`,
				)
				const body = (await response.json()) as {
					data: ReadonlyArray<{
						traceId: string
						rootOperationName: string
						spanCount: number
					}>
				}
				return (
					body.data.find(
						(item) => item.rootOperationName === "otel-probe-span",
					) ?? null
				)
			})
			expect(trace.spanCount).toBe(1)

			const log = await waitFor(async () => {
				const response = await fetch(
					`${baseUrl}/api/logs?service=otel-probe&lookback=1440`,
				)
				const body = (await response.json()) as {
					data: ReadonlyArray<{ body: string; traceId: string | null }>
				}
				return body.data.find((item) => item.body === "otel-probe-log") ?? null
			})
			expect(log.traceId).toBe(trace.traceId)
		} finally {
			server.kill()
			await server.exited
		}
	}, 20_000)
})
