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

const waitForStoreReady = (baseUrl: string) =>
	waitFor(async () => {
		try {
			const response = await fetch(`${baseUrl}/api/services`, {
				signal: AbortSignal.timeout(1_000),
			})
			return response.ok ? response : null
		} catch {
			return null
		}
	})

const startMotelServer = async (dir: string) => {
	const port = randomPort()
	const baseUrl = `http://127.0.0.1:${port}`
	const dbPath = path.join(dir, "telemetry.sqlite")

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
				const response = await fetch(`${baseUrl}/api/health`, {
					signal: AbortSignal.timeout(1_000),
				})
				return response.ok ? response : null
			} catch {
				return null
			}
		})

		await waitForStoreReady(baseUrl)
	} catch (error) {
		server.kill("SIGKILL")
		await server.exited
		throw error
	}

	return { server, baseUrl, dbPath }
}

const waitForExit = async (
	proc: Bun.Subprocess<"ignore", "ignore", "pipe">,
	timeoutMs = 10_000,
) => {
	const result = await Promise.race([
		proc.exited,
		Bun.sleep(timeoutMs).then(() => "timeout" as const),
	])
	if (result === "timeout") {
		proc.kill("SIGKILL")
		await proc.exited
		throw new Error(`process did not exit within ${timeoutMs}ms`)
	}
	return result
}

const prepareDatabase = async (dir: string) => {
	const dbPath = path.join(dir, "telemetry.sqlite")
	const script = `
		const { Effect } = await import("effect")
		const { storeRuntime } = await import(${JSON.stringify(path.join(repoRoot, "src/Runtime.ts"))})
		const { TelemetryStore } = await import(${JSON.stringify(path.join(repoRoot, "src/services/telemetry/TelemetryStore.ts"))})
		await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.listServices))
		await storeRuntime.dispose()
	`
	const child = Bun.spawn([process.execPath, "-e", script], {
		cwd: repoRoot,
		env: {
			...process.env,
			MOTEL_RUNTIME_DIR: path.join(dir, "runtime"),
			MOTEL_OTEL_DB_PATH: dbPath,
			MOTEL_OTEL_ENABLED: "false",
		},
		stdout: "ignore",
		stderr: "pipe",
	})
	const exitCode = await child.exited
	if (exitCode !== 0) {
		throw new Error(
			`database preparation failed: ${await new Response(child.stderr).text()}`,
		)
	}
	return dbPath
}

afterEach(() => {
	for (const dir of tempDirs.splice(0))
		fs.rmSync(dir, { recursive: true, force: true })
})

