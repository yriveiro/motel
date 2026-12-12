import { ByteSize, Duration, Effect, FileSystem, Layer } from "effect"
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage"
import * as HttpMiddleware from "effect/http/HttpMiddleware"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServerRequest from "effect/http/HttpServerRequest"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import { HttpApiBuilder, HttpApiScalar } from "effect/http-api"
import {
	parseSpanId,
	parseTraceId,
	type SpanId,
	type TraceId,
} from "./domain.js"
import {
	MotelHttpApi,
	NotFoundError,
	type QueryFailureResponse,
} from "./httpApi.js"
import {
	listMeta,
	logCursorArgs,
	paginateLogs,
	paginateSummaries,
	traceCursorArgs,
} from "./httpListPolicy.js"
import { isOtlpLogExportPayload, isOtlpTraceExportPayload } from "./otlp.js"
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
import { AsyncIngest } from "./services/ingest/AsyncIngestTag.js"
import { IngestError } from "./services/ingest/ingestRpc.js"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./services/query/supervisorErrors.js"
import { StoreBackend } from "./services/telemetry/errors.js"
import type { IngestState } from "./services/telemetry/ingestReadiness.js"
import { TelemetryStoreReadonly } from "./services/telemetry/TelemetryStore.js"

export type MotelHealthPayload = {
	readonly ok: boolean
	readonly service: string
	readonly databasePath: string
	readonly pid: number
	readonly url: string
	readonly workdir: string
	readonly startedAt: string
	readonly version: string
	readonly instanceId?: string | undefined
	readonly ingest: IngestState
}

export type MotelHttpOptions = {
	readonly health: () => MotelHealthPayload
	readonly docs: Readonly<Record<string, string>>
}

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

const errorMessage = (error: unknown): string =>
	error instanceof Error ? error.message : String(error)

type QueryFailurePayload = QueryFailureResponse
const queryErrorResponse = (error: unknown): QueryFailurePayload | null => {
	const message = error instanceof Error ? error.message : String(error)
	if (error instanceof QueryOverloaded)
		return { error: message, code: "QUERY_OVERLOADED" }
	if (error instanceof QueryDeadlineExceeded)
		return { error: message, code: "QUERY_DEADLINE" }
	if (error instanceof QueryUnavailable)
		return { error: message, code: "QUERY_UNAVAILABLE" }
	if (error instanceof StoreBackend)
		return { error: message, code: "STORE_BACKEND" }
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
	readonly lookbackMinutes: number | undefined
	readonly cursor: Parameters<typeof logCursorArgs>[0]
	readonly attributeFilters: Readonly<Record<string, string>>
	readonly attributeContainsFilters: Readonly<Record<string, string>>
}

const loadLogsPage = (
	store: TelemetryStoreReadonly["Service"],
	query: LogPageQuery,
	filters: {
		readonly serviceName?: string | null
		readonly severity?: string | null
		readonly traceId?: TraceId | null
		readonly spanId?: SpanId | null
		readonly body?: string | null
	},
) =>
	Effect.map(
		store.searchLogs({
			...filters,
			...logCursorArgs(query.cursor),
			attributeFilters: query.attributeFilters,
			attributeContainsFilters: query.attributeContainsFilters,
			lookbackMinutes: query.lookbackMinutes,
			limit: query.limit + 1,
		}),
		(logs) => paginateLogs(logs, query),
	)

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

