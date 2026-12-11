import path from "node:path"
import * as BunHttpServer from "@effect/platform-bun/BunHttpServer"
import { ByteSize, Duration, Effect, FileSystem, Layer } from "effect"
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage"
import * as HttpMiddleware from "effect/http/HttpMiddleware"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import * as HttpStaticServer from "effect/http/HttpStaticServer"
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api"
import { config } from "./config.js"
import type { LogItem, TraceItem } from "./domain.js"
import { MotelHttpApi, NotFoundError } from "./httpApi.js"
import {
	listMeta,
	logCursorArgs,
	paginateLogs,
	paginateSummaries,
	traceCursorArgs,
} from "./httpListPolicy.js"
import { escapeMarkup } from "./markup.js"
import {
	INTERNAL,
	INVALID_ARGUMENT,
	negotiateOtlpEncoding,
	type OtlpEncoding,
	otlpErrorResponse,
	otlpSuccessResponse,
	RESOURCE_EXHAUSTED,
	readOtlpPayload,
	unsupportedMediaTypeResponse,
} from "./otlpHttp.js"
import {
	decodeProtobufLogs,
	decodeProtobufTraces,
	encodeProtobufLogsSuccess,
	encodeProtobufTraceSuccess,
} from "./otlpProtobuf.js"
import {
	attributeContainsFiltersFromEntries,
	attributeFiltersFromEntries,
} from "./queryFilters.js"
import {
	MOTEL_SERVICE_ID,
	MOTEL_VERSION,
	processIdentity,
	removeRegistryEntry,
	writeRegistryEntry,
} from "./registry.js"
import { AsyncIngest, AsyncIngestLive } from "./services/AsyncIngest.js"
import { getIngestReadiness } from "./services/ingestReadiness.js"
import { IngestError } from "./services/ingestRpc.js"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./services/queryRpc.js"
import { TelemetryQueryLive } from "./services/TelemetryQuery.js"
import { TelemetryStoreReadonly } from "./services/TelemetryStore.js"
import { lifecycleLabel } from "./ui/format.js"

// Set by the RegistryLayer acquisition once the Bun socket has bound.
// Both /api/health and the registry entry read from here so they agree
// on a single server-start timestamp, and the value reflects actual
// listen time rather than module-evaluation time.
let serverStartedAt: string = new Date().toISOString()

type SearchParams = Readonly<Record<string, string | readonly string[]>>

const searchParamEntries = (params: SearchParams) =>
	Object.entries(params).flatMap(([key, value]) =>
		typeof value === "string"
			? [[key, value] as const]
			: value.map((entry) => [key, entry] as const),
	)

const readAttributeFilters = Effect.gen(function* () {
	const params = yield* HttpServerRequest.ParsedSearchParams
	const entries = searchParamEntries(params)
	return {
		attributeFilters: attributeFiltersFromEntries(entries),
		attributeContainsFilters: attributeContainsFiltersFromEntries(entries),
	}
})

const healthPayload = () => ({
	ok: true,
	service: MOTEL_SERVICE_ID,
	databasePath: config.otel.databasePath,
	pid: process.pid,
	url: config.otel.baseUrl,
	workdir: process.cwd(),
	startedAt: serverStartedAt,
	version: MOTEL_VERSION,
	instanceId: process.env.MOTEL_DAEMON_INSTANCE_ID?.trim(),
	ingest: getIngestReadiness(),
})
const errorMessage = (error: unknown): string =>
	error instanceof Error ? error.message : String(error)