describe("OTel self-telemetry", () => {
	test("exports a span and a correlated log through the OTel layer", async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-otel-"))
		tempDirs.push(dir)
		const { server, baseUrl, dbPath } = await startMotelServer(dir)

		try {
			const probeScript = `
				const { Effect } = await import("effect")
				const { queryRuntime } = await import(${JSON.stringify(path.join(repoRoot, "src/Runtime.ts"))})
				await queryRuntime.runPromise(Effect.fn("otel-probe-span")(function*() {
					yield* Effect.log("otel-probe-log")
					yield* Effect.sleep("20 millis")
				})())
				await queryRuntime.dispose()
			`
			const probe = Bun.spawn([process.execPath, "-e", probeScript], {
				cwd: repoRoot,
				env: {
					...process.env,
					MOTEL_OTEL_ENABLED: "true",
					MOTEL_OTEL_SERVICE_NAME: "otel-probe",
					MOTEL_OTEL_BASE_URL: baseUrl,
					MOTEL_OTEL_EXPORTER_URL: `${baseUrl}/v1/traces`,
					MOTEL_OTEL_LOGS_EXPORTER_URL: `${baseUrl}/v1/logs`,
					MOTEL_OTEL_DB_PATH: dbPath,
					MOTEL_RUNTIME_DIR: path.join(dir, "runtime"),
				},
				stdout: "ignore",
				stderr: "pipe",
			})
			const exitCode = await waitForExit(probe)
			if (exitCode !== 0) {
				throw new Error(
					`OTel probe failed: ${await new Response(probe.stderr).text()}`,
				)
			}

			const trace = await waitFor(async () => {
				const response = await fetch(
					`${baseUrl}/api/traces?service=otel-probe&lookback=1d`,
					{ signal: AbortSignal.timeout(2_000) },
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
					`${baseUrl}/api/logs?service=otel-probe&lookback=1d`,
					{ signal: AbortSignal.timeout(2_000) },
				)
				const body = (await response.json()) as {
					data: ReadonlyArray<{ body: string; traceId: string | null }>
				}
				return body.data.find((item) => item.body === "otel-probe-log") ?? null
			})
			expect(log.traceId).toBe(trace.traceId)
		} finally {
			server.kill("SIGKILL")
			await server.exited
		}
	}, 20_000)

	test("posts to separate exporter URLs without exporting metrics", async () => {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-otel-"))
		tempDirs.push(dir)
		const dbPath = await prepareDatabase(dir)

		const requests: Array<{
			path: string
			contentType: string | null
			body: string
		}> = []
		const collector = Bun.serve({
			port: 0,
			fetch: async (request) => {
				requests.push({
					path: new URL(request.url).pathname,
					contentType: request.headers.get("content-type"),
					body: await request.text(),
				})
				return Response.json({})
			},
		})
		const collectorBase = `http://127.0.0.1:${collector.port}`

		try {
			const probeScript = `
				const { Effect } = await import("effect")
				const { queryRuntime } = await import(${JSON.stringify(path.join(repoRoot, "src/Runtime.ts"))})
				await queryRuntime.runPromise(Effect.fn("otel-export-probe-span")(function*() {
					yield* Effect.log("otel-export-probe-log")
					yield* Effect.sleep("20 millis")
				})())
				await queryRuntime.dispose()
			`
			const probe = Bun.spawn([process.execPath, "-e", probeScript], {
				cwd: repoRoot,
				env: {
					...process.env,
					MOTEL_OTEL_ENABLED: "true",
					MOTEL_OTEL_SERVICE_NAME: "otel-export-probe",
					MOTEL_OTEL_BASE_URL: collectorBase,
					MOTEL_OTEL_EXPORTER_URL: `${collectorBase}/custom/traces`,
					MOTEL_OTEL_LOGS_EXPORTER_URL: `${collectorBase}/custom/logs`,
					MOTEL_OTEL_DB_PATH: dbPath,
					MOTEL_RUNTIME_DIR: path.join(dir, "runtime"),
				},
				stdout: "ignore",
				stderr: "pipe",
			})
			const exitCode = await waitForExit(probe)
			if (exitCode !== 0) {
				throw new Error(
					`OTel export probe failed: ${await new Response(probe.stderr).text()}`,
				)
			}

			await waitFor(async () => (requests.length >= 2 ? requests : null))

			expect(requests.map((request) => request.path).sort()).toEqual([
				"/custom/logs",
				"/custom/traces",
			])
			expect(requests.some((request) => request.path.includes("metrics"))).toBe(
				false,
			)
			for (const request of requests) {
				expect(request.contentType).toContain("application/json")
			}

			const traceRequest = requests.find(
				(request) => request.path === "/custom/traces",
			)
			const logRequest = requests.find(
				(request) => request.path === "/custom/logs",
			)
			if (!traceRequest || !logRequest)
				throw new Error("missing trace or log export")

			const traceBody = JSON.parse(traceRequest.body) as {
				resourceSpans: Array<{
					resource: {
						attributes: Array<{
							key: string
							value: { stringValue?: string }
						}>
					}
					scopeSpans: Array<{
						spans: Array<{ name: string; traceId: string }>
					}>
				}>
			}
			const span = traceBody.resourceSpans[0]?.scopeSpans[0]?.spans[0]
			if (!span) throw new Error("missing exported span")
			expect(span.name).toBe("otel-export-probe-span")
			expect(
				traceBody.resourceSpans[0]?.resource.attributes.find(
					(attribute) => attribute.key === "service.name",
				)?.value.stringValue,
			).toBe("otel-export-probe")

			const logBody = JSON.parse(logRequest.body) as {
				resourceLogs: Array<{
					scopeLogs: Array<{
						logRecords: Array<{
							body: { stringValue: string }
							traceId: string
						}>
					}>
				}>
			}
			const record = logBody.resourceLogs[0]?.scopeLogs[0]?.logRecords[0]
			if (!record) throw new Error("missing exported log")
			expect(record.body.stringValue).toBe("otel-export-probe-log")
			expect(record.traceId).toBe(span.traceId)
		} finally {
			collector.stop(true)
		}
	}, 20_000)
})