const makeTelemetryGroupLive = (options: MotelHttpOptions) =>
	HttpApiBuilder.group(
		MotelHttpApi,
		"telemetry",
		Effect.fn(function* (handlers) {
			const ingest = yield* AsyncIngest
			const store = yield* TelemetryStoreReadonly

			return (
				handlers
					.handle("root", () =>
						Effect.succeed(
							"motel local telemetry server\n\nPOST /v1/traces\nPOST /v1/logs\nGET /api/services\nGET /api/traces\nGET /api/traces/search\nGET /api/traces/stats\nGET /api/traces/<trace-id>\nGET /api/traces/<trace-id>/spans\nGET /api/traces/<trace-id>/logs\nGET /api/spans/search\nGET /api/spans/<span-id>\nGET /api/spans/<span-id>/logs\nGET /api/logs\nGET /api/logs/search\nGET /api/logs/stats\nGET /api/ai/calls\nGET /api/ai/calls/<span-id>\nGET /api/ai/stats\nGET /api/facets?type=logs&field=severity\nGET /api/docs\nGET /api/docs/<name>\nGET /openapi.json\nGET /docs\n",
						),
					)
					.handle("health", () =>
						HttpMiddleware.withLoggerDisabled(Effect.succeed(options.health())),
					)
					.handle("readiness", () =>
						HttpMiddleware.withLoggerDisabled(
							Effect.flatMap(ingest.readiness, (snapshot) =>
								snapshot.state === "ready"
									? Effect.succeed(snapshot)
									: Effect.fail(snapshot),
							),
						),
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
									isOtlpTraceExportPayload,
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
										ingest.ingestTraces({
											payload: decoded.payload,
											bytes: decoded.bytes,
										}),
										"ingestTraces",
									),
									{
										onFailure: (error) => ({
											_tag: "failed" as const,
											message: errorMessage(error),
											overBound:
												error._tag === "IngestError" &&
												error.kind === "overBound",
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
								yield* logIngest(
									"traces",
									encoding,
									ingested.value.insertedSpans,
								)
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
									isOtlpLogExportPayload,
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
										ingest.ingestLogs({
											payload: decoded.payload,
											bytes: decoded.bytes,
										}),
										"ingestLogs",
									),
									{
										onFailure: (error) => ({
											_tag: "failed" as const,
											message: errorMessage(error),
											overBound:
												error._tag === "IngestError" &&
												error.kind === "overBound",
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
						Effect.map(store.listServices, (data) => ({ data })).pipe(
							withQueryFailures,
						),
					)
					.handle("traces", ({ query }) =>
						Effect.gen(function* () {
							const lookbackMinutes = Duration.toMinutes(query.lookback)
							const data = yield* store
								.listTraceSummaries(query.service ?? null, {
									limit: query.limit + 1,
									lookbackMinutes,
									...traceCursorArgs(query.cursor ?? null),
								})
								.pipe(withQueryFailures)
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
							const data = yield* store
								.searchTraceSummaries({
									serviceName: query.service ?? null,
									operation: query.operation ?? null,
									status: query.status ?? null,
									minDurationMs: query.minDurationMs ?? null,
									...filters,
									aiText: query.aiText ?? null,
									limit: query.limit + 1,
									lookbackMinutes,
									...traceCursorArgs(query.cursor ?? null),
								})
								.pipe(withQueryFailures)
							return paginateSummaries(data, {
								limit: query.limit,
								lookbackMinutes,
							})
						}),
					)
					.handle("traceStats", ({ query }) =>
						Effect.gen(function* () {
							const filters = yield* readAttributeFilters
							const data = yield* store
								.traceStats({
									groupBy: query.groupBy,
									agg: query.agg,
									serviceName: query.service ?? null,
									operation: query.operation ?? null,
									status: query.status ?? null,
									minDurationMs: query.minDurationMs ?? null,
									...filters,
									limit: query.limit,
									lookbackMinutes: Duration.toMinutes(query.lookback),
								})
								.pipe(withQueryFailures)
							return { data }
						}),
					)
					.handle("searchSpans", ({ query }) =>
						Effect.gen(function* () {
							const lookbackMinutes = Duration.toMinutes(query.lookback)
							const filters = yield* readAttributeFilters
							const data = yield* store
								.searchSpans({
									serviceName: query.service ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
									operation: query.operation ?? null,
									parentOperation: query.parentOperation ?? null,
									status: query.status ?? null,
									minDurationMs: query.minDurationMs ?? null,
									sort: query.sort ?? null,
									...filters,
									limit: query.limit + 1,
									lookbackMinutes,
								})
								.pipe(withQueryFailures)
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
								store,
								{
									limit: query.limit,
									lookbackMinutes: query.lookback
										? Duration.toMinutes(query.lookback)
										: undefined,
									cursor: query.cursor ?? null,
									...filters,
								},
								{ traceId: parseTraceId(params.traceId) },
							).pipe(withQueryFailures)
						}),
					)
					.handle("traceSpans", ({ params }) =>
						Effect.map(
							store.listTraceSpans(parseTraceId(params.traceId)),
							(data) => ({
								data,
							}),
						).pipe(withQueryFailures),
					)
					.handle("spanLogs", ({ params, query }) =>
						Effect.gen(function* () {
							const filters = yield* readAttributeFilters
							return yield* loadLogsPage(
								store,
								{
									limit: query.limit,
									lookbackMinutes: query.lookback
										? Duration.toMinutes(query.lookback)
										: undefined,
									cursor: query.cursor ?? null,
									...filters,
								},
								{ spanId: parseSpanId(params.spanId) },
							).pipe(withQueryFailures)
						}),
					)
					.handle("span", ({ params }) =>
						Effect.gen(function* () {
							const data = yield* store
								.getSpan(parseSpanId(params.spanId))
								.pipe(withQueryFailures)
							if (!data) {
								return yield* new NotFoundError({ error: "Span not found" })
							}
							return { data }
						}),
					)
					.handle("trace", ({ params }) =>
						Effect.gen(function* () {
							const data = yield* store
								.getTrace(parseTraceId(params.traceId))
								.pipe(withQueryFailures)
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
								store,
								{
									limit: query.limit,
									lookbackMinutes: Duration.toMinutes(query.lookback),
									cursor: query.cursor ?? null,
									...filters,
								},
								{
									serviceName: query.service ?? null,
									severity: query.severity ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
									spanId: query.spanId ? parseSpanId(query.spanId) : null,
									body: query.body ?? null,
								},
							).pipe(withQueryFailures)
						}),
					)
					.handle("searchLogs", ({ query }) =>
						Effect.gen(function* () {
							const filters = yield* readAttributeFilters
							return yield* loadLogsPage(
								store,
								{
									limit: query.limit,
									lookbackMinutes: Duration.toMinutes(query.lookback),
									cursor: query.cursor ?? null,
									...filters,
								},
								{
									serviceName: query.service ?? null,
									severity: query.severity ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
									spanId: query.spanId ? parseSpanId(query.spanId) : null,
									body: query.body ?? null,
								},
							).pipe(withQueryFailures)
						}),
					)
					.handle("logStats", ({ query }) =>
						Effect.gen(function* () {
							const filters = yield* readAttributeFilters
							const data = yield* store
								.logStats({
									groupBy: query.groupBy,
									agg: "count",
									serviceName: query.service ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
									spanId: query.spanId ? parseSpanId(query.spanId) : null,
									body: query.body ?? null,
									...filters,
									limit: query.limit,
									lookbackMinutes: Duration.toMinutes(query.lookback),
								})
								.pipe(withQueryFailures)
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
							const filePath = options.docs[params.name]
							if (!filePath) {
								return yield* new NotFoundError({
									error: `Unknown doc: ${params.name}. Available: ${Object.keys(options.docs).join(", ")}`,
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
							const data = yield* store
								.listFacets({
									type: query.type,
									field: query.field,
									serviceName: query.service ?? null,
									key: query.key ?? null,
									lookbackMinutes: Duration.toMinutes(query.lookback),
									limit: query.limit,
								})
								.pipe(withQueryFailures)
							return { data }
						}),
					)
					.handle("aiCalls", ({ query }) =>
						Effect.gen(function* () {
							const lookbackMinutes = Duration.toMinutes(query.lookback)
							const data = yield* store
								.searchAiCalls({
									service: query.service ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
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
								})
								.pipe(withQueryFailures)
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
							const data = yield* store
								.getAiCall(parseSpanId(params.spanId))
								.pipe(withQueryFailures)
							if (!data) {
								return yield* new NotFoundError({ error: "AI call not found" })
							}
							return { data }
						}),
					)
					.handle("aiStats", ({ query }) =>
						Effect.gen(function* () {
							const data = yield* store
								.aiCallStats({
									groupBy: query.groupBy,
									agg: query.agg,
									service: query.service ?? null,
									traceId: query.traceId ? parseTraceId(query.traceId) : null,
									sessionId: query.sessionId ?? null,
									functionId: query.functionId ?? null,
									provider: query.provider ?? null,
									model: query.model ?? null,
									operation: query.operation ?? null,
									status: query.status ?? null,
									minDurationMs: query.minDurationMs ?? null,
									lookbackMinutes: Duration.toMinutes(query.lookback),
									limit: query.limit,
								})
								.pipe(withQueryFailures)
							return { data }
						}),
					)
			)
		}),
	)

export const MotelHttpAppLive = (options: MotelHttpOptions) =>
	HttpApiBuilder.layer(MotelHttpApi, {
		openapiPath: "/openapi.json",
	}).pipe(
		Layer.provide(makeTelemetryGroupLive(options)),
		Layer.provide(
			HttpApiScalar.layer(MotelHttpApi, {
				scalar: { forceDarkModeState: "dark", showOperationId: true },
			}),
		),
		Layer.provide(HttpRouter.cors({})),
	)

type MotelHttpMiddlewareFn = <E, R>(
	effect: Effect.Effect<
		HttpServerResponse.HttpServerResponse,
		E,
		HttpServerRequest.HttpServerRequest | R
	>,
) => Effect.Effect<
	HttpServerResponse.HttpServerResponse,
	E,
	HttpServerRequest.HttpServerRequest | R
>

export const MotelHttpMiddleware =
	(maxBodySizeMb: number): MotelHttpMiddlewareFn =>
	(effect) =>
		HttpMiddleware.decompression({
			maxDecompressedSize: ByteSize.mebibytes(maxBodySizeMb),
		})(HttpMiddleware.tracer(effect))

// OTLP ingest paths are NOT traced, otherwise MOTEL_OTEL_ENABLED
// creates a feedback loop: every outbound span POSTs to /v1/traces,
// the tracer emits a span for that POST, which POSTs again.
export const MotelHttpTracerDisabledLive =
	HttpMiddleware.layerTracerDisabledForUrls([
		"/api/health",
		"/api/readiness",
		"/v1/traces",
		"/v1/logs",
	])

export const MotelHttpMaxBodySizeLive = (maxBodySizeMb: number) =>
	Layer.succeed(
		HttpIncomingMessage.MaxBodySize,
		ByteSize.mebibytes(maxBodySizeMb),
	)
