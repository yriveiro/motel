import { Schema } from "effect"
import * as Rpc from "effect/rpc/Rpc"
import * as RpcGroup from "effect/rpc/RpcGroup"
import {
	AiCallDetail,
	AiCallSummary,
	FacetItem,
	LogItem,
	SpanId,
	SpanItem,
	StatsItem,
	TraceId,
	TraceItem,
	TraceSummaryItem,
} from "../domain.js"
import { StoreBackend } from "./TelemetryStore.ts"

const stringOrNull = Schema.NullOr(Schema.String)
const optionalStringOrNull = Schema.optionalKey(stringOrNull)
const optionalTraceIdOrNull = Schema.optionalKey(Schema.NullOr(TraceId))
const optionalSpanIdOrNull = Schema.optionalKey(Schema.NullOr(SpanId))
const optionalNumber = Schema.optionalKey(Schema.Number)
const optionalNumberOrNull = Schema.optionalKey(Schema.NullOr(Schema.Number))
const stringRecord = Schema.optionalKey(
	Schema.Record(Schema.String, Schema.String),
)

const TraceListOptions = Schema.Struct({
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optionalKey(Schema.String),
})

const TraceSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optionalKey(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	aiText: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optionalKey(Schema.String),
})

const TraceStatsSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optionalKey(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	aiText: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optionalKey(Schema.String),
	groupBy: Schema.String,
	agg: Schema.Literals(["count", "avg_duration", "p95_duration", "error_rate"]),
})

const LogSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	severity: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	spanId: optionalSpanIdOrNull,
	body: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorTimestampMs: optionalNumber,
	cursorId: Schema.optionalKey(Schema.String),
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
})

const SpanSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	operation: optionalStringOrNull,
	parentOperation: optionalStringOrNull,
	status: Schema.optionalKey(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	sort: Schema.optionalKey(
		Schema.NullOr(Schema.Literals(["duration_desc", "start_desc"])),
	),
	limit: optionalNumber,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
})

const LogStatsSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	severity: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	spanId: optionalSpanIdOrNull,
	body: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorTimestampMs: optionalNumber,
	cursorId: Schema.optionalKey(Schema.String),
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	groupBy: Schema.String,
	agg: Schema.Literals(["count"]),
})

const FacetSearch = Schema.Struct({
	type: Schema.Literals(["traces", "logs"]),
	field: Schema.String,
	serviceName: optionalStringOrNull,
	key: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

const AiCallSearch = Schema.Struct({
	service: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	sessionId: optionalStringOrNull,
	functionId: optionalStringOrNull,
	provider: optionalStringOrNull,
	model: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optionalKey(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	text: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

const AiCallStatsSearch = Schema.Struct({
	groupBy: Schema.Literals([
		"provider",
		"model",
		"functionId",
		"sessionId",
		"status",
	]),
	agg: Schema.Literals([
		"count",
		"avg_duration",
		"p95_duration",
		"total_input_tokens",
		"total_output_tokens",
	]),
	service: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	sessionId: optionalStringOrNull,
	functionId: optionalStringOrNull,
	provider: optionalStringOrNull,
	model: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optionalKey(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	text: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

export const QueryRpcs = RpcGroup.make(
	Rpc.make("listServices", {
		success: Schema.Array(Schema.String),
		error: StoreBackend,
	}),
	Rpc.make("listRecentTraces", {
		payload: {
			serviceName: stringOrNull,
			options: Schema.optionalKey(TraceListOptions),
		},
		success: Schema.Array(TraceItem),
		error: StoreBackend,
	}),
	Rpc.make("listTraceSummaries", {
		payload: {
			serviceName: stringOrNull,
			options: Schema.optionalKey(TraceListOptions),
		},
		success: Schema.Array(TraceSummaryItem),
		error: StoreBackend,
	}),
	Rpc.make("searchTraces", {
		payload: { input: TraceSearch },
		success: Schema.Array(TraceItem),
		error: StoreBackend,
	}),
	Rpc.make("searchTraceSummaries", {
		payload: { input: TraceSearch },
		success: Schema.Array(TraceSummaryItem),
		error: StoreBackend,
	}),
	Rpc.make("traceStats", {
		payload: { input: TraceStatsSearch },
		success: Schema.Array(StatsItem),
		error: StoreBackend,
	}),
	Rpc.make("getTrace", {
		payload: { traceId: TraceId },
		success: Schema.NullOr(TraceItem),
		error: StoreBackend,
	}),
	Rpc.make("getSpan", {
		payload: { spanId: SpanId },
		success: Schema.NullOr(SpanItem),
		error: StoreBackend,
	}),
	Rpc.make("listTraceSpans", {
		payload: { traceId: TraceId },
		success: Schema.Array(SpanItem),
		error: StoreBackend,
	}),
	Rpc.make("searchSpans", {
		payload: { input: SpanSearch },
		success: Schema.Array(SpanItem),
		error: StoreBackend,
	}),
	Rpc.make("searchLogs", {
		payload: { input: LogSearch },
		success: Schema.Array(LogItem),
		error: StoreBackend,
	}),
	Rpc.make("logStats", {
		payload: { input: LogStatsSearch },
		success: Schema.Array(StatsItem),
		error: StoreBackend,
	}),
	Rpc.make("listFacets", {
		payload: { input: FacetSearch },
		success: Schema.Array(FacetItem),
		error: StoreBackend,
	}),
	Rpc.make("listRecentLogs", {
		payload: { serviceName: Schema.String },
		success: Schema.Array(LogItem),
		error: StoreBackend,
	}),
	Rpc.make("listTraceLogs", {
		payload: { traceId: TraceId },
		success: Schema.Array(LogItem),
		error: StoreBackend,
	}),
	Rpc.make("searchAiCalls", {
		payload: { input: AiCallSearch },
		success: Schema.Array(AiCallSummary),
		error: StoreBackend,
	}),
	Rpc.make("getAiCall", {
		payload: { spanId: SpanId },
		success: Schema.NullOr(AiCallDetail),
		error: StoreBackend,
	}),
	Rpc.make("aiCallStats", {
		payload: { input: AiCallStatsSearch },
		success: Schema.Array(StatsItem),
		error: StoreBackend,
	}),
	Rpc.make("ping", {
		success: Schema.Struct({ ok: Schema.Boolean }),
		error: StoreBackend,
	}),
)
