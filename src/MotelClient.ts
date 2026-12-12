import { Context, Effect, Layer, Schema } from "effect"
import type { SpanId, TraceId } from "./Domain.js"
import {
	AiCallDetailResponse,
	AiCallList,
	DocIndex,
	FacetList,
	Health,
	LogList,
	PaginatedSpanList,
	ServiceList,
	SpanList,
	SpanResponse,
	StatList,
	TraceResponse,
	TraceSummaryList,
} from "./HttpApi.js"
import { Locator } from "./Locator.js"

export class MotelHttpError extends Error {
	readonly _tag = "MotelHttpError"
	constructor(
		readonly status: number,
		readonly detail: string,
	) {
		super(`motel returned HTTP ${status}: ${detail}`)
	}
}

type QueryValue = string | number | boolean | null | undefined
type Query = Readonly<Record<string, QueryValue>>
type AttributeFilters = Readonly<Record<string, string>>

const appendQuery = (url: URL, query: Query | undefined) => {
	if (!query) return url
	for (const [key, value] of Object.entries(query)) {
		if (value === undefined || value === null || value === "") continue
		url.searchParams.set(key, String(value))
	}
	return url
}

const appendAttributes = (
	url: URL,
	prefix: "attr" | "attrContains",
	attributes: AttributeFilters | undefined,
) => {
	if (!attributes) return url
	for (const [key, value] of Object.entries(attributes)) {
		url.searchParams.set(`${prefix}.${key}`, value)
	}
	return url
}

const appendAllAttributes = (
	url: URL,
	attributes: AttributeFilters | undefined,
	attributeContains: AttributeFilters | undefined,
) =>
	appendAttributes(
		appendAttributes(url, "attr", attributes),
		"attrContains",
		attributeContains,
	)

export type SearchTracesInput = {
	readonly service?: string
	readonly operation?: string
	readonly status?: "ok" | "error"
	readonly minDurationMs?: number
	readonly lookback?: string
	readonly limit?: number
	readonly cursor?: string
	readonly attributes?: AttributeFilters
	readonly attributeContains?: AttributeFilters
}

export type SearchSpansInput = {
	readonly service?: string
	readonly traceId?: TraceId
	readonly operation?: string
	readonly parentOperation?: string
	readonly status?: "ok" | "error"
	readonly minDurationMs?: number
	readonly sort?: "duration_desc" | "start_desc"
	readonly lookback?: string
	readonly limit?: number
	readonly attributes?: AttributeFilters
	readonly attributeContains?: AttributeFilters
}

export type SearchLogsInput = {
	readonly service?: string
	readonly severity?: string
	readonly traceId?: TraceId
	readonly spanId?: SpanId
	readonly body?: string
	readonly lookback?: string
	readonly limit?: number
	readonly cursor?: string
	readonly attributes?: AttributeFilters
	readonly attributeContains?: AttributeFilters
}

export type TraceStatsInput = {
	readonly groupBy: string
	readonly agg: "count" | "avg_duration" | "p95_duration" | "error_rate"
	readonly service?: string
	readonly operation?: string
	readonly status?: "ok" | "error"
	readonly minDurationMs?: number
	readonly lookback?: string
	readonly limit?: number
	readonly attributes?: AttributeFilters
}

export type LogStatsInput = {
	readonly groupBy: string
	readonly service?: string
	readonly traceId?: TraceId
	readonly spanId?: SpanId
	readonly body?: string
	readonly lookback?: string
	readonly limit?: number
	readonly attributes?: AttributeFilters
}

export type FacetsInput = {
	readonly type: "traces" | "logs"
	readonly field: string
	readonly key?: string
	readonly service?: string
	readonly lookback?: string
	readonly limit?: number
}

export type TraceLogOptions = {
	readonly lookback?: string
	readonly limit?: number
	readonly cursor?: string
}

export type AiCallSearchInput = {
	readonly service?: string
	readonly traceId?: TraceId
	readonly sessionId?: string
	readonly functionId?: string
	readonly provider?: string
	readonly model?: string
	readonly operation?: string
	readonly status?: "ok" | "error"
	readonly minDurationMs?: number
	readonly text?: string
	readonly lookback?: string
	readonly limit?: number
}

export type AiCallStatsInput = {
	readonly groupBy: "provider" | "model" | "functionId" | "sessionId" | "status"
	readonly agg:
		| "count"
		| "avg_duration"
		| "p95_duration"
		| "total_input_tokens"
		| "total_output_tokens"
	readonly service?: string
	readonly traceId?: TraceId
	readonly sessionId?: string
	readonly functionId?: string
	readonly provider?: string
	readonly model?: string
	readonly operation?: string
	readonly status?: "ok" | "error"
	readonly minDurationMs?: number
	readonly lookback?: string
	readonly limit?: number
}

