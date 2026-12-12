import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { deflateSync } from "node:zlib"
import { motelOpenApiSpec } from "./HttpApi.js"
import {
	decodeProtobufStatus,
	encodeProtobufLogsRequest,
	encodeProtobufTraceRequest,
} from "./OtlpProtobuf.js"

const repoRoot = path.resolve(import.meta.dir, "..")
const port = 27697
const baseUrl = `http://127.0.0.1:${port}`
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-otlp-http-"))
const dbPath = path.join(tempDir, "telemetry.sqlite")

const nowNanos = () => String(BigInt(Date.now()) * 1_000_000n)

const serviceName = (suffix: string) => `otlp-http-${suffix}-${process.pid}`

const traceJson = (
	service: string,
	operation: string,
	spanAttributes?: ReadonlyArray<{
		readonly key: string
		readonly value: { readonly stringValue: string }
	}>,
) => ({
	resourceSpans: [
		{
			resource: {
				attributes: [{ key: "service.name", value: { stringValue: service } }],
			},
			scopeSpans: [
				{
					scope: { name: "fixture" },
					spans: [
						{
							traceId: Buffer.alloc(16, 1).toString("hex"),
							spanId: Buffer.alloc(8, 2).toString("hex"),
							name: operation,
							startTimeUnixNano: String(
								BigInt(Date.now() - 1_000) * 1_000_000n,
							),
							endTimeUnixNano: nowNanos(),
							...(spanAttributes ? { attributes: spanAttributes } : {}),
						},
					],
				},
			],
		},
	],
})

const logsJson = (service: string, body: string) => ({
	resourceLogs: [
		{
			resource: {
				attributes: [{ key: "service.name", value: { stringValue: service } }],
			},
			scopeLogs: [
				{
					scope: { name: "fixture" },
					logRecords: [
						{ timeUnixNano: nowNanos(), body: { stringValue: body } },
					],
				},
			],
		},
	],
})

const nowNanosBigInt = () => BigInt(Date.now()) * 1_000_000n
const fixtureScope = { name: "fixture" }
const serviceResource = (service: string) => ({
	attributes: [
		{
			key: "service.name",
			value: { value: { _tag: "stringValue", value: service } },
		},
	],
})

const encodeTraceRequest = (service: string, operation: string) =>
	encodeProtobufTraceRequest({
		resourceSpans: [
			{
				resource: serviceResource(service),
				scopeSpans: [
					{
						scope: fixtureScope,
						spans: [
							{
								traceId: new Uint8Array(16).fill(3),
								spanId: new Uint8Array(8).fill(4),
								name: operation,
								startTimeUnixNano: BigInt(Date.now() - 1_000) * 1_000_000n,
								endTimeUnixNano: nowNanosBigInt(),
							},
						],
					},
				],
			},
		],
	})

const encodeLogsRequest = (service: string, body: string) =>
	encodeProtobufLogsRequest({
		resourceLogs: [
			{
				resource: serviceResource(service),
				scopeLogs: [
					{
						scope: fixtureScope,
						logRecords: [
							{
								timeUnixNano: nowNanosBigInt(),
								body: { value: { _tag: "stringValue", value: body } },
							},
						],
					},
				],
			},
		],
	})

const waitFor = async <A>(
	read: () => Promise<A | null>,
	timeoutMs = 8_000,
): Promise<A> => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const value = await read()
		if (value !== null) return value
		await Bun.sleep(250)
	}
	throw new Error(`condition was not met within ${timeoutMs}ms`)
}

const findSpanOperation = async (service: string, operation: string) => {
	const response = await fetch(
		`${baseUrl}/api/spans/search?service=${encodeURIComponent(service)}&lookback=1d`,
	)
	const body = (await response.json()) as {
		data: ReadonlyArray<{ span: { operationName: string } }>
	}
	return body.data.find((item) => item.span.operationName === operation) ?? null
}

const findLogBody = async (service: string, text: string) => {
	const response = await fetch(
		`${baseUrl}/api/logs/search?service=${encodeURIComponent(service)}&body=${encodeURIComponent(text)}&lookback=1d`,
	)
	const body = (await response.json()) as {
		data: ReadonlyArray<{ body: string }>
	}
	return body.data.find((item) => item.body === text) ?? null
}

const requestBody = (bytes: Uint8Array): BodyInit =>
	bytes as unknown as BodyInit

const expectMediaType = (actual: string | null, prefix: string) =>
	expect(actual?.startsWith(prefix)).toBe(true)

const post = (pathname: string, init: RequestInit) =>
	fetch(`${baseUrl}${pathname}`, { method: "POST", ...init })

