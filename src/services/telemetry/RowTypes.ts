import { Schema } from "effect"
import type { TraceSpanItem } from "../../Domain.js"
import { SpanId, TraceId } from "../../Domain.js"

export interface SpanRow {
	readonly trace_id: string
	readonly span_id: string
	readonly parent_span_id: string | null
	readonly service_name: string
	readonly scope_name: string | null
	readonly operation_name: string
	readonly kind: string | null
	readonly start_time_ms: number
	readonly end_time_ms: number
	readonly duration_ms: number
	readonly status: string
	readonly attributes_json: string
	readonly resource_json: string
	readonly events_json: string
}

export interface LogRow {
	readonly id: number
	readonly trace_id: string | null
	readonly span_id: string | null
	readonly service_name: string
	readonly scope_name: string | null
	readonly severity_text: string
	readonly timestamp_ms: number
	readonly body: string
	readonly attributes_json: string
	readonly resource_json: string
}

const stringOrNull = Schema.NullOr(Schema.String)
const optionalStringOrNull = Schema.optional(stringOrNull)
const optionalTraceIdOrNull = Schema.optional(Schema.NullOr(TraceId))
const optionalSpanIdOrNull = Schema.optional(Schema.NullOr(SpanId))
const optionalNumber = Schema.optional(Schema.Number)
const optionalNumberOrNull = Schema.optional(Schema.NullOr(Schema.Number))
const stringRecord = Schema.optional(
	Schema.Record(Schema.String, Schema.String),
)

export const TraceListOptions = Schema.Struct({
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optional(Schema.String),
})

export const TraceSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optional(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	aiText: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optional(Schema.String),
})

export const TraceStatsSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optional(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	aiText: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorStartedAtMs: optionalNumber,
	cursorTraceId: Schema.optional(Schema.String),
	groupBy: Schema.String,
	agg: Schema.Literals(["count", "avg_duration", "p95_duration", "error_rate"]),
})

export const LogSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	severity: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	spanId: optionalSpanIdOrNull,
	body: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorTimestampMs: optionalNumber,
	cursorId: Schema.optional(Schema.String),
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
})

export const SpanSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	operation: optionalStringOrNull,
	parentOperation: optionalStringOrNull,
	status: Schema.optional(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	sort: Schema.optional(
		Schema.NullOr(Schema.Literals(["duration_desc", "start_desc"])),
	),
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
})

export const LogStatsSearch = Schema.Struct({
	serviceName: optionalStringOrNull,
	severity: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	spanId: optionalSpanIdOrNull,
	body: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
	cursorTimestampMs: optionalNumber,
	cursorId: Schema.optional(Schema.String),
	attributeFilters: stringRecord,
	attributeContainsFilters: stringRecord,
	groupBy: Schema.String,
	agg: Schema.Literals(["count"]),
})

export const FacetSearch = Schema.Struct({
	type: Schema.Literals(["traces", "logs"]),
	field: Schema.String,
	serviceName: optionalStringOrNull,
	key: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

export const AiCallSearch = Schema.Struct({
	service: optionalStringOrNull,
	traceId: optionalTraceIdOrNull,
	sessionId: optionalStringOrNull,
	functionId: optionalStringOrNull,
	provider: optionalStringOrNull,
	model: optionalStringOrNull,
	operation: optionalStringOrNull,
	status: Schema.optional(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	text: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

export const AiCallStatsSearch = Schema.Struct({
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
	status: Schema.optional(Schema.NullOr(Schema.Literals(["ok", "error"]))),
	minDurationMs: optionalNumberOrNull,
	text: optionalStringOrNull,
	lookbackMinutes: optionalNumber,
	limit: optionalNumber,
})

export type TraceListOptions = typeof TraceListOptions.Type
export type LogSearch = typeof LogSearch.Type
export type TraceSearch = typeof TraceSearch.Type
export type SpanSearch = typeof SpanSearch.Type
export type TraceStatsSearch = typeof TraceStatsSearch.Type
export type LogStatsSearch = typeof LogStatsSearch.Type
export type FacetSearch = typeof FacetSearch.Type
export type AiCallSearch = typeof AiCallSearch.Type
export type AiCallStatsSearch = typeof AiCallStatsSearch.Type

export interface TraceSummaryRow {
	readonly trace_id: string
	readonly service_name: string
	readonly root_operation_name: string
	readonly started_at_ms: number
	readonly ended_at_ms?: number
	readonly active_span_count: number
	readonly duration_ms: number
	readonly span_count: number
	readonly error_count: number
}

export type InternalTraceSpanItem = TraceSpanItem & {
	readonly syntheticMissingParent?: boolean
}