export class MotelClient extends Context.Service<
	MotelClient,
	{
		readonly searchTraces: (
			input: SearchTracesInput,
		) => Effect.Effect<typeof TraceSummaryList.Type, MotelHttpError>
		readonly searchSpans: (
			input: SearchSpansInput,
		) => Effect.Effect<typeof PaginatedSpanList.Type, MotelHttpError>
		readonly getTrace: (
			traceId: TraceId,
		) => Effect.Effect<typeof TraceResponse.Type, MotelHttpError>
		readonly getTraceSpans: (
			traceId: TraceId,
		) => Effect.Effect<typeof SpanList.Type, MotelHttpError>
		readonly getTraceLogs: (
			traceId: TraceId,
			options: TraceLogOptions,
		) => Effect.Effect<typeof LogList.Type, MotelHttpError>
		readonly getSpan: (
			spanId: SpanId,
		) => Effect.Effect<typeof SpanResponse.Type, MotelHttpError>
		readonly getSpanLogs: (
			spanId: SpanId,
			options: TraceLogOptions,
		) => Effect.Effect<typeof LogList.Type, MotelHttpError>
		readonly searchLogs: (
			input: SearchLogsInput,
		) => Effect.Effect<typeof LogList.Type, MotelHttpError>
		readonly searchAiCalls: (
			input: AiCallSearchInput,
		) => Effect.Effect<typeof AiCallList.Type, MotelHttpError>
		readonly getAiCall: (
			spanId: SpanId,
		) => Effect.Effect<typeof AiCallDetailResponse.Type, MotelHttpError>
		readonly aiCallStats: (
			input: AiCallStatsInput,
		) => Effect.Effect<typeof StatList.Type, MotelHttpError>
		readonly traceStats: (
			input: TraceStatsInput,
		) => Effect.Effect<typeof StatList.Type, MotelHttpError>
		readonly logStats: (
			input: LogStatsInput,
		) => Effect.Effect<typeof StatList.Type, MotelHttpError>
		readonly facets: (
			input: FacetsInput,
		) => Effect.Effect<typeof FacetList.Type, MotelHttpError>
		readonly services: Effect.Effect<typeof ServiceList.Type, MotelHttpError>
		readonly health: Effect.Effect<typeof Health.Type, MotelHttpError>
		readonly docs: Effect.Effect<typeof DocIndex.Type, MotelHttpError>
		readonly getDoc: (name: string) => Effect.Effect<string, MotelHttpError>
		readonly openapi: Effect.Effect<unknown, MotelHttpError>
	}
>()("motel/MotelClient") {}