const server = Bun.spawn([process.execPath, "run", "src/server.ts"], {
	cwd: repoRoot,
	env: {
		...process.env,
		MOTEL_RUNTIME_DIR: path.join(tempDir, "runtime"),
		MOTEL_OTEL_DB_PATH: dbPath,
		MOTEL_OTEL_PORT: String(port),
		MOTEL_OTEL_HOST: "127.0.0.1",
		MOTEL_OTEL_BASE_URL: baseUrl,
		MOTEL_OTEL_ENABLED: "false",
		MOTEL_OTEL_MAX_BODY_MB: "1",
	},
	stdout: "ignore",
	stderr: "ignore",
})

beforeAll(async () => {
	await waitFor(async () => {
		try {
			const response = await fetch(`${baseUrl}/api/health`)
			if (!response.ok) return null
			const health = (await response.json()) as {
				ok?: boolean
				pid?: number
				databasePath?: string
			}
			return health.ok === true &&
				health.pid === server.pid &&
				health.databasePath === dbPath
				? health
				: null
		} catch {
			return null
		}
	}, 15_000)
}, 20_000)

afterAll(async () => {
	server.kill("SIGTERM")
	await server.exited
	fs.rmSync(tempDir, { recursive: true, force: true })
}, 20_000)

describe("OTLP HTTP ingest negotiation", () => {
	test("accepts a JSON trace export and reports the inserted count", async () => {
		const service = serviceName("json-traces")
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: JSON.stringify(traceJson(service, "json-trace-op")),
		})

		expect(response.status).toBe(200)
		expectMediaType(response.headers.get("content-type"), "application/json")
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		expect(
			await waitFor(() => findSpanOperation(service, "json-trace-op")),
		).not.toBeNull()
	}, 10_000)

	test("filters span search by attr. and attrContains. query params", async () => {
		const service = serviceName("attr-filters")
		const operation = "attr-filter-op"
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: JSON.stringify(
				traceJson(service, operation, [
					{ key: "custom.flag", value: { stringValue: "yes" } },
				]),
			),
		})

		expect(response.status).toBe(200)
		await waitFor(() => findSpanOperation(service, operation))

		const spanSearchUrl = (filter: string) =>
			`${baseUrl}/api/spans/search?service=${encodeURIComponent(service)}&lookback=1d&${filter}`
		const matching = await fetch(spanSearchUrl("attr.custom.flag=yes"))
		expect(matching.status).toBe(200)
		const matchingBody = (await matching.json()) as {
			data: ReadonlyArray<{ span: { operationName: string } }>
		}
		expect(
			matchingBody.data.some((item) => item.span.operationName === operation),
		).toBe(true)

		const missing = await fetch(spanSearchUrl("attr.custom.flag=no"))
		expect(missing.status).toBe(200)
		const missingBody = (await missing.json()) as {
			data: ReadonlyArray<{ span: { operationName: string } }>
		}
		expect(
			missingBody.data.some((item) => item.span.operationName === operation),
		).toBe(false)

		const contains = await fetch(spanSearchUrl("attrContains.custom.flag=ye"))
		expect(contains.status).toBe(200)
		const containsBody = (await contains.json()) as {
			data: ReadonlyArray<{ span: { operationName: string } }>
		}
		expect(
			containsBody.data.some((item) => item.span.operationName === operation),
		).toBe(true)
	}, 10_000)

	test("accepts JSON logs in any content-type case and reports the inserted count", async () => {
		const service = serviceName("json-logs")
		const response = await post("/v1/logs", {
			headers: { "content-type": "Application/JSON; charset=utf-8" },
			body: JSON.stringify(logsJson(service, "otlphttpjsonlogs")),
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-logs")).toBe("1")
		expect(
			await waitFor(() => findLogBody(service, "otlphttpjsonlogs")),
		).not.toBeNull()
	}, 10_000)

	test("decodes a request with no content-type as JSON", async () => {
		const service = serviceName("missing-content-type")
		const response = await post("/v1/traces", {
			body: new TextEncoder().encode(
				JSON.stringify(traceJson(service, "headerless-op")),
			),
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		expect(
			await waitFor(() => findSpanOperation(service, "headerless-op")),
		).not.toBeNull()
	}, 10_000)

	test("rejects text/plain with 415 text/plain naming the accepted protobuf type", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "text/plain" },
			body: JSON.stringify(traceJson(serviceName("text-plain"), "ignored")),
		})

		expect(response.status).toBe(415)
		expectMediaType(response.headers.get("content-type"), "text/plain")
		const text = await response.text()
		expect(text).toMatch(/Unsupported Content-Type/)
		expect(text).toContain("application/x-protobuf")
		expect(text).toContain("application/protobuf")
	}, 10_000)

	test("rejects form-urlencoded requests with 415", async () => {
		const response = await post("/v1/logs", {
			headers: { "content-type": "application/x-www-form-urlencoded" },
			body: "a=b",
		})

		expect(response.status).toBe(415)
		expectMediaType(response.headers.get("content-type"), "text/plain")
	}, 10_000)

	test("accepts a protobuf trace export and echoes the request media type", async () => {
		const service = serviceName("protobuf-traces")
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/x-protobuf" },
			body: requestBody(encodeTraceRequest(service, "protobuf-trace-op")),
		})

		expect(response.status).toBe(200)
		expectMediaType(
			response.headers.get("content-type"),
			"application/x-protobuf",
		)
		expect((await response.arrayBuffer()).byteLength).toBe(0)
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		expect(
			await waitFor(() => findSpanOperation(service, "protobuf-trace-op")),
		).not.toBeNull()
	}, 10_000)

	test("accepts the application/protobuf alias and echoes it", async () => {
		const service = serviceName("protobuf-alias")
		const response = await post("/v1/logs", {
			headers: { "content-type": "application/protobuf" },
			body: requestBody(encodeLogsRequest(service, "otlphttpprotobufalias")),
		})

		expect(response.status).toBe(200)
		expectMediaType(
			response.headers.get("content-type"),
			"application/protobuf",
		)
		expect((await response.arrayBuffer()).byteLength).toBe(0)
		expect(response.headers.get("x-motel-inserted-logs")).toBe("1")
		expect(
			await waitFor(() => findLogBody(service, "otlphttpprotobufalias")),
		).not.toBeNull()
	}, 10_000)

	test("accepts a gzip-compressed JSON trace export", async () => {
		const service = serviceName("gzip-json-traces")
		const response = await post("/v1/traces", {
			headers: {
				"content-type": "application/json",
				"content-encoding": "gzip",
			},
			body: requestBody(
				Bun.gzipSync(JSON.stringify(traceJson(service, "gzip-json-trace-op"))),
			),
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		expect(
			await waitFor(() => findSpanOperation(service, "gzip-json-trace-op")),
		).not.toBeNull()
	}, 10_000)

	test("accepts a deflate-compressed JSON trace export", async () => {
		const service = serviceName("deflate-json-traces")
		const response = await post("/v1/traces", {
			headers: {
				"content-type": "application/json",
				"content-encoding": "deflate",
			},
			body: requestBody(
				deflateSync(
					JSON.stringify(traceJson(service, "deflate-json-trace-op")),
				),
			),
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("1")
		expect(
			await waitFor(() => findSpanOperation(service, "deflate-json-trace-op")),
		).not.toBeNull()
	}, 10_000)

	test("rejects an unsupported content-encoding with 415", async () => {
		const service = serviceName("unsupported-encoding")
		const response = await post("/v1/traces", {
			headers: {
				"content-type": "application/json",
				"content-encoding": "br",
			},
			body: JSON.stringify(traceJson(service, "unsupported-encoding-op")),
		})

		expect(response.status).toBe(415)
		expect(response.headers.get("accept-encoding")).toContain("gzip")
		expect(
			await findSpanOperation(service, "unsupported-encoding-op"),
		).toBeNull()
	}, 10_000)

	test("accepts a gzip-compressed protobuf log export", async () => {
		const service = serviceName("gzip-protobuf-logs")
		const response = await post("/v1/logs", {
			headers: {
				"content-type": "application/x-protobuf",
				"content-encoding": "gzip",
			},
			body: requestBody(
				Bun.gzipSync(
					Uint8Array.from(encodeLogsRequest(service, "gzip-protobuf-log")),
				),
			),
		})

		expect(response.status).toBe(200)
		expect((await response.arrayBuffer()).byteLength).toBe(0)
		expect(response.headers.get("x-motel-inserted-logs")).toBe("1")
		expect(
			await waitFor(() => findLogBody(service, "gzip-protobuf-log")),
		).not.toBeNull()
	}, 10_000)

	test("treats an empty protobuf body as an empty export request", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/x-protobuf" },
			body: new Uint8Array(0),
		})

		expect(response.status).toBe(200)
		expect((await response.arrayBuffer()).byteLength).toBe(0)
		expect(response.headers.get("x-motel-inserted-spans")).toBe("0")
	}, 10_000)

	test("treats an empty JSON body as an empty export request", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: "",
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("0")
	}, 10_000)

	test("rejects a request body larger than MOTEL_OTEL_MAX_BODY_MB", async () => {
		const service = serviceName("oversize")
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				...traceJson(service, "oversize-op"),
				padding: "x".repeat(2 * 1024 * 1024),
			}),
		})

		expect(response.status).toBe(400)
		expectMediaType(response.headers.get("content-type"), "application/json")
		const status = (await response.json()) as { code?: number }
		expect(status.code).toBe(3)
		expect(await findSpanOperation(service, "oversize-op")).toBeNull()
	}, 10_000)

	test("rejects malformed protobuf with a protobuf google.rpc.Status", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/x-protobuf" },
			body: new Uint8Array([1, 2, 3, 4]),
		})

		expect(response.status).toBe(400)
		expectMediaType(
			response.headers.get("content-type"),
			"application/x-protobuf",
		)
		const bytes = new Uint8Array(await response.arrayBuffer())
		expect([bytes[0], bytes[1]]).toEqual([0x08, 0x03])
		const status = decodeProtobufStatus(bytes)
		expect(status.code).toBe(3)
		expect(status.message.length).toBeGreaterThan(0)
	}, 10_000)

	test("rejects malformed JSON with a JSON google.rpc.Status", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: "{",
		})

		expect(response.status).toBe(400)
		expectMediaType(response.headers.get("content-type"), "application/json")
		const body = (await response.json()) as {
			code: number
			message: string
		}
		expect(body.code).toBe(3)
		expect(typeof body.message).toBe("string")
	}, 10_000)

	test("rejects a JSON null body as INVALID_ARGUMENT", async () => {
		const response = await post("/v1/logs", {
			headers: { "content-type": "application/json" },
			body: "null",
		})

		expect(response.status).toBe(400)
		const body = (await response.json()) as { code: number }
		expect(body.code).toBe(3)
	}, 10_000)

	test("ignores unknown JSON fields and inserts nothing", async () => {
		const response = await post("/v1/traces", {
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ unknown: true }),
		})

		expect(response.status).toBe(200)
		expect(await response.text()).toBe("{}")
		expect(response.headers.get("x-motel-inserted-spans")).toBe("0")
	}, 10_000)

	test("describes both ingest media types in the OpenAPI spec", async () => {
		const spec = motelOpenApiSpec as unknown as {
			paths: Record<
				string,
				{
					post: {
						requestBody: { content: Record<string, unknown> }
						responses: Record<string, { content?: Record<string, unknown> }>
					}
				}
			>
		}

		for (const pathname of ["/v1/traces", "/v1/logs"]) {
			const post = spec.paths[pathname]?.post
			expect(post).toBeDefined()
			if (!post) continue

			expect(Object.keys(post.requestBody.content)).toEqual(
				expect.arrayContaining([
					"application/json",
					"application/x-protobuf",
					"application/protobuf",
				]),
			)
			expect(Object.keys(post.responses)).toEqual(
				expect.arrayContaining(["200", "400", "415", "500"]),
			)
			expect(Object.keys(post.responses["200"]?.content ?? {})).toEqual(
				expect.arrayContaining([
					"application/json",
					"application/x-protobuf",
					"application/protobuf",
				]),
			)
			for (const status of ["400", "500"]) {
				expect(Object.keys(post.responses[status]?.content ?? {})).toEqual(
					expect.arrayContaining([
						"application/json",
						"application/x-protobuf",
						"application/protobuf",
					]),
				)
			}
		}
	}, 10_000)

	test("returns logs older than the default lookback for a trace id without lookback", async () => {
		const service = serviceName("old-trace-logs")
		const traceId = "aa".repeat(16)
		const spanId = "bb".repeat(8)
		const oldNanos = String(
			BigInt(Date.now() - 2 * 60 * 60 * 1000) * 1_000_000n,
		)
		const response = await post("/v1/logs", {
			headers: { "content-type": "application/json" },
			body: JSON.stringify({
				resourceLogs: [
					{
						resource: {
							attributes: [
								{ key: "service.name", value: { stringValue: service } },
							],
						},
						scopeLogs: [
							{
								scope: { name: "fixture" },
								logRecords: [
									{
										timeUnixNano: oldNanos,
										severityText: "INFO",
										body: { stringValue: "old trace log" },
										traceId,
										spanId,
									},
								],
							},
						],
					},
				],
			}),
		})
		expect(response.status).toBe(200)

		const byTrace = await fetch(`${baseUrl}/api/traces/${traceId}/logs`)
		const traceBody = (await byTrace.json()) as {
			data: ReadonlyArray<{ body: string }>
			meta: { lookback: string }
		}
		expect(byTrace.status).toBe(200)
		expect(traceBody.data.map((log) => log.body)).toContain("old trace log")
		expect(traceBody.meta.lookback).toBe("all")

		const bySpan = await fetch(`${baseUrl}/api/spans/${spanId}/logs`)
		const spanBody = (await bySpan.json()) as {
			data: ReadonlyArray<{ body: string }>
		}
		expect(spanBody.data.map((log) => log.body)).toContain("old trace log")

		const bounded = await fetch(
			`${baseUrl}/api/traces/${traceId}/logs?lookback=30m`,
		)
		const boundedBody = (await bounded.json()) as {
			data: ReadonlyArray<{ body: string }>
			meta: { lookback: string }
		}
		expect(boundedBody.data.map((log) => log.body)).not.toContain(
			"old trace log",
		)
		expect(boundedBody.meta.lookback).toBe("30m")
	}, 10_000)
})
