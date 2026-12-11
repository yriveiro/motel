import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync, promises as fsp, readFileSync } from "node:fs"
import { createServer } from "node:net"
import * as os from "node:os"
import * as path from "node:path"
import * as esbuild from "esbuild"

const WORKERD_BIN = "workerd"

const repoRoot = path.join(import.meta.dir, "..")

const localBin = path.join(repoRoot, "node_modules", ".bin", WORKERD_BIN)

const workerdPath: string | null =
	Bun.which(WORKERD_BIN) ?? (existsSync(localBin) ? localBin : null)

const hasWorkerd = workerdPath !== null

if (!hasWorkerd) {
	console.warn(
		`workerd integration suite did not run: ${WORKERD_BIN} is not installed. Add it with \`bun add -d ${WORKERD_BIN}\`.`,
	)
}

const sleep = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms))

const freePort = (): Promise<number> =>
	new Promise((resolve, reject) => {
		const server = createServer()
		server.once("error", reject)
		server.listen(0, "127.0.0.1", () => {
			const address = server.address()
			const port =
				typeof address === "object" && address !== null ? address.port : 0
			server.close(() => resolve(port))
		})
	})

const traceIdFor = (value: number) => value.toString(16).padStart(32, "0")

const traceExport = (input: {
	readonly traceId: string
	readonly spanId: string
	readonly name: string
	readonly startMs: number
	readonly service: string
	readonly attributes?: ReadonlyArray<{
		readonly key: string
		readonly value: string
	}>
}) => ({
	resourceSpans: [
		{
			resource: {
				attributes: [
					{
						key: "service.name",
						value: { stringValue: input.service },
					},
				],
			},
			scopeSpans: [
				{
					spans: [
						{
							traceId: input.traceId,
							spanId: input.spanId,
							name: input.name,
							startTimeUnixNano: String(BigInt(input.startMs) * 1_000_000n),
							endTimeUnixNano: String(BigInt(input.startMs + 1) * 1_000_000n),
							attributes: (input.attributes ?? []).map((attribute) => ({
								key: attribute.key,
								value: { stringValue: attribute.value },
							})),
						},
					],
				},
			],
		},
	],
})

const logExport = (input: {
	readonly body: string
	readonly timeMs: number
	readonly service: string
}) => ({
	resourceLogs: [
		{
			resource: {
				attributes: [
					{
						key: "service.name",
						value: { stringValue: input.service },
					},
				],
			},
			scopeLogs: [
				{
					logRecords: [
						{
							timeUnixNano: String(BigInt(input.timeMs) * 1_000_000n),
							severityText: "INFO",
							body: { stringValue: input.body },
							attributes: [],
						},
					],
				},
			],
		},
	],
})

const traceIdsIn = (body: unknown): readonly string[] => {
	if (typeof body !== "object" || body === null || !("data" in body)) {
		return []
	}
	const data = (body as { readonly data: unknown }).data
	if (!Array.isArray(data)) return []
	return data.flatMap((item) =>
		typeof item === "object" &&
		item !== null &&
		"traceId" in item &&
		typeof (item as { readonly traceId: unknown }).traceId === "string"
			? [(item as { readonly traceId: string }).traceId]
			: [],
	)
}

