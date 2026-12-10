import { Schema } from "effect"
import * as Rpc from "effect/rpc/Rpc"
import * as RpcGroup from "effect/rpc/RpcGroup"
import type {
	AiCallDetail,
	AiCallSummary,
	FacetItem,
	LogItem,
	SpanItem,
	StatsItem,
	TraceItem,
	TraceSummaryItem,
} from "../domain.js"
import type {
	AiCallSearch,
	AiCallStatsSearch,
	FacetSearch,
	LogSearch,
	LogStatsSearch,
	SpanSearch,
	TraceListOptions,
	TraceSearch,
	TraceStatsSearch,
} from "./TelemetryStore.js"
import { structuredCloneable } from "./workerSchema.js"

export class QueryError extends Schema.TaggedError<QueryError>()("QueryError", {
	message: Schema.String,
}) {}

export const QueryRpcs = RpcGroup.make(
	Rpc.make("listServices", {
		success: structuredCloneable<readonly string[]>(),
		error: QueryError,
	}),
	Rpc.make("listRecentTraces", {
		payload: {
			serviceName: Schema.NullOr(Schema.String),
			options: Schema.optional(structuredCloneable<TraceListOptions>()),
		},
		success: structuredCloneable<readonly TraceItem[]>(),
		error: QueryError,
	}),
	Rpc.make("listTraceSummaries", {
		payload: {
			serviceName: Schema.NullOr(Schema.String),
			options: Schema.optional(structuredCloneable<TraceListOptions>()),
		},
		success: structuredCloneable<readonly TraceSummaryItem[]>(),
		error: QueryError,
	}),
	Rpc.make("searchTraces", {
		payload: structuredCloneable<TraceSearch>(),
		success: structuredCloneable<readonly TraceItem[]>(),
		error: QueryError,
	}),
	Rpc.make("searchTraceSummaries", {
		payload: structuredCloneable<TraceSearch>(),
		success: structuredCloneable<readonly TraceSummaryItem[]>(),
		error: QueryError,
	}),
	Rpc.make("traceStats", {
		payload: structuredCloneable<TraceStatsSearch>(),
		success: structuredCloneable<readonly StatsItem[]>(),
		error: QueryError,
	}),
	Rpc.make("getTrace", {
		payload: Schema.String,
		success: structuredCloneable<TraceItem | null>(),
		error: QueryError,
	}),
	Rpc.make("getSpan", {
		payload: Schema.String,
		success: structuredCloneable<SpanItem | null>(),
		error: QueryError,
	}),
	Rpc.make("listTraceSpans", {
		payload: Schema.String,
		success: structuredCloneable<readonly SpanItem[]>(),
		error: QueryError,
	}),
	Rpc.make("searchSpans", {
		payload: structuredCloneable<SpanSearch>(),
		success: structuredCloneable<readonly SpanItem[]>(),
		error: QueryError,
	}),
	Rpc.make("searchLogs", {
		payload: structuredCloneable<LogSearch>(),
		success: structuredCloneable<readonly LogItem[]>(),
		error: QueryError,
	}),
	Rpc.make("logStats", {
		payload: structuredCloneable<LogStatsSearch>(),
		success: structuredCloneable<readonly StatsItem[]>(),
		error: QueryError,
	}),
	Rpc.make("listFacets", {
		payload: structuredCloneable<FacetSearch>(),
		success: structuredCloneable<readonly FacetItem[]>(),
		error: QueryError,
	}),
	Rpc.make("listRecentLogs", {
		payload: Schema.String,
		success: structuredCloneable<readonly LogItem[]>(),
		error: QueryError,
	}),
	Rpc.make("listTraceLogs", {
		payload: Schema.String,
		success: structuredCloneable<readonly LogItem[]>(),
		error: QueryError,
	}),
	Rpc.make("searchAiCalls", {
		payload: structuredCloneable<AiCallSearch>(),
		success: structuredCloneable<readonly AiCallSummary[]>(),
		error: QueryError,
	}),
	Rpc.make("getAiCall", {
		payload: Schema.String,
		success: structuredCloneable<AiCallDetail | null>(),
		error: QueryError,
	}),
	Rpc.make("aiCallStats", {
		payload: structuredCloneable<AiCallStatsSearch>(),
		success: structuredCloneable<readonly StatsItem[]>(),
		error: QueryError,
	}),
)