// Query handlers resolve against the readonly store identifier so they
// don't contend with the writer connection that owns ingest/retention.
const withRead = <A>(
	f: (store: TelemetryStoreReadonly["Service"]) => Effect.Effect<A, Error>,
) => Effect.flatMap(TelemetryStoreReadonly, f)
type QueryFailurePayload = {
	readonly error: string
	readonly code: "QUERY_OVERLOADED" | "QUERY_UNAVAILABLE" | "QUERY_DEADLINE"
}
const queryErrorResponse = (error: unknown): QueryFailurePayload | null => {
	const message = error instanceof Error ? error.message : String(error)
	if (error instanceof QueryOverloaded)
		return { error: message, code: "QUERY_OVERLOADED" }
	if (error instanceof QueryDeadlineExceeded)
		return { error: message, code: "QUERY_DEADLINE" }
	if (error instanceof QueryUnavailable)
		return { error: message, code: "QUERY_UNAVAILABLE" }
	return null
}
const withQueryFailures = <A, E, R>(
	effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, QueryFailurePayload, R> =>
	effect.pipe(
		Effect.catch((error) => {
			const failure = queryErrorResponse(error)
			return failure ? Effect.fail(failure) : Effect.die(error)
		}),
	)
const INSERTED_SPANS_HEADER = "x-motel-inserted-spans"
const INSERTED_LOGS_HEADER = "x-motel-inserted-logs"

const logIngest = (
	signal: "traces" | "logs",
	encoding: OtlpEncoding,
	inserted: number,
) =>
	Effect.annotateLogs(Effect.logDebug("motel.ingest"), {
		signal,
		encoding: encoding.kind,
		inserted,
	})

// Log page loader: takes the parsed list params + any resource-specific
// filter values (service, severity, traceId, spanId, body), runs the
// store query with limit+1 to detect a next page, and shapes the
// paginated response.
type LogPageQuery = {
	readonly limit: number
	readonly lookbackMinutes: number
	readonly cursor: Parameters<typeof logCursorArgs>[0]
	readonly attributeFilters: Readonly<Record<string, string>>
	readonly attributeContainsFilters: Readonly<Record<string, string>>
}

const loadLogsPage = (
	query: LogPageQuery,
	filters: {
		readonly serviceName?: string | null
		readonly severity?: string | null
		readonly traceId?: string | null
		readonly spanId?: string | null
		readonly body?: string | null
	},
) =>
	Effect.map(
		withRead((store) =>
			store.searchLogs({
				...filters,
				...logCursorArgs(query.cursor),
				attributeFilters: query.attributeFilters,
				attributeContainsFilters: query.attributeContainsFilters,
				lookbackMinutes: query.lookbackMinutes,
				limit: query.limit + 1,
			}),
		),
		(logs) => paginateLogs(logs, query),
	)

const renderTracePage = (trace: TraceItem, logs: readonly LogItem[]) => {
	const logCountsBySpan = new Map<string, number>()
	for (const log of logs) {
		if (!log.spanId) continue
		logCountsBySpan.set(log.spanId, (logCountsBySpan.get(log.spanId) ?? 0) + 1)
	}

	const spansHtml = trace.spans
		.map((span) => {
			const indent = Math.min(span.depth * 20, 120)
			const count = logCountsBySpan.get(span.spanId) ?? 0
			return `<tr>
<td style="padding-left:${indent}px">${escapeMarkup(span.operationName)}</td>
<td>${escapeMarkup(span.serviceName)}</td>
<td>${lifecycleLabel(span)}</td>
<td>${escapeMarkup(span.status)}</td>
<td>${span.durationMs.toFixed(2)}ms</td>
<td>${count}</td>
</tr>`
		})
		.join("\n")

	const logsHtml = logs
		.slice(0, 80)
		.map(
			(log) => `<tr>
<td>${escapeMarkup(log.timestamp.toISOString())}</td>
<td>${escapeMarkup(log.severityText)}</td>
<td>${escapeMarkup(log.scopeName ?? log.serviceName)}</td>
<td><pre>${escapeMarkup(log.body)}</pre></td>
</tr>`,
		)
		.join("\n")

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeMarkup(trace.rootOperationName)}</title>
<style>
body { background:#0b0b0b; color:#ede7da; font-family: ui-monospace, SFMono-Regular, monospace; margin:24px; }
h1,h2 { color:#f4a51c; }
.muted { color:#9f9788; }
table { width:100%; border-collapse: collapse; margin-top:16px; }
th, td { border-bottom:1px solid #2a2520; padding:8px; text-align:left; vertical-align:top; }
pre { white-space:pre-wrap; margin:0; color:#ede7da; }
</style>
</head>
<body>
<h1>${escapeMarkup(trace.rootOperationName)}</h1>
<p class="muted">${escapeMarkup(trace.serviceName)} · ${lifecycleLabel(trace)} · ${trace.durationMs.toFixed(2)}ms · ${trace.spanCount} spans · ${logs.length} logs</p>
<p class="muted">${escapeMarkup(trace.traceId)}</p>
<h2>Spans</h2>
<table>
<thead><tr><th>Operation</th><th>Service</th><th>State</th><th>Status</th><th>Duration</th><th>Logs</th></tr></thead>
<tbody>${spansHtml}</tbody>
</table>
<h2>Logs</h2>
<table>
<thead><tr><th>Time</th><th>Level</th><th>Scope</th><th>Body</th></tr></thead>
<tbody>${logsHtml}</tbody>
</table>
</body>
</html>`
}

// Fail-fast guard on the ingest worker round-trip. The worker queue is
// FIFO: when the worker falls behind (SQLite degradation, runaway DB
// growth), every OTLP POST otherwise waits in line while the exporter
// gives up, abandons its socket and opens another on the next flush.
// Shedding the batch with a 500 completes the request cycle and keeps
// the socket count flat. The timeout interrupts the queued RPC too.
const INGEST_SHED_TIMEOUT = Duration.seconds(30)
const shedIngestLoad = (method: string) =>
	Effect.fail(
		new IngestError({
			message: `${method} timed out after ${Duration.toSeconds(INGEST_SHED_TIMEOUT)}s: ingest worker is backlogged; batch dropped`,
		}),
	)

export const withIngestShedTimeout = <A, E, R>(
	effect: Effect.Effect<A, E, R>,
	method: string,
) =>
	effect.pipe(
		Effect.timeoutOrElse({
			duration: INGEST_SHED_TIMEOUT,
			orElse: () => shedIngestLoad(method),
		}),
	)

const TelemetryGroupLive = HttpApiBuilder.group(
	MotelHttpApi,
	"telemetry",
	(handlers) =>
		handlers
			.handle("root", () =>
				Effect.succeed(
					"motel local telemetry server\n\nPOST /v1/traces\nPOST /v1/logs\nGET /api/services\nGET /api/traces\nGET /api/traces/search\nGET /api/traces/stats\nGET /api/traces/<trace-id>\nGET /api/traces/<trace-id>/spans\nGET /api/traces/<trace-id>/logs\nGET /api/spans/search\nGET /api/spans/<span-id>\nGET /api/spans/<span-id>/logs\nGET /api/logs\nGET /api/logs/search\nGET /api/logs/stats\nGET /api/ai/calls\nGET /api/ai/calls/<span-id>\nGET /api/ai/stats\nGET /api/facets?type=logs&field=severity\nGET /api/docs\nGET /api/docs/<name>\nGET /openapi.json\nGET /docs\nGET /trace/<trace-id>\n",
				),
			)
			.handle("health", () =>
				HttpMiddleware.withLoggerDisabled(Effect.succeed(healthPayload())),
			)
			// OTLP ingest is routed to the worker thread via AsyncIngest
			// so the main event loop stays free during heavy SQLite writes.
			// Read queries use a separate query worker so synchronous SQLite
			// work cannot block the HTTP event loop.
			.handleRaw("ingestTraces", ({ request }) =>
				HttpMiddleware.withLoggerDisabled(
					Effect.gen(function* () {
						const contentType = request.headers["content-type"]
						const encoding = negotiateOtlpEncoding(contentType)
						if (encoding === null) {
							return unsupportedMediaTypeResponse(contentType)
						}
						const decoded = yield* readOtlpPayload(
							request,
							encoding,
							decodeProtobufTraces,
							"Invalid OTLP trace export payload.",
						)
						if (decoded._tag === "invalid") {
							return otlpErrorResponse(
								encoding,
								400,
								INVALID_ARGUMENT,
								decoded.message,
							)
						}
						const ingested = yield* Effect.match(
							withIngestShedTimeout(
								Effect.flatMap(AsyncIngest, (ingest) =>
									ingest.ingestTraces({ payload: decoded.payload }),
								),
								"ingestTraces",
							),
							{
								onFailure: (error) => ({
									_tag: "failed" as const,
									message: errorMessage(error),
									overBound:
										error._tag === "IngestError" && error.kind === "overBound",
								}),
								onSuccess: (value) => ({
									_tag: "ingested" as const,
									value,
								}),
							},
						)
						if (ingested._tag === "failed") {
							if (ingested.overBound) {
								return HttpServerResponse.setHeader(
									otlpErrorResponse(
										encoding,
										429,
										RESOURCE_EXHAUSTED,
										ingested.message,
									),
									"retry-after",
									"1",
								)
							}
							return otlpErrorResponse(
								encoding,
								500,
								INTERNAL,
								ingested.message,
							)
						}
						yield* logIngest("traces", encoding, ingested.value.insertedSpans)
						return otlpSuccessResponse(
							encoding,
							{
								name: INSERTED_SPANS_HEADER,
								value: ingested.value.insertedSpans,
							},
							encodeProtobufTraceSuccess,
						)
					}),
				),
			)
			.handleRaw("ingestLogs", ({ request }) =>
				HttpMiddleware.withLoggerDisabled(
					Effect.gen(function* () {
						const contentType = request.headers["content-type"]
						const encoding = negotiateOtlpEncoding(contentType)
						if (encoding === null) {
							return unsupportedMediaTypeResponse(contentType)
						}
						const decoded = yield* readOtlpPayload(
							request,
							encoding,
							decodeProtobufLogs,
							"Invalid OTLP log export payload.",
						)
						if (decoded._tag === "invalid") {
							return otlpErrorResponse(
								encoding,
								400,
								INVALID_ARGUMENT,
								decoded.message,
							)
						}
						const ingested = yield* Effect.match(
							withIngestShedTimeout(
								Effect.flatMap(AsyncIngest, (ingest) =>
									ingest.ingestLogs({ payload: decoded.payload }),
								),
								"ingestLogs",
							),
							{
								onFailure: (error) => ({
									_tag: "failed" as const,
									message: errorMessage(error),
									overBound:
										error._tag === "IngestError" && error.kind === "overBound",
								}),
								onSuccess: (value) => ({
									_tag: "ingested" as const,
									value,
								}),
							},
						)
						if (ingested._tag === "failed") {
							if (ingested.overBound) {
								return HttpServerResponse.setHeader(
									otlpErrorResponse(
										encoding,
										429,
										RESOURCE_EXHAUSTED,
										ingested.message,
									),
									"retry-after",
									"1",
								)
							}
							return otlpErrorResponse(
								encoding,
								500,
								INTERNAL,
								ingested.message,
							)
						}
						yield* logIngest("logs", encoding, ingested.value.insertedLogs)
						return otlpSuccessResponse(
							encoding,
							{
								name: INSERTED_LOGS_HEADER,
								value: ingested.value.insertedLogs,
							},
							encodeProtobufLogsSuccess,
						)
					}),
				),
			)
			.handle("services", () =>
				Effect.map(
					withRead((store) => store.listServices),
					(data) => ({ data }),
				).pipe(withQueryFailures),
			)
			.handle("traces", ({ query }) =>
				Effect.gen(function* () {
					const lookbackMinutes = Duration.toMinutes(query.lookback)
					const data = yield* withRead((store) =>
						store.listTraceSummaries(query.service ?? null, {
							limit: query.limit + 1,
							lookbackMinutes,
							...traceCursorArgs(query.cursor ?? null),
						}),
					).pipe(withQueryFailures)
					return paginateSummaries(data, {
						limit: query.limit,
						lookbackMinutes,
					})
				}),
			)
			.handle("searchTraces", ({ query }) =>
				Effect.gen(function* () {
					const lookbackMinutes = Duration.toMinutes(query.lookback)
					const filters = yield* readAttributeFilters
					const data = yield* withRead((store) =>
						store.searchTraceSummaries({
							serviceName: query.service ?? null,
							operation: query.operation ?? null,
							status: query.status ?? null,
							minDurationMs: query.minDurationMs ?? null,
							...filters,
							aiText: query.aiText ?? null,
							limit: query.limit + 1,
							lookbackMinutes,
							...traceCursorArgs(query.cursor ?? null),
						}),
					).pipe(withQueryFailures)
					return paginateSummaries(data, {
						limit: query.limit,
						lookbackMinutes,
					})
				}),
			)
			.handle("traceStats", ({ query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					const data = yield* withRead((store) =>
						store.traceStats({
							groupBy: query.groupBy,
							agg: query.agg,
							serviceName: query.service ?? null,
							operation: query.operation ?? null,
							status: query.status ?? null,
							minDurationMs: query.minDurationMs ?? null,
							...filters,
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
						}),
					).pipe(withQueryFailures)
					return { data }
				}),
			)
			.handle("searchSpans", ({ query }) =>
				Effect.gen(function* () {
					const lookbackMinutes = Duration.toMinutes(query.lookback)
					const filters = yield* readAttributeFilters
					const data = yield* withRead((store) =>
						store.searchSpans({
							serviceName: query.service ?? null,
							traceId: query.traceId ?? null,
							operation: query.operation ?? null,
							parentOperation: query.parentOperation ?? null,
							status: query.status ?? null,
							...filters,
							limit: query.limit + 1,
							lookbackMinutes,
						}),
					).pipe(withQueryFailures)
					const truncated = data.length > query.limit
					const page = truncated ? data.slice(0, query.limit) : data
					return {
						data: page,
						meta: listMeta({
							limit: query.limit,
							lookbackMinutes,
							returned: page.length,
							truncated,
							nextCursor: null,
						}),
					}
				}),
			)
			.handle("traceLogs", ({ params, query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					return yield* loadLogsPage(
						{
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							cursor: query.cursor ?? null,
							...filters,
						},
						{ traceId: params.traceId },
					).pipe(withQueryFailures)
				}),
			)
			.handle("traceSpans", ({ params }) =>
				Effect.map(
					withRead((store) => store.listTraceSpans(params.traceId)),
					(data) => ({ data }),
				).pipe(withQueryFailures),
			)
			.handle("spanLogs", ({ params, query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					return yield* loadLogsPage(
						{
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							cursor: query.cursor ?? null,
							...filters,
						},
						{ spanId: params.spanId },
					).pipe(withQueryFailures)
				}),
			)
			.handle("span", ({ params }) =>
				Effect.gen(function* () {
					const data = yield* withRead((store) =>
						store.getSpan(params.spanId),
					).pipe(withQueryFailures)
					if (!data) {
						return yield* new NotFoundError({ error: "Span not found" })
					}
					return { data }
				}),
			)
			.handle("trace", ({ params }) =>
				Effect.gen(function* () {
					const data = yield* withRead((store) =>
						store.getTrace(params.traceId),
					).pipe(withQueryFailures)
					if (!data) {
						return yield* new NotFoundError({ error: "Trace not found" })
					}
					return { data }
				}),
			)
			.handle("logs", ({ query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					return yield* loadLogsPage(
						{
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							cursor: query.cursor ?? null,
							...filters,
						},
						{
							serviceName: query.service ?? null,
							severity: query.severity ?? null,
							traceId: query.traceId ?? null,
							spanId: query.spanId ?? null,
							body: query.body ?? null,
						},
					).pipe(withQueryFailures)
				}),
			)
			.handle("searchLogs", ({ query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					return yield* loadLogsPage(
						{
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							cursor: query.cursor ?? null,
							...filters,
						},
						{
							serviceName: query.service ?? null,
							severity: query.severity ?? null,
							traceId: query.traceId ?? null,
							spanId: query.spanId ?? null,
							body: query.body ?? null,
						},
					).pipe(withQueryFailures)
				}),
			)
			.handle("logStats", ({ query }) =>
				Effect.gen(function* () {
					const filters = yield* readAttributeFilters
					const data = yield* withRead((store) =>
						store.logStats({
							groupBy: query.groupBy,
							agg: "count",
							serviceName: query.service ?? null,
							traceId: query.traceId ?? null,
							spanId: query.spanId ?? null,
							body: query.body ?? null,
							...filters,
							limit: query.limit,
							lookbackMinutes: Duration.toMinutes(query.lookback),
						}),
					).pipe(withQueryFailures)
					return { data }
				}),
			)
			.handle("docs", () =>
				Effect.succeed({
					docs: [
						{
							name: "debug",
							title: "Motel Debug Workflow",
							path: "/api/docs/debug",
						},
						{
							name: "effect",
							title: "Effect Instrumentation Guide",
							path: "/api/docs/effect",
						},
					],
				}),
			)
			.handle("doc", ({ params }) =>
				Effect.gen(function* () {
					const fileSystem = yield* FileSystem.FileSystem
					const docFiles: Record<string, string> = {
						debug: path.resolve(
							import.meta.dir,
							"../skills/motel-debug/SKILL.md",
						),
						effect: path.resolve(
							import.meta.dir,
							"../skills/motel-debug/references/effect.md",
						),
					}
					const filePath = docFiles[params.name]
					if (!filePath) {
						return yield* new NotFoundError({
							error: `Unknown doc: ${params.name}. Available: ${Object.keys(docFiles).join(", ")}`,
						})
					}
					return yield* fileSystem.readFileString(filePath).pipe(
						Effect.catch(() =>
							Effect.fail(
								new NotFoundError({
									error: `Doc file not found: ${params.name}`,
								}),
							),
						),
					)
				}),
			)
			.handle("facets", ({ query }) =>
				Effect.gen(function* () {
					const data = yield* withRead((store) =>
						store.listFacets({
							type: query.type,
							field: query.field,
							serviceName: query.service ?? null,
							key: query.key ?? null,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							limit: query.limit,
						}),
					).pipe(withQueryFailures)
					return { data }
				}),
			)
			.handle("aiCalls", ({ query }) =>
				Effect.gen(function* () {
					const lookbackMinutes = Duration.toMinutes(query.lookback)
					const data = yield* withRead((store) =>
						store.searchAiCalls({
							service: query.service ?? null,
							traceId: query.traceId ?? null,
							sessionId: query.sessionId ?? null,
							functionId: query.functionId ?? null,
							provider: query.provider ?? null,
							model: query.model ?? null,
							operation: query.operation ?? null,
							status: query.status ?? null,
							minDurationMs: query.minDurationMs ?? null,
							text: query.text ?? null,
							lookbackMinutes,
							limit: query.limit,
						}),
					).pipe(withQueryFailures)
					return {
						data,
						meta: listMeta({
							limit: query.limit,
							lookbackMinutes,
							returned: data.length,
							truncated: false,
							nextCursor: null,
						}),
					}
				}),
			)
			.handle("aiCall", ({ params }) =>
				Effect.gen(function* () {
					const data = yield* withRead((store) =>
						store.getAiCall(params.spanId),
					).pipe(withQueryFailures)
					if (!data) {
						return yield* new NotFoundError({ error: "AI call not found" })
					}
					return { data }
				}),
			)
			.handle("aiStats", ({ query }) =>
				Effect.gen(function* () {
					const data = yield* withRead((store) =>
						store.aiCallStats({
							groupBy: query.groupBy,
							agg: query.agg,
							service: query.service ?? null,
							traceId: query.traceId ?? null,
							sessionId: query.sessionId ?? null,
							functionId: query.functionId ?? null,
							provider: query.provider ?? null,
							model: query.model ?? null,
							operation: query.operation ?? null,
							status: query.status ?? null,
							minDurationMs: query.minDurationMs ?? null,
							lookbackMinutes: Duration.toMinutes(query.lookback),
							limit: query.limit,
						}),
					).pipe(withQueryFailures)
					return { data }
				}),
			)
			.handle("tracePage", ({ params }) =>
				Effect.gen(function* () {
					const trace = yield* withRead((store) =>
						store.getTrace(params.traceId),
					).pipe(withQueryFailures)
					if (!trace) {
						return yield* new NotFoundError({ error: "Trace not found" })
					}
					const logs = yield* withRead((store) =>
						store.listTraceLogs(params.traceId),
					).pipe(withQueryFailures)
					return renderTracePage(trace, logs)
				}),
			),
)

// ---------------------------------------------------------------------------
// App layer: HTTP router + static SPA + telemetry store
// ---------------------------------------------------------------------------

// API routes come from the Effect HttpApi definition. Everything under
// /api/*, /v1/*, /openapi.json, /docs is handled here.
const ApiLayer = HttpApiBuilder.layer(MotelHttpApi, {
	openapiPath: "/openapi.json",
}).pipe(
	Layer.provide(TelemetryGroupLive),
	Layer.provide(
		HttpApiScalar.layer(MotelHttpApi, {
			scalar: { forceDarkModeState: "dark", showOperationId: true },
		}),
	),
)

// Web UI: Vite-built SPA served from web/dist. HttpStaticServer.layer
// handles GET /*, filesystem lookup under `root`, and SPA fallback to
// index.html for unknown paths — replacing the hand-rolled serveWebUi
// wrapper that previously lived inline with Bun.serve. The API routes
// above take precedence because HttpApi registers specific paths that
// the router matches before falling through to the /* catch-all.
const WEB_DIST_DIR = path.resolve(import.meta.dir, "../web/dist")
const StaticLayer = HttpStaticServer.layer({
	root: WEB_DIST_DIR,
	spa: true,
})

// Registry-entry writer as a scoped acquisition. The entry is published
// after BunHttpServer.layer binds the socket (scope acquisition order)
// and removed on scope release, so a bind failure never leaves a zombie
// entry and a graceful shutdown cleans up alongside the server stop —
// both in the same finalizer chain managed by Layer.launch.
const RegistryLayer = Layer.effectDiscard(
	Effect.acquireRelease(
		Effect.sync(() => {
			serverStartedAt = new Date().toISOString()
			try {
				writeRegistryEntry({
					pid: process.pid,
					url: config.otel.baseUrl,
					workdir: process.cwd(),
					startedAt: serverStartedAt,
					version: MOTEL_VERSION,
					databasePath: config.otel.databasePath,
					instanceId: process.env.MOTEL_DAEMON_INSTANCE_ID?.trim(),
					processIdentity: processIdentity(process.pid) ?? undefined,
				})
			} catch (err) {
				console.warn(
					`motel: failed to write registry entry: ${(err as Error).message}`,
				)
			}
		}),
		() => Effect.sync(() => removeRegistryEntry(process.pid)),
	),
)

// ---------------------------------------------------------------------------
// Server lifecycle
// ---------------------------------------------------------------------------

/**
 * Launchable server layer. Composes the API + static UI + store + registry,
 * wraps the whole stack in HttpMiddleware.tracer (per-request OTel spans
 * with http.method / url / status / user-agent attributes), and binds the
 * socket via @effect/platform-bun's BunHttpServer. Use from server.ts:
 *
 *   await Effect.runPromise(Layer.launch(ServerLive))
 *
 * Socket lifecycle, graceful shutdown, and error propagation are managed
 * by the BunHttpServer layer's Scope — no hand-rolled start/stop plumbing.
 * `reusePort: true` is retained as defense-in-depth against TIME_WAIT
 * rebind conflicts (the registry-based adoption path in daemon.ts is the
 * primary protection, but this covers a raw `bun src/server.ts` restart).
 */
export const ServerLive = HttpRouter.serve(
	Layer.mergeAll(ApiLayer, StaticLayer, RegistryLayer),
	{
		// Decompress gzip and deflate request bodies before the OTLP readers
		// run. Other codings get a 415, and the decompressed output uses the
		// same configured body limit as the compressed input.
		middleware: (effect) =>
			HttpMiddleware.decompression({
				maxDecompressedSize: ByteSize.mebibytes(config.otel.maxBodySizeMb),
			})(HttpMiddleware.tracer(effect)),
	},
).pipe(
	// OTLP ingest paths are NOT traced by the middleware, otherwise
	// MOTEL_OTEL_ENABLED creates a feedback loop: every outbound span
	// POSTs to /v1/traces, the tracer emits a span for that POST, which
	// POSTs again on the next flush. This also shaves ~1 KB of header
	// attributes off every ingest request that would have been written
	// to the spans table as noise.
	Layer.provide(
		HttpMiddleware.layerTracerDisabledForUrls([
			"/api/health",
			"/v1/traces",
			"/v1/logs",
		]),
	),
	// The telemetry worker owns ingest, migrations, and bounded maintenance.
	// Readonly subprocesses keep native SQLite calls off the HTTP event loop and
	// can be terminated on deadline without retiring the ingestion worker.
	Layer.provideMerge(AsyncIngestLive),
	Layer.provideMerge(TelemetryQueryLive),
	Layer.provideMerge(
		BunHttpServer.layer({
			port: config.otel.port,
			hostname: config.otel.host,
			idleTimeout: Math.ceil(config.otel.queryDeadlineMs / 1000) + 5,
			reusePort: true,
			routes: {
				"/api/health": () => Response.json(healthPayload()),
			},
		}),
	),
	Layer.provide(
		Layer.succeed(
			HttpIncomingMessage.MaxBodySize,
			ByteSize.mebibytes(config.otel.maxBodySizeMb),
		),
	),
)
