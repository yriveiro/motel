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
} from "../../Domain.js"
import {
	AiCallSearch,
	AiCallStatsSearch,
	FacetSearch,
	LogSearch,
	LogStatsSearch,
	SpanSearch,
	TraceListOptions,
	TraceSearch,
	TraceStatsSearch,
} from "../telemetry/RowTypes.ts"
import { StoreBackend } from "../telemetry/TelemetryStore.ts"

const stringOrNull = Schema.NullOr(Schema.String)

export const QueryRpcs = RpcGroup.make(
	Rpc.make("listServices", {
		success: Schema.Array(Schema.String),
		error: StoreBackend,
	}),
	Rpc.make("listRecentTraces", {
		payload: {
			serviceName: stringOrNull,
			options: Schema.optional(TraceListOptions),
		},
		success: Schema.Array(TraceItem),
		error: StoreBackend,
	}),
	Rpc.make("listTraceSummaries", {
		payload: {
			serviceName: stringOrNull,
			options: Schema.optional(TraceListOptions),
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
