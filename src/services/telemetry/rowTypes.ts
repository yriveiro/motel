import type { SpanId, TraceId, TraceSpanItem } from "../../domain.js"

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

export interface TraceListOptions {
	readonly lookbackMinutes?: number
	readonly limit?: number
	readonly cursorStartedAtMs?: number
	readonly cursorTraceId?: string
}

export interface LogSearch {
	readonly serviceName?: string | null
	readonly severity?: string | null
	readonly traceId?: TraceId | null
	readonly spanId?: SpanId | null
	readonly body?: string | null
	readonly lookbackMinutes?: number
	readonly limit?: number
	readonly cursorTimestampMs?: number
	readonly cursorId?: string
	readonly attributeFilters?: Readonly<Record<string, string>>
	readonly attributeContainsFilters?: Readonly<Record<string, string>>
}

export interface TraceSearch {
	readonly serviceName?: string | null
	readonly operation?: string | null
	readonly status?: "ok" | "error" | null
	readonly minDurationMs?: number | null
	readonly attributeFilters?: Readonly<Record<string, string>>
	/**
	 * Full-text match against the AI prompt/response/tool attribute values
	 * on any span in the trace (see AI_FTS_KEYS). When set, traces are
	 * filtered to those containing at least one span whose indexed LLM
	 * content matches. Powered by span_attr_fts (FTS5).
	 */
	readonly aiText?: string | null
	readonly lookbackMinutes?: number
	readonly limit?: number
	readonly cursorStartedAtMs?: number
	readonly cursorTraceId?: string
}

export interface SpanSearch {
	readonly serviceName?: string | null
	readonly traceId?: TraceId | null
	readonly operation?: string | null
	readonly parentOperation?: string | null
	readonly status?: "ok" | "error" | null
	readonly minDurationMs?: number | null
	readonly sort?: "duration_desc" | "start_desc" | null
	readonly lookbackMinutes?: number
	readonly limit?: number
	readonly attributeFilters?: Readonly<Record<string, string>>
	readonly attributeContainsFilters?: Readonly<Record<string, string>>
}

export interface TraceStatsSearch extends TraceSearch {
	readonly groupBy: string
	readonly agg: "count" | "avg_duration" | "p95_duration" | "error_rate"
	readonly limit?: number
}

export interface LogStatsSearch extends LogSearch {
	readonly groupBy: string
	readonly agg: "count"
	readonly lookbackMinutes?: number
	readonly limit?: number
}

// FacetItem and StatsItem imported from domain.ts

export interface FacetSearch {
	readonly type: "traces" | "logs"
	readonly field: string
	readonly serviceName?: string | null
	readonly key?: string | null
	readonly lookbackMinutes?: number
	readonly limit?: number
}

export interface AiCallSearch {
	readonly service?: string | null
	readonly traceId?: TraceId | null
	readonly sessionId?: string | null
	readonly functionId?: string | null
	readonly provider?: string | null
	readonly model?: string | null
	readonly operation?: string | null
	readonly status?: "ok" | "error" | null
	readonly minDurationMs?: number | null
	readonly text?: string | null
	readonly lookbackMinutes?: number
	readonly limit?: number
}

export interface AiCallStatsSearch {
	readonly groupBy: "provider" | "model" | "functionId" | "sessionId" | "status"
	readonly agg:
		| "count"
		| "avg_duration"
		| "p95_duration"
		| "total_input_tokens"
		| "total_output_tokens"
	readonly service?: string | null
	readonly traceId?: TraceId | null
	readonly sessionId?: string | null
	readonly functionId?: string | null
	readonly provider?: string | null
	readonly model?: string | null
	readonly operation?: string | null
	readonly status?: "ok" | "error" | null
	readonly minDurationMs?: number | null
	readonly lookbackMinutes?: number
	readonly limit?: number
}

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