describe.skipIf(!hasWorkerd)("workerd collector integration", () => {
	const service = "workerd-it"
	const freshTraceId = traceIdFor(0xa001)
	const oldTraceId = traceIdFor(0xb002)
	const sizeTraceCount = 40
	const sizeTraceId = (index: number) => traceIdFor(0xc000 + index)

	let workspace = ""
	let capnpPath = ""
	let baseUrl = ""
	let child: ReturnType<typeof Bun.spawn> | null = null
	let childExited = false
	let stderrTail = ""

	const drainStderr = (proc: NonNullable<typeof child>) => {
		const stream = proc.stderr
		if (stream === null || typeof stream !== "object") return
		void (async () => {
			try {
				const reader = stream.getReader()
				const decoder = new TextDecoder()
				while (true) {
					const { done, value } = await reader.read()
					if (done) return
					stderrTail += decoder.decode(value)
					if (stderrTail.length > 16_000) {
						stderrTail = stderrTail.slice(-16_000)
					}
				}
			} catch {
				return
			}
		})()
	}

	const spawnServer = () => {
		if (workerdPath === null) throw new Error("workerd binary unresolved")
		childExited = false
		child = Bun.spawn({
			cmd: [workerdPath, "serve", "--experimental", capnpPath],
			cwd: workspace,
			stdout: "pipe",
			stderr: "pipe",
		})
		drainStderr(child)
		void child.exited.then(() => {
			childExited = true
		})
	}

	const stopServer = async () => {
		const proc = child
		child = null
		if (proc === null) return
		proc.kill("SIGTERM")
		const exited = await Promise.race([
			proc.exited.then(() => true),
			sleep(5_000).then(() => false),
		])
		if (!exited) {
			proc.kill("SIGKILL")
			await proc.exited.catch(() => undefined)
		}
	}

	const request = (pathname: string, init?: RequestInit) =>
		fetch(`${baseUrl}${pathname}`, {
			...init,
			signal: AbortSignal.timeout(15_000),
		})

	const waitForHealth = async (timeoutMs: number) => {
		const deadline = Date.now() + timeoutMs
		while (Date.now() < deadline) {
			if (childExited) {
				throw new Error(`workerd exited during startup:\n${stderrTail.trim()}`)
			}
			try {
				const response = await request("/api/health")
				if (response.ok) return
			} catch {
				continue
			}
			await sleep(150)
		}
		throw new Error(
			`workerd did not become healthy within ${timeoutMs}ms:\n${stderrTail.trim()}`,
		)
	}

	const waitForStatus = async (
		pathname: string,
		status: number,
		timeoutMs: number,
	) => {
		const deadline = Date.now() + timeoutMs
		let lastStatus: number | null = null
		while (Date.now() < deadline) {
			try {
				const response = await request(pathname)
				lastStatus = response.status
				if (response.status === status) return
			} catch {
				lastStatus = null
			}
			await sleep(250)
		}
		throw new Error(
			`${pathname} did not reach status ${status} within ${timeoutMs}ms (last: ${lastStatus})`,
		)
	}

	const postOtlp = (pathname: string, payload: unknown) =>
		request(pathname, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify(payload),
		})

	const readLossCounts = async () => {
		const response = await request("/api/readiness")
		const body = (await response.json()) as {
			readonly lossCounts?: Readonly<Record<string, number>> | undefined
		}
		const lossCounts = body.lossCounts ?? {}
		return {
			status: response.status,
			lossCounts,
			invalid: lossCounts.invalid ?? 0,
		}
	}

	beforeAll(async () => {
		workspace = await fsp.mkdtemp(path.join(os.tmpdir(), "motel-workerd-"))
		const storeDir = path.join(workspace, "store")
		await fsp.mkdir(storeDir, { recursive: true })
		await esbuild.build({
			entryPoints: [path.join(repoRoot, "src/workerd.ts")],
			bundle: true,
			outfile: path.join(workspace, "worker.js"),
			platform: "neutral",
			format: "esm",
			target: "es2023",
			external: ["cloudflare:workers", "node:*"],
			define: {
				__MOTEL_DEBUG_DOC_TEXT__: JSON.stringify(
					readFileSync(
						path.join(repoRoot, "skills/motel-debug/SKILL.md"),
						"utf8",
					),
				),
				__MOTEL_EFFECT_DOC_TEXT__: JSON.stringify(
					readFileSync(
						path.join(repoRoot, "skills/motel-debug/references/effect.md"),
						"utf8",
					),
				),
			},
			logLevel: "silent",
		})
		const port = await freePort()
		baseUrl = `http://127.0.0.1:${port}`
		const webDist = path.join(repoRoot, "web/dist")
		const hasWebDist = existsSync(path.join(webDist, "index.html"))
		const assetsService = hasWebDist
			? `    ( name = "web",
      assets = (
        path = "${webDist}",
        userWorker = "main",
        config = "{\\"run_worker_first\\":[\\"/api/*\\",\\"/v1/*\\",\\"/openapi.json\\",\\"/docs\\"],\\"not_found_handling\\":\\"single-page-application\\"}",
      )
    ),
`
			: ""
		capnpPath = path.join(workspace, "motel.capnp")
		await fsp.writeFile(
			capnpPath,
			`using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    ( name = "store", disk = ( path = "${storeDir}", writable = true ) ),
    ( name = "main",
      worker = (
        modules = [ ( name = "worker.js", esModule = embed "worker.js" ) ],
        compatibilityDate = "2026-01-01",
        compatibilityFlags = ["nodejs_compat"],
        bindings = [
          ( name = "COLLECTOR", durableObjectNamespace = "MotelCollector" ),
          ( name = "MOTEL_OTEL_BASE_URL", text = "${baseUrl}" ),
          ( name = "MOTEL_OTEL_RETENTION_INTERVAL_SECONDS", text = "1" ),
          ( name = "MOTEL_OTEL_RETENTION_HOURS", text = "1" ),
          ( name = "MOTEL_OTEL_MAX_DB_SIZE_MB", text = "1" ),
          ( name = "MOTEL_OTEL_MAX_BODY_MB", text = "128" ),
        ],
        durableObjectNamespaces = [
          ( className = "MotelCollector", uniqueKey = "a177177177177177177177177177177", enableSql = true ),
        ],
        durableObjectStorage = ( localDisk = "store" ),
      )
    ),
${assetsService}  ],
  sockets = [ ( name = "http", address = "*:${port}", http = ( ), service = "${hasWebDist ? "web" : "main"}" ) ],
);
`,
			"utf8",
		)
		spawnServer()
		await waitForHealth(30_000)
	}, 120_000)

	afterAll(async () => {
		await stopServer()
		if (workspace !== "") {
			await fsp.rm(workspace, { recursive: true, force: true })
		}
	})

	test("ingests traces and logs and serves queries, readiness, CORS, docs, and root", async () => {
		const now = Date.now()
		const traceResponse = await postOtlp(
			"/v1/traces",
			traceExport({
				traceId: freshTraceId,
				spanId: "1111111111111111",
				name: "fresh.op",
				startMs: now,
				service,
			}),
		)
		expect(traceResponse.status).toBe(200)
		expect(traceResponse.headers.get("x-motel-inserted-spans")).toBe("1")

		const logResponse = await postOtlp(
			"/v1/logs",
			logExport({ body: "workerd-it-log", timeMs: now, service }),
		)
		expect(logResponse.status).toBe(200)
		expect(logResponse.headers.get("x-motel-inserted-logs")).toBe("1")

		const tracesResponse = await request(`/api/traces?service=${service}`)
		expect(tracesResponse.status).toBe(200)
		expect(traceIdsIn(await tracesResponse.json())).toContain(freshTraceId)

		const logsResponse = await request(`/api/logs?service=${service}`)
		expect(logsResponse.status).toBe(200)
		expect(await logsResponse.text()).toContain("workerd-it-log")

		const readinessResponse = await request("/api/readiness")
		expect(readinessResponse.status).toBe(200)
		const readiness = (await readinessResponse.json()) as {
			readonly state?: unknown
		}
		expect(readiness.state).toBe("ready")

		const preflight = await request("/api/traces", {
			method: "OPTIONS",
			headers: {
				origin: "http://example.test",
				"access-control-request-method": "GET",
			},
		})
		expect(preflight.status).toBe(204)
		expect(preflight.headers.get("access-control-allow-origin")).toBe("*")

		const docsResponse = await request("/api/docs/debug")
		expect(docsResponse.status).toBe(200)
		expect(await docsResponse.text()).toContain("motel-debug")

		const rootResponse = await request("/")
		expect(rootResponse.status).toBe(200)
		const rootBody = await rootResponse.text()
		const hasWebDist = existsSync(path.join(repoRoot, "web/dist/index.html"))
		if (hasWebDist) {
			expect(rootBody).toContain("<html")
		} else {
			expect(rootBody).toContain("motel local telemetry server")
		}
	}, 60_000)

	test("evicts an expired trace on the retention alarm while keeping recent traces", async () => {
		const now = Date.now()
		const response = await postOtlp(
			"/v1/traces",
			traceExport({
				traceId: oldTraceId,
				spanId: "2222222222222222",
				name: "old.op",
				startMs: now - 3 * 60 * 60 * 1000,
				service,
			}),
		)
		expect(response.status).toBe(200)
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")

		await waitForStatus(`/api/traces/${oldTraceId}`, 404, 30_000)

		const freshResponse = await request(`/api/traces/${freshTraceId}`)
		expect(freshResponse.status).toBe(200)
	}, 60_000)

	test("holds the database size bound by evicting the oldest traces", async () => {
		const bigValue = "x".repeat(50_000)
		const baseMs = Date.now()
		for (let index = 0; index < sizeTraceCount; index++) {
			const response = await postOtlp(
				"/v1/traces",
				traceExport({
					traceId: sizeTraceId(index),
					spanId: "3333333333333333",
					name: `size.op.${index}`,
					startMs: baseMs + index * 1000,
					service,
					attributes: [{ key: "big", value: bigValue }],
				}),
			)
			expect(response.status).toBe(200)
			expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		}

		await waitForStatus(`/api/traces/${sizeTraceId(0)}`, 404, 30_000)

		const newestResponse = await request(
			`/api/traces/${sizeTraceId(sizeTraceCount - 1)}`,
		)
		expect(newestResponse.status).toBe(200)
		expect(await newestResponse.text()).toContain(
			`size.op.${sizeTraceCount - 1}`,
		)
	}, 120_000)

	test("keeps serving stored traces after a restart on the same store", async () => {
		await stopServer()
		await sleep(300)
		spawnServer()
		await waitForHealth(30_000)

		const newestId = sizeTraceId(sizeTraceCount - 1)
		const traceResponse = await request(`/api/traces/${newestId}`)
		expect(traceResponse.status).toBe(200)
		expect(await traceResponse.text()).toContain(
			`size.op.${sizeTraceCount - 1}`,
		)

		const tracesResponse = await request(`/api/traces?service=${service}`)
		expect(tracesResponse.status).toBe(200)
		expect(traceIdsIn(await tracesResponse.json())).toContain(newestId)

		const readinessResponse = await request("/api/readiness")
		expect(readinessResponse.status).toBe(200)
	}, 60_000)

	test("counts malformed ingest refusals in readiness and keeps them across a restart", async () => {
		const before = await readLossCounts()
		expect(before.status).toBe(200)

		const badTraces = await request("/v1/traces", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: "{not json",
		})
		expect(badTraces.status).toBe(400)
		const afterTraces = await readLossCounts()
		expect(afterTraces.invalid).toBe(before.invalid + 1)

		const badLogs = await request("/v1/logs", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: "{not json",
		})
		expect(badLogs.status).toBe(400)
		const afterLogs = await readLossCounts()
		expect(afterLogs.invalid).toBe(before.invalid + 2)

		const good = await postOtlp(
			"/v1/traces",
			traceExport({
				traceId: traceIdFor(0xd004),
				spanId: "4444444444444444",
				name: "loss-counts.op",
				startMs: Date.now(),
				service,
			}),
		)
		expect(good.status).toBe(200)
		const afterGood = await readLossCounts()
		expect(afterGood.invalid).toBe(before.invalid + 2)

		await stopServer()
		await sleep(300)
		spawnServer()
		await waitForHealth(30_000)

		const afterRestart = await readLossCounts()
		expect(afterRestart.status).toBe(200)
		expect(afterRestart.invalid).toBe(before.invalid + 2)
	}, 60_000)
})