export const MotelClientLive = Layer.effect(
	MotelClient,
	Effect.gen(function* () {
		const locator = yield* Locator

		const get = <A>(
			schema: Schema.Schema<A>,
			path: string,
			query?: Query,
			attributes?: AttributeFilters,
			attributeContains?: AttributeFilters,
		): Effect.Effect<A, MotelHttpError> =>
			Effect.gen(function* () {
				const { url } = yield* Effect.mapError(
					locator.resolve,
					(err) => new MotelHttpError(0, err.message),
				)
				const target = appendAllAttributes(
					appendQuery(new URL(path, url), query),
					attributes,
					attributeContains,
				)
				const result = yield* Effect.tryPromise({
					try: async () => {
						const res = await fetch(target, {
							signal: AbortSignal.timeout(5000),
						})
						const body: unknown = await res
							.json()
							.catch(() => ({ error: "invalid json" }))
						return { ok: res.ok, status: res.status, body }
					},
					catch: (err) =>
						err instanceof MotelHttpError
							? err
							: new MotelHttpError(0, (err as Error).message),
				}).pipe(
					Effect.tapError((err) =>
						err.status === 0 ? locator.invalidate : Effect.void,
					),
				)
				if (!result.ok)
					return yield* Effect.fail(
						new MotelHttpError(result.status, JSON.stringify(result.body)),
					)
				return yield* (
					Schema.decodeUnknownEffect(schema)(result.body) as Effect.Effect<
						A,
						unknown,
						never
					>
				).pipe(
					Effect.mapError(
						(err) => new MotelHttpError(result.status, String(err)),
					),
				)
			})

		return {
			searchTraces: (input) =>
				get(
					TraceSummaryList,
					"/api/traces/search",
					{
						service: input.service,
						operation: input.operation,
						status: input.status,
						minDurationMs: input.minDurationMs,
						lookback: input.lookback,
						limit: input.limit,
						cursor: input.cursor,
					},
					input.attributes,
					input.attributeContains,
				),

			searchSpans: (input) =>
				get(
					PaginatedSpanList,
					"/api/spans/search",
					{
						service: input.service,
						traceId: input.traceId,
						operation: input.operation,
						parentOperation: input.parentOperation,
						status: input.status,
						minDurationMs: input.minDurationMs,
						sort: input.sort,
						lookback: input.lookback,
						limit: input.limit,
					},
					input.attributes,
					input.attributeContains,
				),

			getTrace: (traceId) =>
				get(TraceResponse, `/api/traces/${encodeURIComponent(traceId)}`),

			getTraceSpans: (traceId) =>
				get(SpanList, `/api/traces/${encodeURIComponent(traceId)}/spans`),

			getTraceLogs: (traceId, options) =>
				get(LogList, `/api/traces/${encodeURIComponent(traceId)}/logs`, {
					lookback: options.lookback,
					limit: options.limit,
					cursor: options.cursor,
				}),

			getSpan: (spanId) =>
				get(SpanResponse, `/api/spans/${encodeURIComponent(spanId)}`),

			getSpanLogs: (spanId, options) =>
				get(LogList, `/api/spans/${encodeURIComponent(spanId)}/logs`, {
					lookback: options.lookback,
					limit: options.limit,
					cursor: options.cursor,
				}),

			searchLogs: (input) =>
				get(
					LogList,
					"/api/logs/search",
					{
						service: input.service,
						severity: input.severity,
						traceId: input.traceId,
						spanId: input.spanId,
						body: input.body,
						lookback: input.lookback,
						limit: input.limit,
						cursor: input.cursor,
					},
					input.attributes,
					input.attributeContains,
				),

			searchAiCalls: (input) =>
				get(AiCallList, "/api/ai/calls", {
					service: input.service,
					traceId: input.traceId,
					sessionId: input.sessionId,
					functionId: input.functionId,
					provider: input.provider,
					model: input.model,
					operation: input.operation,
					status: input.status,
					minDurationMs: input.minDurationMs,
					text: input.text,
					lookback: input.lookback,
					limit: input.limit,
				}),

			getAiCall: (spanId) =>
				get(
					AiCallDetailResponse,
					`/api/ai/calls/${encodeURIComponent(spanId)}`,
				),

			aiCallStats: (input) =>
				get(StatList, "/api/ai/stats", {
					groupBy: input.groupBy,
					agg: input.agg,
					service: input.service,
					traceId: input.traceId,
					sessionId: input.sessionId,
					functionId: input.functionId,
					provider: input.provider,
					model: input.model,
					operation: input.operation,
					status: input.status,
					minDurationMs: input.minDurationMs,
					lookback: input.lookback,
					limit: input.limit,
				}),

			traceStats: (input) =>
				get(
					StatList,
					"/api/traces/stats",
					{
						groupBy: input.groupBy,
						agg: input.agg,
						service: input.service,
						operation: input.operation,
						status: input.status,
						minDurationMs: input.minDurationMs,
						lookback: input.lookback,
						limit: input.limit,
					},
					input.attributes,
				),

			logStats: (input) =>
				get(
					StatList,
					"/api/logs/stats",
					{
						groupBy: input.groupBy,
						agg: "count",
						service: input.service,
						traceId: input.traceId,
						spanId: input.spanId,
						body: input.body,
						lookback: input.lookback,
						limit: input.limit,
					},
					input.attributes,
				),

			facets: (input) =>
				get(FacetList, "/api/facets", {
					type: input.type,
					field: input.field,
					key: input.key,
					service: input.service,
					lookback: input.lookback,
					limit: input.limit,
				}),

			services: get(ServiceList, "/api/services"),

			health: get(Health, "/api/health"),

			docs: get(DocIndex, "/api/docs"),

			getDoc: (name) =>
				Effect.gen(function* () {
					const { url } = yield* Effect.mapError(
						locator.resolve,
						(err) => new MotelHttpError(0, err.message),
					)
					return yield* Effect.tryPromise({
						try: async () => {
							const res = await fetch(
								new URL(`/api/docs/${encodeURIComponent(name)}`, url),
								{
									signal: AbortSignal.timeout(5000),
								},
							)
							const body = await res.text()
							if (!res.ok) throw new MotelHttpError(res.status, body)
							return body
						},
						catch: (err) =>
							err instanceof MotelHttpError
								? err
								: new MotelHttpError(0, (err as Error).message),
					}).pipe(
						Effect.tapError((err) =>
							err.status === 0 ? locator.invalidate : Effect.void,
						),
					)
				}),

			openapi: get(Schema.Unknown, "/openapi.json"),
		}
	}),
)
