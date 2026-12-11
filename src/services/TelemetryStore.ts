import { statSync } from "node:fs"
import { dirname } from "node:path"
import * as BunFileSystem from "@effect/platform-bun/BunFileSystem"
import { SqliteClient } from "@effect/sql-sqlite-bun"
import {
	ByteSize,
	Cause,
	Clock,
	Context,
	Duration,
	Effect,
	Exit,
	FileSystem,
	Layer,
	Schedule,
	Schema,
	Scope,
} from "effect"
import * as Reactivity from "effect/reactivity/Reactivity"
import * as Semaphore from "effect/Semaphore"
import type { SqlClient } from "effect/sql/SqlClient"
import { config } from "../config.js"
import type {
	AiCallDetail,
	AiCallSummary,
	FacetItem,
	LogItem,
	SpanItem,
	StatsItem,
	TraceItem,
	TraceSpanEvent,
	TraceSpanItem,
	TraceSummaryItem,
} from "../domain.js"
import {
	AI_ATTR_MAP,
	AI_FIELD_KEYS,
	AI_FTS_KEYS,
	AI_TEXT_SEARCH_KEYS,
	GEN_AI_MARKER_KEYS,
	truncatePreview,
} from "../domain.js"
import {
	attributeMap,
	nanosToMilliseconds,
	normalizeOtlpBinaryId,
	type OtlpLogExportRequest,
	type OtlpTraceExportRequest,
	parseAnyValue,
	spanKindLabel,
	spanStatusLabel,
	stringifyValue,
} from "../otlp.js"
import { START_TIMEOUT_MS } from "../timeouts.js"
import { WriterDiagnostics, type WriterEvent } from "./ingestReadiness.js"
import type {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./queryRpc.js"
import {
	planSizeBatch,
	type TraceAge,
	takeTracesBySpanBudget,
} from "./retentionBatch.js"

interface SpanRow {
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

interface LogRow {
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
	readonly traceId?: string | null
	readonly spanId?: string | null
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
	readonly traceId?: string | null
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
	readonly traceId?: string | null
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
	readonly traceId?: string | null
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

interface TraceSummaryRow {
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

type InternalTraceSpanItem = TraceSpanItem & {
	readonly syntheticMissingParent?: boolean
}

const isSpanRunning = (startTimeMs: number, endTimeMs: number) =>
	endTimeMs <= 0 || endTimeMs < startTimeMs

/**
 * The columns compared to decide whether an exporter resent an export we
 * already stored. `duration_ms` is derived from the two timestamps.
 */
const storedSpanColumns = [
	"parent_span_id",
	"service_name",
	"scope_name",
	"operation_name",
	"kind",
	"start_time_ms",
	"end_time_ms",
	"status",
	"attributes_json",
	"resource_json",
	"events_json",
] as const

/** Whether a stored span row already holds exactly these values, in `storedSpanColumns` order. */
const sameStoredSpan = (
	stored: Record<string, unknown>,
	values: ReadonlyArray<string | number | null>,
) =>
	storedSpanColumns.every((column, index) => {
		const value = stored[column]
		return (typeof value === "bigint" ? Number(value) : value) === values[index]
	})

/** List-valued inputs bind as one JSON array, not one placeholder per value. */
const jsonValues = "(SELECT value FROM json_each(?))"
const jsonPairs =
	"(SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?))"

const liveDurationMs = (
	startTimeMs: number,
	endTimeMs: number,
	isRunning: boolean,
) => Math.max(0, (isRunning ? Date.now() : endTimeMs) - startTimeMs)

const parseSummaryRow = (row: TraceSummaryRow): TraceSummaryItem => ({
	isRunning: row.active_span_count > 0,
	traceId: row.trace_id,
	serviceName: row.service_name ?? "unknown",
	rootOperationName: row.root_operation_name ?? "unknown",
	startedAt: new Date(row.started_at_ms),
	durationMs:
		row.active_span_count > 0
			? liveDurationMs(row.started_at_ms, row.ended_at_ms ?? 0, true)
			: Math.max(0, row.duration_ms),
	spanCount: row.span_count,
	errorCount: row.error_count,
	warnings: [],
})

// Skip attribute facet rows whose value blob is longer than this. Prevents
// multi-MB text attrs (ai.prompt, ai.prompt.messages, etc.) from dominating
// picker-open time — SQLite skips reading those pages from disk when the
// length predicate is evaluated against the page header, taking queries over
// a 2GB database from ~1.2s down to ~370ms. Keys whose values are ALL fat
// simply don't appear in the picker, which is the desired behaviour: you'd
// never want to filter traces by exact-match on a 1MB prompt blob anyway.
const FACET_VALUE_MAX_LEN = 512
const ATTRIBUTE_KEY_SAMPLE_TRACES = 500

const TRACE_SUMMARY_SELECT_SQL = `
	SELECT
		trace_id,
		COALESCE(MIN(CASE WHEN parent_span_id IS NULL THEN service_name END), MIN(service_name)) AS service_name,
		COALESCE(MIN(CASE WHEN parent_span_id IS NULL THEN operation_name END), MIN(operation_name)) AS root_operation_name,
		MIN(start_time_ms) AS started_at_ms,
		MAX(end_time_ms) AS ended_at_ms,
		SUM(CASE WHEN end_time_ms <= 0 OR end_time_ms < start_time_ms THEN 1 ELSE 0 END) AS active_span_count,
		MAX(end_time_ms) - MIN(start_time_ms) AS duration_ms,
		COUNT(*) AS span_count,
		SUM(CASE WHEN status = 'error' THEN 1 ELSE 0 END) AS error_count
	FROM spans
`

// Memoize small repeated JSON records. Resource attributes are the primary
// beneficiary because many spans share the same serialized value; compact
// repeated span attributes also benefit while large unique payloads bypass
// the cache to keep memory bounded for long-running daemons.
const RECORD_PARSE_CACHE_MAX_VALUE_LEN = 1024
const RECORD_PARSE_CACHE_LIMIT = 256
const recordParseCache = new Map<string, Record<string, string>>()
const EMPTY_RECORD: Record<string, string> = {}

const parseRecord = (value: string): Record<string, string> => {
	if (value === "" || value === "{}") return EMPTY_RECORD
	const cacheable = value.length <= RECORD_PARSE_CACHE_MAX_VALUE_LEN
	if (cacheable) {
		const cached = recordParseCache.get(value)
		if (cached !== undefined) return cached
	}
	let parsed: Record<string, string>
	try {
		const json = JSON.parse(value) as Record<string, unknown>
		parsed = Object.fromEntries(
			Object.entries(json).map(([key, entry]) => [key, stringifyValue(entry)]),
		)
	} catch {
		parsed = EMPTY_RECORD
	}
	if (cacheable && recordParseCache.size < RECORD_PARSE_CACHE_LIMIT) {
		recordParseCache.set(value, parsed)
	}
	return parsed
}

const parseEvents = (value: string): readonly TraceSpanEvent[] => {
	if (value === "" || value === "[]") return []
	try {
		const parsed = JSON.parse(value) as Array<{
			name: string
			timestamp: number
			attributes: Record<string, string>
		}>
		if (parsed.length === 0) return []
		return parsed.map((event) => ({
			name: event.name,
			timestamp: new Date(event.timestamp),
			attributes: event.attributes,
		}))
	} catch {
		return []
	}
}

const parseSpanRow = (row: SpanRow): InternalTraceSpanItem => {
	const isRunning = isSpanRunning(row.start_time_ms, row.end_time_ms)
	return {
		spanId: row.span_id,
		parentSpanId: row.parent_span_id,
		serviceName: row.service_name,
		scopeName: row.scope_name,
		kind: row.kind,
		operationName: row.operation_name,
		startTime: new Date(row.start_time_ms),
		isRunning,
		durationMs: liveDurationMs(row.start_time_ms, row.end_time_ms, isRunning),
		status: row.status === "error" ? "error" : "ok",
		depth: 0,
		tags: {
			...parseRecord(row.resource_json),
			...parseRecord(row.attributes_json),
		},
		warnings: [],
		events: parseEvents(row.events_json),
	}
}

const parseLogRow = (row: LogRow): LogItem => ({
	id: String(row.id),
	timestamp: new Date(row.timestamp_ms),
	serviceName: row.service_name,
	severityText: row.severity_text,
	body: row.body,
	traceId: row.trace_id,
	spanId: row.span_id,
	scopeName: row.scope_name,
	attributes: {
		...parseRecord(row.resource_json),
		...parseRecord(row.attributes_json),
	},
})

const orderTraceSpans = (spans: readonly InternalTraceSpanItem[]) => {
	const childrenByParent = new Map<string | null, InternalTraceSpanItem[]>()
	const spanIds = new Set(spans.map((span) => span.spanId))

	for (const span of spans) {
		const key =
			span.parentSpanId && spanIds.has(span.parentSpanId)
				? span.parentSpanId
				: null
		const siblings = childrenByParent.get(key) ?? []
		siblings.push(span)
		childrenByParent.set(key, siblings)
	}

	for (const siblings of childrenByParent.values()) {
		siblings.sort(
			(left, right) =>
				left.startTime.getTime() - right.startTime.getTime() ||
				Number(Boolean(left.syntheticMissingParent)) -
					Number(Boolean(right.syntheticMissingParent)),
		)
	}

	const ordered: Array<InternalTraceSpanItem> = []
	const visit = (parent: string | null, depth: number) => {
		for (const child of childrenByParent.get(parent) ?? []) {
			ordered.push({ ...child, depth })
			visit(child.spanId, depth + 1)
		}
	}

	visit(null, 0)
	return ordered
}

const buildTrace = (
	traceId: string,
	spanRows: readonly SpanRow[],
): TraceItem => {
	const parsedSpans = spanRows.map(parseSpanRow)
	const spanIds = new Set(parsedSpans.map((span) => span.spanId))
	const missingParentGroups = new Map<string, InternalTraceSpanItem[]>()

	for (const span of parsedSpans) {
		if (span.parentSpanId !== null && !spanIds.has(span.parentSpanId)) {
			const siblings = missingParentGroups.get(span.parentSpanId) ?? []
			siblings.push(span)
			missingParentGroups.set(span.parentSpanId, siblings)
		}
	}

	const syntheticParents: InternalTraceSpanItem[] = [
		...missingParentGroups.entries(),
	].map(([missingParentId, children]) => {
		const firstChild = children[0]!
		const startedAtMs = Math.min(
			...children.map((child) => child.startTime.getTime()),
		)
		const endedAtMs = Math.max(
			...children.map((child) => child.startTime.getTime() + child.durationMs),
		)
		return {
			spanId: missingParentId,
			parentSpanId: null,
			serviceName: firstChild.serviceName,
			scopeName: null,
			kind: null,
			operationName: `[missing parent ${missingParentId.slice(0, 8)}]`,
			startTime: new Date(startedAtMs),
			isRunning: children.some((child) => child.isRunning),
			durationMs: Math.max(0, endedAtMs - startedAtMs),
			status: "error",
			depth: 0,
			tags: {},
			warnings: [
				`missing span ${missingParentId} (${children.length} child${children.length === 1 ? "" : "ren"})`,
			],
			events: [],
			syntheticMissingParent: true,
		}
	})

	const orderedSpans = orderTraceSpans([...parsedSpans, ...syntheticParents])
	const startedAtMs = Math.min(
		...orderedSpans.map((span) => span.startTime.getTime()),
	)
	const endedAtMs = Math.max(
		...orderedSpans.map((span) => span.startTime.getTime() + span.durationMs),
	)
	const isRunning = orderedSpans.some((span) => span.isRunning)
	const rootSpan =
		orderedSpans.find(
			(span) => !span.syntheticMissingParent && span.parentSpanId === null,
		) ??
		orderedSpans.find((span) => !span.syntheticMissingParent) ??
		orderedSpans[0] ??
		null
	const warnings = syntheticParents
		.map((span) => span.warnings[0]!)
		.filter((warning) => warning.length > 0)

	return {
		traceId,
		serviceName: rootSpan?.serviceName ?? "unknown",
		rootOperationName: rootSpan?.operationName ?? "unknown",
		startedAt: new Date(startedAtMs),
		isRunning,
		durationMs: Math.max(0, endedAtMs - startedAtMs),
		spanCount: orderedSpans.length,
		errorCount: orderedSpans.filter((span) => span.status === "error").length,
		warnings,
		spans: orderedSpans.map(({ syntheticMissingParent: _, ...span }) => span),
	}
}

const buildSpanItems = (
	traceId: string,
	spanRows: readonly SpanRow[],
): readonly SpanItem[] => {
	const trace = buildTrace(traceId, spanRows)
	const spanById = new Map(trace.spans.map((span) => [span.spanId, span]))
	return trace.spans.map((span) => ({
		traceId,
		rootOperationName: trace.rootOperationName,
		parentOperationName: span.parentSpanId
			? (spanById.get(span.parentSpanId)?.operationName ?? null)
			: null,
		span,
	}))
}

const buildSpanItem = (
	traceId: string,
	spanRows: readonly SpanRow[],
	spanId: string,
): SpanItem | null =>
	buildSpanItems(traceId, spanRows).find(
		(item) => item.span.spanId === spanId,
	) ?? null

const matchesAttributes = (
	attributes: Readonly<Record<string, string>>,
	filters: Readonly<Record<string, string>> | undefined,
) =>
	!filters ||
	Object.entries(filters).every(([key, value]) => attributes[key] === value)

const matchesAttributeContains = (
	attributes: Readonly<Record<string, string>>,
	filters: Readonly<Record<string, string>> | undefined,
) =>
	!filters ||
	Object.entries(filters).every(([key, needle]) => {
		const value = attributes[key]
		return (
			value !== undefined && value.toLowerCase().includes(needle.toLowerCase())
		)
	})

const percentile = (values: readonly number[], ratio: number) => {
	if (values.length === 0) return 0
	const sorted = [...values].sort((left, right) => left - right)
	const index = Math.min(
		sorted.length - 1,
		Math.max(0, Math.ceil(sorted.length * ratio) - 1),
	)
	return sorted[index] ?? 0
}

const tokenizeFts = (value: string) =>
	value.match(/[A-Za-z0-9_]+/g)?.filter((token) => token.length > 1) ?? []

const toFtsMatchQuery = (value: string) => {
	const tokens = tokenizeFts(value)
	if (tokens.length === 0) return null
	return tokens.map((token) => `${token}*`).join(" AND ")
}

export const listServicesSql = () => `
	WITH RECURSIVE
		span_services(name) AS (
			SELECT (SELECT MIN(service_name) FROM spans)
			UNION ALL
			SELECT (SELECT MIN(service_name) FROM spans WHERE service_name > span_services.name) FROM span_services WHERE name IS NOT NULL
		),
		log_services(name) AS (
			SELECT (SELECT MIN(service_name) FROM logs)
			UNION ALL
			SELECT (SELECT MIN(service_name) FROM logs WHERE service_name > log_services.name) FROM log_services WHERE name IS NOT NULL
		)
	SELECT name AS service_name FROM span_services
	WHERE name IS NOT NULL AND EXISTS (
		SELECT 1 FROM spans s INDEXED BY idx_spans_service_time
		WHERE s.service_name = span_services.name AND s.start_time_ms >= ?
	)
	UNION
	SELECT name AS service_name FROM log_services
	WHERE name IS NOT NULL AND EXISTS (
		SELECT 1 FROM logs l INDEXED BY idx_logs_service_time
		WHERE l.service_name = log_services.name AND l.timestamp_ms >= ?
	)
	ORDER BY service_name ASC
`

const buildExactAttributeMatchSubquery = (
	tableName: "span_attributes" | "log_attributes",
	idColumns: readonly string[],
	filters: Readonly<Record<string, string>> | undefined,
) => {
	const entries = Object.entries(filters ?? {})
	if (entries.length === 0) return null
	const disjunction = entries.map(() => "(key = ? AND value = ?)").join(" OR ")
	return {
		sql: `
			SELECT ${idColumns.join(", ")}
			FROM ${tableName}
			WHERE ${disjunction}
			GROUP BY ${idColumns.join(", ")}
			HAVING COUNT(DISTINCT key) = ${entries.length}
		`,
		params: entries.flatMap(([key, value]) => [key, value]),
	}
}

const buildContainsAttributeMatchSubquery = (
	tableName: "span_attributes" | "log_attributes",
	idColumns: readonly string[],
	filters: Readonly<Record<string, string>> | undefined,
) => {
	const entries = Object.entries(filters ?? {})
	if (entries.length === 0) return null
	const disjunction = entries
		.map(() => "(key = ? AND value LIKE ? COLLATE NOCASE)")
		.join(" OR ")
	return {
		sql: `
			SELECT ${idColumns.join(", ")}
			FROM ${tableName}
			WHERE ${disjunction}
			GROUP BY ${idColumns.join(", ")}
			HAVING COUNT(DISTINCT key) = ${entries.length}
		`,
		params: entries.flatMap(([key, value]) => [key, `%${value}%`]),
	}
}

// Read-only surface of the telemetry store. Pulled out so a readonly
// SQLite connection (TUI / HTTP query handlers) can be expressed as a
// distinct service identifier from the writer, without re-declaring
// every query in a wrapper layer. The writer's value still satisfies
// this shape — TelemetryStoreLive can provide both identifiers from
// one underlying object if needed.
export interface TelemetryStoreReader {
	readonly listServices: Effect.Effect<readonly string[], TelemetryReaderError>
	readonly listRecentTraces: (
		serviceName: string | null,
		options?: TraceListOptions,
	) => Effect.Effect<readonly TraceItem[], TelemetryReaderError>
	readonly listTraceSummaries: (
		serviceName: string | null,
		options?: TraceListOptions,
	) => Effect.Effect<readonly TraceSummaryItem[], TelemetryReaderError>
	readonly searchTraces: (
		input: TraceSearch,
	) => Effect.Effect<readonly TraceItem[], TelemetryReaderError>
	readonly searchTraceSummaries: (
		input: TraceSearch,
	) => Effect.Effect<readonly TraceSummaryItem[], TelemetryReaderError>
	readonly traceStats: (
		input: TraceStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
	readonly getTrace: (
		traceId: string,
	) => Effect.Effect<TraceItem | null, TelemetryReaderError>
	readonly getSpan: (
		spanId: string,
	) => Effect.Effect<SpanItem | null, TelemetryReaderError>
	readonly listTraceSpans: (
		traceId: string,
	) => Effect.Effect<readonly SpanItem[], TelemetryReaderError>
	readonly searchSpans: (
		input: SpanSearch,
	) => Effect.Effect<readonly SpanItem[], TelemetryReaderError>
	readonly searchLogs: (
		input: LogSearch,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly logStats: (
		input: LogStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
	readonly listFacets: (
		input: FacetSearch,
	) => Effect.Effect<readonly FacetItem[], TelemetryReaderError>
	readonly listRecentLogs: (
		serviceName: string,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly listTraceLogs: (
		traceId: string,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly searchAiCalls: (
		input: AiCallSearch,
	) => Effect.Effect<readonly AiCallSummary[], TelemetryReaderError>
	readonly getAiCall: (
		spanId: string,
	) => Effect.Effect<AiCallDetail | null, TelemetryReaderError>
	readonly aiCallStats: (
		input: AiCallStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
}

export class TelemetryStoreReadonly extends Context.Service<
	TelemetryStoreReadonly,
	TelemetryStoreReader
>()("motel/TelemetryStoreReadonly") {}

export class TelemetryStore extends Context.Service<
	TelemetryStore,
	TelemetryStoreReader & {
		readonly ingestTraces: (
			payload: OtlpTraceExportRequest,
		) => Effect.Effect<
			{ readonly insertedSpans: number },
			StoreOverBound | StoreBackend
		>
		readonly ingestLogs: (
			payload: OtlpLogExportRequest,
		) => Effect.Effect<
			{ readonly insertedLogs: number },
			StoreOverBound | StoreBackend
		>
		readonly runRetentionNow: Effect.Effect<void, Error>
		readonly makeRoom: Effect.Effect<StoreRoom, Error>
		readonly holdSizeBound: Effect.Effect<void, Error>
		readonly checkWritable: Effect.Effect<void, Error>
	}
>()("motel/TelemetryStore") {}

export interface StoreRoom {
	readonly usedBytes: number
	readonly maxBytes: number
	readonly hasRoom: boolean
}

/** An export refused because a maintenance pass could not free enough space. */
export class StoreOverBound extends Schema.TaggedError<StoreOverBound>()(
	"StoreOverBound",
	{
		usedBytes: Schema.Number,
		maxBytes: Schema.Number,
		message: Schema.String,
	},
) {}

export class StoreBackend extends Schema.TaggedError<StoreBackend>()(
	"StoreBackend",
	{
		message: Schema.String,
	},
) {}

export type TelemetryReaderError =
	| StoreBackend
	| QueryOverloaded
	| QueryDeadlineExceeded
	| QueryUnavailable

/**
 * How this TelemetryStore instance behaves:
 *
 * - `readonly` — opens the SQLite connection read-only and skips every
 *   DDL/DML initialisation. Use this from the TUI (and anywhere else
 *   that only queries); it avoids the "database is locked" race that
 *   happens when a TUI process races a daemon's writer for the schema
 *   pragmas on startup. Writes through the service interface become
 *   runtime errors — but readers don't call them.
 *
 * - `runRetention` — fork the background cleanup loop (age + size cap
 *   eviction, WAL checkpoint). Only one process should own this at a
 *   time. The ingest worker owns it; the HTTP thread and TUI skip it.
 */
export interface TelemetryStoreOptions {
	readonly readonly: boolean
	readonly runRetention: boolean
	readonly databasePath?: string
	/** Overrides `MOTEL_OTEL_MAX_DB_SIZE_MB` for embedded uses and tests. */
	readonly maxDbSizeBytes?: number
	/** Overrides `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT` for embedded uses. */
	readonly evictionLowWaterPercent?: number
	/** Overrides `MOTEL_OTEL_MAX_SPANS` for embedded uses and tests. */
	readonly maxSpans?: number
	/** Overrides `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS` for embedded uses and tests. */
	readonly retentionPassBudgetMs?: number
}

const parseAiOperation = (
	operationName: string,
	genAiOperation?: string | null,
): string => {
	if (operationName.startsWith("ai.")) {
		const parts = operationName.replace(/^ai\./, "").split(".")
		return parts[0] ?? operationName
	}
	return genAiOperation ?? operationName
}

const GEN_AI_MARKER_IN = GEN_AI_MARKER_KEYS.map((key) => `'${key}'`).join(", ")

const AI_ALL_FIELD_KEYS = [
	...new Set([
		...Object.values(AI_FIELD_KEYS).flat(),
		AI_ATTR_MAP.genAiOperation,
	]),
]

/** First non-null attribute value across a field's candidate keys for span `s`. */
const firstAttrSql = (keys: readonly string[]) => {
	const parts = keys.map(
		(key) =>
			`(SELECT value FROM span_attributes AS a WHERE a.trace_id = s.trace_id AND a.span_id = s.span_id AND a.key = '${key}' LIMIT 1)`,
	)
	return `COALESCE(${parts.join(", ")}, 'unknown')`
}

/** First present value across a field's candidate keys. */
const firstPresent = <T>(
	values: ReadonlyMap<string, T> | undefined,
	keys: readonly string[],
): T | null => {
	if (!values) return null
	for (const key of keys) {
		const value = values.get(key)
		if (value != null) return value
	}
	return null
}

const firstAttr = (
	attrs: ReadonlyMap<string, string> | undefined,
	keys: readonly string[],
): string | null => firstPresent(attrs, keys)

const firstAttrNumber = (
	attrs: ReadonlyMap<string, string> | undefined,
	keys: readonly string[],
): number | null => {
	const value = firstPresent(attrs, keys)
	return value != null ? Number(value) : null
}

const firstToken = (
	tokens: ReadonlyMap<string, number> | undefined,
	keys: readonly string[],
): number => firstPresent(tokens, keys) ?? 0

/**
 * AI-call queries seek `idx_spans_ai_time` instead of reading every span
 * in the lookback window. That partial index only holds spans whose
 * operation name is `ai.*`, so a GenAI span recognized by an attribute
 * needs its own index-driven branch: `span_attributes(key, value, ...)`
 * finds the marker rows, then the spans primary key fetches each span.
 * `UNION` returns a span carrying both markers once. A trace-scoped
 * lookup keeps `idx_spans_trace_time`, which the partial index cannot
 * serve, and a database predating the index keeps the unindexed scan.
 * The cutoff binds to the two source branches before the WHERE cutoff.
 */
const aiSpanSourceFor = (
	hasAiIndex: boolean,
	traceScoped: boolean,
	cutoff: number,
	params: Array<string | number>,
) => {
	if (traceScoped || !hasAiIndex) return "spans AS s"
	params.push(cutoff, cutoff)
	return `(
		SELECT rowid FROM spans AS ai INDEXED BY idx_spans_ai_time
		WHERE ai.operation_name LIKE 'ai.%' AND ai.start_time_ms >= ?
		UNION
		SELECT sg.rowid FROM span_attributes AS sa
		JOIN spans AS sg ON sg.trace_id = sa.trace_id AND sg.span_id = sa.span_id
		WHERE sa.key IN (${GEN_AI_MARKER_IN}) AND sg.start_time_ms >= ?
	) AS c JOIN spans AS s ON s.rowid = c.rowid`
}

/**
 * A span is an AI call when its operation name is `ai.*` (Vercel AI
 * SDK) or when it carries a GenAI marker key (the cross-vendor semantic
 * convention). An AI SDK span that also carries a GenAI marker counts
 * once, and an `execute_tool` child stays listed under an AI SDK parent
 * because it is the tool half of that call.
 */
const aiCallPredicate = `(
	(s.operation_name LIKE 'ai.%' AND s.operation_name NOT LIKE 'ai.%.do%')
	OR (
		EXISTS (
			SELECT 1 FROM span_attributes AS genop
			WHERE genop.trace_id = s.trace_id AND genop.span_id = s.span_id
			AND genop.key IN (${GEN_AI_MARKER_IN})
		)
		AND (
			EXISTS (
				SELECT 1 FROM span_attributes AS gentool
				WHERE gentool.trace_id = s.trace_id AND gentool.span_id = s.span_id
				AND gentool.key = '${AI_ATTR_MAP.genAiOperation}'
				AND gentool.value = 'execute_tool'
			)
			OR NOT EXISTS (
				SELECT 1 FROM span_attributes AS legacyop
				WHERE legacyop.trace_id = s.trace_id AND legacyop.span_id = s.span_id
				AND legacyop.key = '${AI_ATTR_MAP.operationId}'
			)
		)
	)
)`

interface AiFilterFragment {
	readonly clauses: readonly string[]
	readonly params: ReadonlyArray<string | number>
}

const aiOperationFilter = (operation: string): AiFilterFragment => ({
	clauses: [
		`(
			s.operation_name LIKE ?
			OR (
				s.operation_name NOT LIKE 'ai.%'
				AND EXISTS (
					SELECT 1 FROM span_attributes AS opfilter
					WHERE opfilter.trace_id = s.trace_id AND opfilter.span_id = s.span_id
					AND opfilter.key = ? AND opfilter.value = ?
				)
			)
		)`,
	],
	params: [`ai.${operation}%`, AI_ATTR_MAP.genAiOperation, operation],
})

const aiAttributeFilters = (
	input: AiCallSearch | AiCallStatsSearch,
	hasAttrFts: boolean,
): AiFilterFragment => {
	const clauses: string[] = []
	const params: Array<string | number> = []

	const namedFilters: Array<[readonly string[], string]> = []
	if (input.sessionId)
		namedFilters.push([AI_FIELD_KEYS.sessionId, input.sessionId])
	if (input.functionId)
		namedFilters.push([AI_FIELD_KEYS.functionId, input.functionId])
	if (input.provider)
		namedFilters.push([AI_FIELD_KEYS.provider, input.provider])
	if (input.model) namedFilters.push([AI_FIELD_KEYS.model, input.model])

	for (const [keys, value] of namedFilters) {
		clauses.push(
			`EXISTS (SELECT 1 FROM span_attributes WHERE span_attributes.trace_id = s.trace_id AND span_attributes.span_id = s.span_id AND key IN ${jsonValues} AND value = ?)`,
		)
		params.push(JSON.stringify(keys), value)
	}

	// Text search across prompt/response/tool attribute values via
	// FTS5. Prefers the external-content span_attr_fts index when
	// available, falls back to case-insensitive LIKE so old DBs
	// without FTS still work. FTS turns ~500ms full scans of 3 MB
	// prompt JSON into <50ms MATCH lookups.
	const text = "text" in input ? input.text : null
	if (text) {
		const ftsQuery = toFtsMatchQuery(text)
		if (hasAttrFts && ftsQuery) {
			clauses.push(`EXISTS (
				SELECT 1 FROM span_attr_fts fts
				JOIN span_attributes sa ON sa.rowid = fts.rowid
				WHERE sa.trace_id = s.trace_id
				AND sa.span_id = s.span_id
				AND fts.value MATCH ?
			)`)
			params.push(ftsQuery)
		} else {
			clauses.push(
				`EXISTS (SELECT 1 FROM span_attributes WHERE span_attributes.trace_id = s.trace_id AND span_attributes.span_id = s.span_id AND key IN ${jsonValues} AND value LIKE ? COLLATE NOCASE)`,
			)
			params.push(JSON.stringify(AI_TEXT_SEARCH_KEYS), `%${text}%`)
		}
	}

	return { clauses, params }
}

const buildAiWhereClauses = (
	input: AiCallSearch | AiCallStatsSearch,
	cutoff: number,
	options: { readonly hasAiIndex: boolean; readonly hasAttrFts: boolean },
) => {
	const params: Array<string | number> = []
	const source = aiSpanSourceFor(
		options.hasAiIndex,
		input.traceId != null,
		cutoff,
		params,
	)
	const clauses: string[] = [aiCallPredicate, "s.start_time_ms >= ?"]
	params.push(cutoff)

	if (input.service) {
		clauses.push("s.service_name = ?")
		params.push(input.service)
	}
	if (input.traceId) {
		clauses.push("s.trace_id = ?")
		params.push(input.traceId)
	}
	if (input.status) {
		clauses.push("s.status = ?")
		params.push(input.status)
	}
	if (input.minDurationMs != null) {
		clauses.push("s.duration_ms >= ?")
		params.push(input.minDurationMs)
	}
	if (input.operation) {
		const filter = aiOperationFilter(input.operation)
		clauses.push(...filter.clauses)
		params.push(...filter.params)
	}

	const attrs = aiAttributeFilters(input, options.hasAttrFts)
	clauses.push(...attrs.clauses)
	params.push(...attrs.params)

	return { source, clauses, params }
}

const SEARCH_INDEX_MARKER = `keys:${AI_FTS_KEYS.join("|")}`

const queryFirstRow = <Row extends object>(
	client: SqlClient,
	sql: string,
	params: ReadonlyArray<unknown> = [],
) =>
	client.unsafe<Row>(sql, params).pipe(
		Effect.map((rows) => rows[0] ?? null),
		Effect.catch(() => Effect.succeed(null)),
	)

const readSearchMarker = (client: SqlClient, key: string) =>
	queryFirstRow<{ value: string }>(
		client,
		`SELECT value FROM motel_maintenance WHERE key = ?`,
		[key],
	).pipe(Effect.map((row) => row?.value ?? null))

const writeSearchMarker = (client: SqlClient, key: string, value: string) =>
	client
		.unsafe(
			`INSERT INTO motel_maintenance(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
			[key, value],
		)
		.pipe(Effect.ignore)

interface SearchIndex {
	readonly table: string
	readonly content: string
	readonly markerKey: string
	readonly readinessKey: "spanOperation" | "logBody"
	readonly statements: ReadonlyArray<string>
}

const SEARCH_INDEXES: ReadonlyArray<SearchIndex> = [
	{
		table: "span_operation_fts",
		content: "spans",
		markerKey: "span_operation_fts_v1",
		readinessKey: "spanOperation",
		statements: [
			`CREATE VIRTUAL TABLE IF NOT EXISTS span_operation_fts USING fts5(
				operation_name,
				content='spans',
				content_rowid='rowid',
				tokenize='unicode61'
			)`,
			`CREATE TRIGGER IF NOT EXISTS span_operation_fts_ai AFTER INSERT ON spans BEGIN
				INSERT INTO span_operation_fts(rowid, operation_name) VALUES (new.rowid, new.operation_name);
			END`,
			`CREATE TRIGGER IF NOT EXISTS span_operation_fts_ad AFTER DELETE ON spans BEGIN
				INSERT INTO span_operation_fts(span_operation_fts, rowid, operation_name) VALUES ('delete', old.rowid, old.operation_name);
			END`,
			`CREATE TRIGGER IF NOT EXISTS span_operation_fts_au AFTER UPDATE OF operation_name ON spans
			WHEN old.operation_name IS NOT new.operation_name BEGIN
				INSERT INTO span_operation_fts(span_operation_fts, rowid, operation_name) VALUES ('delete', old.rowid, old.operation_name);
				INSERT INTO span_operation_fts(rowid, operation_name) VALUES (new.rowid, new.operation_name);
			END`,
		],
	},
	{
		table: "log_body_fts",
		content: "logs",
		markerKey: "log_body_fts_v1",
		readinessKey: "logBody",
		statements: [
			`CREATE VIRTUAL TABLE IF NOT EXISTS log_body_fts USING fts5(
				body,
				content='logs',
				content_rowid='id',
				tokenize='unicode61'
			)`,
			`CREATE TRIGGER IF NOT EXISTS log_body_fts_ai AFTER INSERT ON logs BEGIN
				INSERT INTO log_body_fts(rowid, body) VALUES (new.id, new.body);
			END`,
			`CREATE TRIGGER IF NOT EXISTS log_body_fts_ad AFTER DELETE ON logs BEGIN
				INSERT INTO log_body_fts(log_body_fts, rowid, body) VALUES ('delete', old.id, old.body);
			END`,
			`CREATE TRIGGER IF NOT EXISTS log_body_fts_au AFTER UPDATE OF body ON logs
			WHEN old.body IS NOT new.body BEGIN
				INSERT INTO log_body_fts(log_body_fts, rowid, body) VALUES ('delete', old.id, old.body);
				INSERT INTO log_body_fts(rowid, body) VALUES (new.id, new.body);
			END`,
		],
	},
]

type SearchIndexLayout = "missing" | "legacy" | "rowid"

const searchIndexLayout = (client: SqlClient, index: SearchIndex) =>
	queryFirstRow<{ sql: string | null }>(
		client,
		`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?`,
		[index.table],
	).pipe(
		Effect.map(
			(row): SearchIndexLayout =>
				row === null
					? "missing"
					: row.sql?.includes(`content='${index.content}'`)
						? "rowid"
						: "legacy",
		),
	)

const rebuildSearchIndex = (client: SqlClient, index: SearchIndex) =>
	Effect.gen(function* () {
		yield* client.unsafe(
			`INSERT INTO ${index.table}(${index.table}) VALUES ('rebuild')`,
		)
		yield* writeSearchMarker(client, index.markerKey, "complete")
	})

const migrateSearchIndex = (client: SqlClient, index: SearchIndex) =>
	Effect.gen(function* () {
		yield* Effect.logWarning(
			`motel: rebuilding ${index.table} from ${index.content} (one-time migration)`,
		)
		yield* client.withTransaction(
			Effect.gen(function* () {
				if ((yield* searchIndexLayout(client, index)) !== "legacy") return
				yield* client.unsafe(`DROP TABLE ${index.table}`)
				for (const statement of index.statements) {
					yield* client.unsafe(statement)
				}
				yield* rebuildSearchIndex(client, index)
			}),
		)
	}).pipe(
		Effect.catchCause((cause) =>
			Effect.logWarning(
				`motel: ${index.table} migration failed: ${Cause.pretty(cause)}`,
			),
		),
	)

interface SearchReadiness {
	spanOperation: boolean
	logBody: boolean
	aiText: boolean
}

const initializeSearchIndexes = (
	client: SqlClient,
	readiness: SearchReadiness,
	runRetention: boolean,
) =>
	Effect.gen(function* () {
		for (const index of SEARCH_INDEXES) {
			yield* Effect.gen(function* () {
				const layout = yield* searchIndexLayout(client, index)
				if (layout === "legacy") {
					if (!runRetention) return
					yield* migrateSearchIndex(client, index)
					if ((yield* searchIndexLayout(client, index)) === "rowid") {
						readiness[index.readinessKey] = true
					}
					return
				}
				for (const statement of index.statements) {
					yield* client.unsafe(statement)
				}
				if ((yield* readSearchMarker(client, index.markerKey)) === "complete") {
					readiness[index.readinessKey] = true
					return
				}
				const sourceCount =
					(yield* client.unsafe<{ count: number }>(
						`SELECT COUNT(*) AS count FROM ${index.content}`,
					))[0]?.count ?? 0
				if (sourceCount === 0) {
					yield* writeSearchMarker(client, index.markerKey, "complete")
					readiness[index.readinessKey] = true
					return
				}
				yield* writeSearchMarker(client, index.markerKey, "rebuilding")
				yield* Effect.forkScoped(
					rebuildSearchIndex(client, index).pipe(
						Effect.tap(() =>
							Effect.sync(() => {
								readiness[index.readinessKey] = true
							}),
						),
						Effect.catchCause((cause) =>
							Effect.logWarning(
								`motel: ${index.markerKey} repair failed: ${Cause.pretty(cause)}`,
							),
						),
					),
				)
			}).pipe(
				Effect.catchCause((cause) =>
					Effect.logWarning(
						`motel: ${index.table} setup skipped: ${Cause.pretty(cause)}`,
					),
				),
			)
		}
		yield* Effect.gen(function* () {
			const keyList = AI_FTS_KEYS.map((k) => `'${k.replace(/'/g, "''")}'`).join(
				", ",
			)
			yield* client.unsafe(`
				CREATE VIRTUAL TABLE IF NOT EXISTS span_attr_fts USING fts5(
					value,
					content='span_attributes',
					content_rowid='rowid',
					tokenize='unicode61 remove_diacritics 2'
				)
			`)
			yield* client.unsafe(`
				CREATE TRIGGER IF NOT EXISTS span_attr_fts_ai AFTER INSERT ON span_attributes
				WHEN new.key IN (${keyList})
				BEGIN
					INSERT INTO span_attr_fts(rowid, value) VALUES (new.rowid, new.value);
				END
			`)
			yield* client.unsafe(`
				CREATE TRIGGER IF NOT EXISTS span_attr_fts_ad AFTER DELETE ON span_attributes
				WHEN old.key IN (${keyList})
				BEGIN
					INSERT INTO span_attr_fts(span_attr_fts, rowid, value)
					VALUES ('delete', old.rowid, old.value);
				END
			`)
			yield* client.unsafe(`
				CREATE TRIGGER IF NOT EXISTS span_attr_fts_au AFTER UPDATE ON span_attributes
				WHEN old.key IN (${keyList}) OR new.key IN (${keyList})
				BEGIN
					INSERT INTO span_attr_fts(span_attr_fts, rowid, value)
					VALUES ('delete', old.rowid, old.value);
					INSERT INTO span_attr_fts(rowid, value)
					SELECT new.rowid, new.value
					WHERE new.key IN (${keyList});
				END
			`)
		})
	})

const makeObserveMaintenance =
	(publish: (event: WriterEvent) => void) =>
	<A, E, R>(operation: string, effect: Effect.Effect<A, E, R>) =>
		Effect.suspend(() => {
			const startedAt = Date.now()
			publish({
				_tag: "maintenance",
				value: { operation, startedAt, durationMs: null, outcome: "running" },
			})
			return effect.pipe(
				Effect.onExit((exit) =>
					Effect.sync(() =>
						publish({
							_tag: "maintenance",
							value: {
								operation,
								startedAt,
								durationMs: Date.now() - startedAt,
								outcome: exit._tag === "Success" ? "completed" : "failed",
							},
						}),
					),
				),
			)
		})

const makeTelemetryStoreEffect = (opts: TelemetryStoreOptions) =>
	Effect.gen(function* () {
		const fileSystem = yield* FileSystem.FileSystem
		const databasePath = opts.databasePath ?? config.otel.databasePath
		yield* fileSystem.makeDirectory(dirname(databasePath), {
			recursive: true,
		})
		const sqlClient = yield* SqliteClient.make({
			filename: databasePath,
			readonly: opts.readonly,
			disableWAL: true,
			busyTimeout: Duration.seconds(15),
		})
		if (opts.readonly) {
			// Readonly connections skip schema init entirely — the schema
			// already exists (a writer created it) and any `CREATE TABLE IF
			// NOT EXISTS` / `PRAGMA journal_mode = WAL` statement would
			// attempt a write and fight the daemon for the write lock.
			// `query_only = 1` logically blocks any DML the app might
			// accidentally send; still bump cache + mmap since those are
			// safe and keep queries fast.
			yield* sqlClient.unsafe("PRAGMA query_only = 1")
			yield* sqlClient.unsafe("PRAGMA busy_timeout = 15000")
			yield* sqlClient.unsafe("PRAGMA cache_size = -65536")
			yield* sqlClient.unsafe("PRAGMA mmap_size = 268435456")
		} else {
			yield* sqlClient.unsafe("PRAGMA cache_size = -65536")
			yield* sqlClient.unsafe("PRAGMA mmap_size = 268435456")
			// auto_vacuum is a header-level setting: it only takes effect on
			// an empty DB, or on the next VACUUM after a change. Setting it
			// here, BEFORE the first CREATE TABLE, is the only path that
			// makes incremental_vacuum work without a full VACUUM. For
			// existing DBs that predate this setting keep their current mode;
			// Motel never performs a surprise full-file VACUUM at startup.
			yield* sqlClient
				.unsafe("PRAGMA auto_vacuum = INCREMENTAL")
				.pipe(Effect.ignore)
			const ddl = [
				"PRAGMA journal_mode = WAL",
				"PRAGMA synchronous = NORMAL",
				"PRAGMA temp_store = MEMORY",
				"PRAGMA wal_autocheckpoint = 4000",
				"PRAGMA journal_size_limit = 134217728",
				`CREATE TABLE IF NOT EXISTS spans (
					trace_id TEXT NOT NULL,
					span_id TEXT NOT NULL,
					parent_span_id TEXT,
					service_name TEXT NOT NULL,
					scope_name TEXT,
					operation_name TEXT NOT NULL,
					kind TEXT,
					start_time_ms INTEGER NOT NULL,
					end_time_ms INTEGER NOT NULL,
					duration_ms REAL NOT NULL,
					status TEXT NOT NULL,
					attributes_json TEXT NOT NULL,
					resource_json TEXT NOT NULL,
					events_json TEXT NOT NULL,
					PRIMARY KEY (trace_id, span_id)
				)`,
				"CREATE INDEX IF NOT EXISTS idx_spans_service_time ON spans(service_name, start_time_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_spans_trace_time ON spans(trace_id, start_time_ms ASC)",
				"CREATE INDEX IF NOT EXISTS idx_spans_span_id ON spans(span_id)",
				"CREATE INDEX IF NOT EXISTS idx_spans_status_time ON spans(status, start_time_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_spans_roots ON spans(trace_id, start_time_ms) WHERE parent_span_id IS NULL",
				`CREATE TABLE IF NOT EXISTS logs (
					id INTEGER PRIMARY KEY AUTOINCREMENT,
					trace_id TEXT,
					span_id TEXT,
					service_name TEXT NOT NULL,
					scope_name TEXT,
					severity_text TEXT NOT NULL,
					timestamp_ms INTEGER NOT NULL,
					body TEXT NOT NULL,
					attributes_json TEXT NOT NULL,
					resource_json TEXT NOT NULL
				)`,
				"CREATE INDEX IF NOT EXISTS idx_logs_service_time ON logs(service_name, timestamp_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_logs_trace_time ON logs(trace_id, timestamp_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_logs_span_time ON logs(span_id, timestamp_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_logs_severity_time ON logs(severity_text, timestamp_ms DESC)",
				"CREATE INDEX IF NOT EXISTS idx_logs_severity_nocase_time ON logs(severity_text COLLATE NOCASE, timestamp_ms DESC)",
				`CREATE TABLE IF NOT EXISTS trace_summaries (
					trace_id TEXT PRIMARY KEY,
					service_name TEXT NOT NULL,
					root_operation_name TEXT NOT NULL,
					started_at_ms INTEGER NOT NULL,
					ended_at_ms INTEGER NOT NULL,
					active_span_count INTEGER NOT NULL DEFAULT 0,
					duration_ms REAL NOT NULL,
					span_count INTEGER NOT NULL,
					error_count INTEGER NOT NULL
				)`,
				"CREATE INDEX IF NOT EXISTS idx_trace_summaries_started_at ON trace_summaries(started_at_ms DESC, trace_id DESC)",
				"CREATE INDEX IF NOT EXISTS idx_trace_summaries_service_started_at ON trace_summaries(service_name, started_at_ms DESC, trace_id DESC)",
				"CREATE INDEX IF NOT EXISTS idx_trace_summaries_duration ON trace_summaries(duration_ms DESC)",
				// The age pass selects completed traces by `ended_at_ms`. The
				// partial index keeps that scan off the full summary table.
				"CREATE INDEX IF NOT EXISTS idx_trace_summaries_completed_ended_at ON trace_summaries(ended_at_ms) WHERE active_span_count = 0",
				`CREATE TABLE IF NOT EXISTS span_attributes (
					trace_id TEXT NOT NULL,
					span_id TEXT NOT NULL,
					key TEXT NOT NULL,
					value TEXT NOT NULL,
					PRIMARY KEY (trace_id, span_id, key)
				)`,
				"CREATE INDEX IF NOT EXISTS idx_span_attributes_key_value ON span_attributes(key, value, trace_id, span_id)",
				// The primary key (trace_id, span_id, key) already serves every
				// (trace_id, span_id) lookup, so this index only duplicated storage
				// and doubled the write per attribute row. Drop it from databases
				// that still carry it.
				"DROP INDEX IF EXISTS idx_span_attributes_trace_span",
				// AI-call search filters on operation_name with no index, so it read
				// every span in the lookback window. The partial index covers the
				// predicate the query already writes.
				"CREATE INDEX IF NOT EXISTS idx_spans_ai_time ON spans(start_time_ms DESC) WHERE operation_name LIKE 'ai.%'",
				`CREATE TABLE IF NOT EXISTS log_attributes (
					log_id INTEGER NOT NULL,
					key TEXT NOT NULL,
					value TEXT NOT NULL,
					PRIMARY KEY (log_id, key)
				)`,
				"CREATE INDEX IF NOT EXISTS idx_log_attributes_key_value ON log_attributes(key, value, log_id)",
				// The primary key (log_id, key) covers log_id-only deletes and
				// fetches. The separate index was pure write amplification on log
				// ingest; drop it from databases that still carry it.
				"DROP INDEX IF EXISTS idx_log_attributes_log_id",
				`CREATE TABLE IF NOT EXISTS motel_maintenance (
					key TEXT PRIMARY KEY,
					value TEXT NOT NULL
				)`,
			]
			yield* Effect.forEach(ddl, (statement) => sqlClient.unsafe(statement), {
				discard: true,
			})
		}

		// Search indexes are self-describing through `motel_maintenance`
		// version markers. A query emits MATCH only when the matching marker
		// is current and otherwise falls back to LIKE, so a stale or
		// half-built index never silently returns empty results.
		const readiness: SearchReadiness = {
			spanOperation: false,
			logBody: false,
			aiText: false,
		}
		const aiTextMarker = SEARCH_INDEX_MARKER
		const readMarker = (key: string) => readSearchMarker(sqlClient, key)
		// A reader can open a store whose writer predates the AI span index; it
		// keeps the unindexed source. `INDEXED BY` errors when the index is absent.
		const hasAiIndex = opts.readonly
			? yield* sqlClient
					.unsafe<{ name: string }>(
						`SELECT name FROM sqlite_master WHERE type='index' AND name='idx_spans_ai_time'`,
					)
					.pipe(
						Effect.map((rows) => rows.length > 0),
						Effect.catch(() => Effect.succeed(false)),
					)
			: true
		const refreshSearchReadiness = Effect.gen(function* () {
			for (const index of SEARCH_INDEXES) {
				if (readiness[index.readinessKey]) continue
				if ((yield* searchIndexLayout(sqlClient, index)) !== "rowid") {
					continue
				}
				if ((yield* readMarker(index.markerKey)) === "complete") {
					readiness[index.readinessKey] = true
				}
			}
		}).pipe(Effect.ignore)

		if (opts.readonly) {
			yield* refreshSearchReadiness
			const tableExists = (name: string) =>
				queryFirstRow<{ name: string }>(
					sqlClient,
					`SELECT name FROM sqlite_master WHERE type='table' AND name = ?`,
					[name],
				).pipe(Effect.map((row) => row !== null))
			readiness.aiText =
				(yield* tableExists("span_attr_fts")) &&
				(yield* readMarker("span_attr_fts_v1")) === aiTextMarker
		}

		if (!opts.readonly) {
			yield* initializeSearchIndexes(sqlClient, readiness, opts.runRetention)

			yield* sqlClient
				.unsafe(
					`ALTER TABLE trace_summaries ADD COLUMN active_span_count INTEGER NOT NULL DEFAULT 0`,
				)
				.pipe(Effect.ignore)

			// Prime the query planner. `PRAGMA optimize` is SQLite's modern,
			// lightweight stats refresh: it only re-ANALYZEs indexes whose row
			// counts have drifted significantly since the last run, capped at
			// `analysis_limit` iterations per index so it finishes in a
			// bounded time even on large databases. Without this, queries like
			// the attribute picker facet run with guessed row estimates and
			// pay 3-4s on cold open instead of 400ms.
			yield* sqlClient
				.unsafe("PRAGMA analysis_limit = 1000")
				.pipe(Effect.ignore)
			yield* sqlClient.unsafe("PRAGMA optimize").pipe(Effect.ignore)
			// Longer busy timeout: the ingest worker holds the write lock for up
			// to a few seconds during big OTLP batches, and the daemon's retention
			// passes can do the same. Apply this AFTER startup maintenance so
			// lock-conflicted bootstrap steps fail fast instead of stalling health
			// for the full 15s timeout.
			yield* sqlClient.unsafe("PRAGMA busy_timeout = 15000").pipe(Effect.ignore)
		} // end: if (!opts.readonly) writer init

		if (!opts.readonly) {
			yield* Effect.addFinalizer(() =>
				sqlClient.unsafe("PRAGMA optimize").pipe(Effect.ignore),
			)
		}

		const queryRows = <Row extends object>(
			sqlText: string,
			params: ReadonlyArray<unknown> = [],
		) => sqlClient.unsafe<Row>(sqlText, params)

		const execute = (sqlText: string, params: ReadonlyArray<unknown> = []) =>
			sqlClient.unsafe<Record<string, unknown>>(sqlText, params)

		const checkWritable = Effect.uninterruptible(
			execute("BEGIN IMMEDIATE").pipe(Effect.andThen(execute("ROLLBACK"))),
		)

		const scalarNumber = (sqlText: string, key: string) =>
			Effect.map(
				sqlClient.unsafe<Record<string, number>>(sqlText),
				(rows) => rows[0]?.[key] ?? 0,
			)

		const changes = () => scalarNumber("SELECT changes() AS changes", "changes")

		const lastInsertRowid = () =>
			scalarNumber("SELECT last_insert_rowid() AS id", "id")

		const insertSpanSql = `
			INSERT INTO spans (
				trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind,
				start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(trace_id, span_id) DO UPDATE SET
				parent_span_id = excluded.parent_span_id,
				service_name = excluded.service_name,
				scope_name = excluded.scope_name,
				operation_name = excluded.operation_name,
				kind = excluded.kind,
				start_time_ms = excluded.start_time_ms,
				end_time_ms = excluded.end_time_ms,
				duration_ms = excluded.duration_ms,
				status = excluded.status,
				attributes_json = excluded.attributes_json,
				resource_json = excluded.resource_json,
				events_json = excluded.events_json
		`

		const insertLogSql = `
			INSERT INTO logs (
				trace_id, span_id, service_name, scope_name, severity_text, timestamp_ms, body, attributes_json, resource_json
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		`

		const upsertTraceSummarySql = `
			INSERT OR REPLACE INTO trace_summaries (
				trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count
			)
			SELECT trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count
			FROM (
				${TRACE_SUMMARY_SELECT_SQL}
				WHERE trace_id = ?
				GROUP BY trace_id
			)
		`

		const reconcileTraceSummaries = Effect.gen(function* () {
			const marker = (yield* queryRows<{ value: string }>(
				`SELECT value FROM motel_maintenance WHERE key = 'trace_summary_cursor'`,
			))[0]
			const cursor = Number(marker?.value ?? 0)
			const rows = yield* queryRows<{ rowid: number; trace_id: string }>(
				`SELECT rowid, trace_id FROM spans WHERE rowid > ? ORDER BY rowid ASC LIMIT ?`,
				[cursor, config.otel.retentionTraceBatch],
			)
			if (rows.length === 0) {
				yield* execute(
					`INSERT OR REPLACE INTO motel_maintenance(key, value) VALUES ('trace_summary_cursor', '0')`,
				)
				return
			}
			yield* sqlClient.withTransaction(
				Effect.gen(function* () {
					for (const traceId of new Set(rows.map((row) => row.trace_id))) {
						yield* execute(upsertTraceSummarySql, [traceId])
					}
					yield* execute(
						`INSERT OR REPLACE INTO motel_maintenance(key, value) VALUES ('trace_summary_cursor', ?)`,
						[String(rows.at(-1)!.rowid)],
					)
				}),
			)
		})

		const deleteSpanAttributesFor = (traceId: string, spanId: string) =>
			execute(
				`DELETE FROM span_attributes WHERE trace_id = ? AND span_id = ?`,
				[traceId, spanId],
			)

		/**
		 * One statement stores a whole export's attribute rows. The list travels
		 * as a single JSON parameter, so the statement never grows with the
		 * number of rows or attributes.
		 */
		const insertSpanAttributeRows = (
			rows: ReadonlyArray<readonly [string, string, string, string]>,
		) =>
			execute(
				`INSERT INTO span_attributes (trace_id, span_id, key, value)
				SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]')
				FROM json_each(?)`,
				[JSON.stringify(rows)],
			)

		const insertLogAttributesMany = (
			logId: number,
			attributes: Readonly<Record<string, string>>,
		) =>
			Effect.gen(function* () {
				const entries = Object.entries(attributes)
				if (entries.length === 0) return
				yield* execute(
					`INSERT INTO log_attributes (log_id, key, value)
					SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]')
					FROM json_each(?)`,
					[logId, JSON.stringify(entries)],
				)
			})

		const maxDbSizeBytes =
			opts.maxDbSizeBytes ??
			ByteSize.toNumberUnsafe(ByteSize.mebibytes(config.otel.maxDbSizeMb))
		const maxSpans = opts.maxSpans ?? config.otel.maxSpans
		const retentionPassBudgetMs =
			opts.retentionPassBudgetMs ?? config.otel.retentionPassBudgetMs

		// Ingest and a maintenance pass both write through one SQLite
		// connection. A pass opens a transaction, so the two must never
		// interleave on that connection.
		const dbGate = yield* Semaphore.make(1)

		// Freelist-ratio thresholds for the adaptive reclaim loop. Below the
		// LOW threshold there's nothing worth doing; above HIGH we are in the
		// 17GB-DB-with-10GB-freelist failure mode and need to reclaim aggressively
		// even if it costs writer-lock time.
		const FREELIST_LOW_RATIO = 0.05
		const FREELIST_MID_RATIO = 0.2
		const FREELIST_HIGH_RATIO = 0.5
		const VACUUM_PAGES_NORMAL = 2000 // ~8MB/pass
		const VACUUM_PAGES_BUSY = 20000 // ~80MB/pass — used when freelist > 20%
		const VACUUM_PAGES_PANIC = 50000 // ~200MB/pass — only when ratio > 50%

		const ftsTableNames = [
			"span_attr_fts",
			"log_body_fts",
			"span_operation_fts",
		] as const

		const incrementalFtsMerge = (pages: number) =>
			Effect.gen(function* () {
				// FTS5 segment merges drop tombstone rows that DELETE leaves behind.
				// Without periodic merges, deleted FTS rows stay on disk indefinitely
				// — a major source of freelist pages on a heavy-deletion workload.
				// `merge=N` is a bounded, online operation: it merges at most N
				// pages of work and returns. Per FTS5 docs, missing tables silently
				// throw; we swallow because not every DB has every FTS table.
				for (const name of ftsTableNames) {
					yield* execute(`INSERT INTO ${name}(${name}) VALUES (?)`, [
						`merge=${pages}`,
					]).pipe(Effect.ignore)
				}
			})

		const observeMaintenance = makeObserveMaintenance(yield* WriterDiagnostics)

		const reclaimSpace = Effect.fn("motel/TelemetryStore.reclaimSpace")(
			function* () {
				const pageCount =
					(yield* queryRows<{ page_count: number }>(`PRAGMA page_count`))[0]
						?.page_count ?? 0
				const freePages =
					(yield* queryRows<{ freelist_count: number }>(
						`PRAGMA freelist_count`,
					))[0]?.freelist_count ?? 0
				if (pageCount === 0) return
				const ratio = freePages / pageCount
				if (ratio < FREELIST_LOW_RATIO) return

				// Adaptive vacuum sizing — fixed 2000 pages/min could not keep
				// up with sustained deletions, leaking 10GB of freelist over
				// time. Scale the per-pass work to the size of the backlog so
				// we stay roughly proportional to the deficit.
				const pages =
					ratio >= FREELIST_HIGH_RATIO
						? VACUUM_PAGES_PANIC
						: ratio >= FREELIST_MID_RATIO
							? VACUUM_PAGES_BUSY
							: VACUUM_PAGES_NORMAL

				yield* execute(`PRAGMA incremental_vacuum(${pages})`).pipe(
					Effect.ignore,
				)

				// In WAL mode incremental_vacuum only moves pages — the file
				// shrinks on the next checkpoint. PASSIVE silently skips when
				// readers are active (the failure mode the agent's research
				// flagged: checkpoint starvation). Use RESTART normally and
				// TRUNCATE in panic mode to physically shrink the WAL when it
				// has grown.
				const mode = ratio >= FREELIST_HIGH_RATIO ? "TRUNCATE" : "RESTART"
				yield* execute(`PRAGMA wal_checkpoint(${mode})`).pipe(Effect.ignore)
			},
		)

		// Once live bytes cross the cap, eviction keeps going until they reach
		// the low-water mark. A pass used to stop at the cap, so the next
		// export crossed it again and every export paid for another pass.
		// Eviction starts at 95% so a minute of ingest between passes has
		// headroom before the file crosses the cap.
		const lowWaterBytes = Math.floor(
			maxDbSizeBytes *
				(Math.min(
					100,
					Math.max(
						1,
						opts.evictionLowWaterPercent ?? config.otel.evictionLowWaterPercent,
					),
				) /
					100),
		)
		const evictStartBytes = Math.floor(maxDbSizeBytes * 0.95)

		// The drain spans several passes. A restarted or reloaded collector
		// must remember it, so the flag lives in `motel_maintenance` instead
		// of process memory.
		const isDraining = Effect.gen(function* () {
			const row = (yield* queryRows<{ value: string }>(
				`SELECT value FROM motel_maintenance WHERE key = 'size_drain'`,
			))[0]
			return row?.value === "1"
		})
		const setDraining = (value: boolean) =>
			execute(
				`INSERT INTO motel_maintenance(key, value) VALUES ('size_drain', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
				[value ? "1" : "0"],
			)

		const liveBytes = Effect.gen(function* () {
			const pageCount =
				(yield* queryRows<{ page_count: number }>(`PRAGMA page_count`))[0]
					?.page_count ?? 0
			const freePages =
				(yield* queryRows<{ freelist_count: number }>(
					`PRAGMA freelist_count`,
				))[0]?.freelist_count ?? 0
			const pageSize =
				(yield* queryRows<{ page_size: number }>(`PRAGMA page_size`))[0]
					?.page_size ?? 0
			return (pageCount - freePages) * pageSize
		})

		const storedSpanCount = Effect.gen(function* () {
			const row = (yield* queryRows<{ value: number }>(
				`SELECT COALESCE(SUM(span_count), 0) AS value FROM trace_summaries`,
			))[0]
			return row?.value ?? 0
		})

		/** Deletes every row reachable from the trace ids, in 500-id batches. */
		const evictTraces = (traceIds: readonly string[]) =>
			Effect.gen(function* () {
				if (traceIds.length === 0) return 0
				const BATCH_SIZE = 500
				for (let offset = 0; offset < traceIds.length; offset += BATCH_SIZE) {
					const batch = JSON.stringify(
						traceIds.slice(offset, offset + BATCH_SIZE),
					)
					yield* execute(
						`DELETE FROM span_attributes WHERE trace_id IN ${jsonValues}`,
						[batch],
					)
					yield* execute(`DELETE FROM spans WHERE trace_id IN ${jsonValues}`, [
						batch,
					])
					yield* execute(`DELETE FROM logs WHERE trace_id IN ${jsonValues}`, [
						batch,
					])
					yield* execute(
						`DELETE FROM trace_summaries WHERE trace_id IN ${jsonValues}`,
						[batch],
					)
				}
				return traceIds.length
			})

		/**
		 * Deletes the oldest logs that are not newer than `beforeMs`. The
		 * size pass passes the newest evicted trace's start time, so a fresh
		 * log survives while older spans remain.
		 */
		const evictOldestLogs = (limit: number, beforeMs: number) =>
			Effect.gen(function* () {
				yield* execute(
					`DELETE FROM logs WHERE id IN (SELECT id FROM logs WHERE timestamp_ms <= ? ORDER BY timestamp_ms ASC LIMIT ?)`,
					[beforeMs, limit],
				)
				return yield* changes()
			})

		const cleanupPass = Effect.fn("motel/TelemetryStore.cleanupExpired")(
			function* () {
				const now = yield* Clock.currentTimeMillis

				// One pass commits or rolls back as a unit. A failure cannot
				// leave spans without their index rows, and the persisted drain
				// flag rolls back with it.
				yield* execute("BEGIN IMMEDIATE")
				const pass = yield* Effect.exit(
					Effect.gen(function* () {
						const cutoff = now - config.otel.retentionHours * 60 * 60 * 1000
						let progress = 0
						let progressBefore = 0

						// A pass repeats its bounded batches until a batch finds
						// no work left or the pass budget runs out; the next pass
						// continues from there. The persisted drain flag carries
						// an unfinished drain across passes.
						do {
							progressBefore = progress

							// Time-based: completed traces whose last span ended before
							// cutoff. Running traces are protected — only
							// `active_span_count = 0` summaries are in scope.
							const timeExpired = yield* queryRows<{ trace_id: string }>(
								`SELECT trace_id FROM trace_summaries WHERE active_span_count = 0 AND ended_at_ms > 0 AND ended_at_ms < ? ORDER BY ended_at_ms ASC LIMIT ?`,
								[cutoff, config.otel.retentionTraceBatch],
							)
							progress += yield* evictTraces(
								timeExpired.map((row) => row.trace_id),
							)

							// Logs have their own retention boundary. A correlated log may
							// refer to a trace that was sampled elsewhere or never reached
							// Motel, so tying log eviction to trace_summaries lets those rows
							// grow forever.
							yield* execute(
								`DELETE FROM logs WHERE id IN (SELECT id FROM logs WHERE timestamp_ms < ? ORDER BY timestamp_ms ASC LIMIT ?)`,
								[cutoff, config.otel.retentionLogBatch],
							)
							progress += yield* changes()

							// Size-based: once live bytes cross 95% of the cap, the
							// pass drains bounded batches toward the low-water mark
							// instead of stopping at the cap. The persisted flag
							// carries the drain across passes until a pass-start
							// measurement lands at or below the target.
							const live = yield* liveBytes
							const storedDraining = yield* isDraining
							const nextDraining =
								live > lowWaterBytes &&
								(storedDraining || live > evictStartBytes)
							yield* setDraining(nextDraining)
							if (nextDraining) {
								const completed = yield* queryRows<TraceAge>(
									`SELECT trace_id, span_count, started_at_ms FROM trace_summaries WHERE active_span_count = 0 ORDER BY started_at_ms ASC LIMIT ?`,
									[config.otel.retentionTraceBatch],
								)
								// Never wedge on a store whose traces are all still
								// running: when no completed trace can be evicted, fall
								// back to the oldest summaries.
								const oldest =
									completed.length > 0
										? completed
										: yield* queryRows<TraceAge>(
												`SELECT trace_id, span_count, started_at_ms FROM trace_summaries ORDER BY started_at_ms ASC LIMIT ?`,
												[config.otel.retentionTraceBatch],
											)
								const plan = planSizeBatch(
									oldest,
									config.otel.retentionSpanBatch,
								)
								progress += yield* evictTraces(plan.traceIds)
								progress += yield* evictOldestLogs(
									config.otel.retentionLogBatch,
									plan.logCutoffMs,
								)
								yield* Effect.logInfo(
									`motel: retention draining: ${live} bytes live, ${lowWaterBytes} bytes target`,
								)
							}

							const spans = yield* storedSpanCount
							if (spans > maxSpans) {
								const oldest = yield* queryRows<TraceAge>(
									`SELECT trace_id, span_count, started_at_ms FROM trace_summaries WHERE active_span_count = 0 ORDER BY started_at_ms ASC LIMIT ?`,
									[config.otel.retentionTraceBatch],
								)
								progress += yield* evictTraces(
									takeTracesBySpanBudget(oldest, spans - maxSpans),
								)
							}
						} while (
							progress > progressBefore &&
							(yield* Clock.currentTimeMillis) - now < retentionPassBudgetMs
						)

						// Log-side orphans in log_attributes are keyed by log.id,
						// so prune what no longer has a parent log row. The body
						// index follows the logs delete trigger.
						yield* execute(
							`DELETE FROM log_attributes WHERE rowid IN (SELECT log_attributes.rowid FROM log_attributes WHERE NOT EXISTS (SELECT 1 FROM logs WHERE logs.id = log_attributes.log_id) LIMIT ?)`,
							[config.otel.retentionLogBatch],
						)
						const deletedOrphans = (yield* changes()) > 0

						return progress > 0 || deletedOrphans
					}),
				)

				if (Exit.isFailure(pass)) {
					yield* execute("ROLLBACK").pipe(Effect.ignore)
					return yield* Effect.failCause(pass.cause)
				}
				yield* execute("COMMIT")
				if (!pass.value) return false

				// Checkpoint after a big delete pass so the freed pages land
				// in the main DB file and become eligible for incremental
				// vacuum. PASSIVE never waits on a reader: a held read snapshot
				// would turn RESTART into a writer stall, and the maintenance
				// loop retries the remaining work on its next tick.
				yield* execute(`PRAGMA wal_checkpoint(PASSIVE)`).pipe(Effect.ignore)

				// Incremental FTS5 merge — DELETE on an FTS5-indexed row
				// leaves a tombstone in the segment tree that only `merge`
				// reclaims. Skipping this is the second compounding cause
				// (after fixed-size vacuum) of the slow freelist accretion
				// that took the DB to 17GB. 100 pages of merge work per
				// retention tick is bounded and runs in milliseconds.
				yield* incrementalFtsMerge(100)

				// Actual page reclamation lives in `reclaimSpace`, which
				// runs on its own faster cadence so the file shrinks even
				// when no traces are evicted in a given retention tick (e.g.
				// after a large historical eviction has already happened).
			},
		)

		const cleanupExpired = () => dbGate.withPermits(1)(cleanupPass())

		const makeRoomUnsafe = Effect.fn("motel/TelemetryStore.makeRoom")(
			function* () {
				let usedBytes = yield* liveBytes
				if (usedBytes <= maxDbSizeBytes) {
					return { usedBytes, maxBytes: maxDbSizeBytes, hasRoom: true }
				}
				yield* cleanupPass()
				usedBytes = yield* liveBytes
				return {
					usedBytes,
					maxBytes: maxDbSizeBytes,
					hasRoom: usedBytes <= maxDbSizeBytes,
				}
			},
		)

		const makeRoom = () => dbGate.withPermits(1)(makeRoomUnsafe())

		const holdSizeBoundUnsafe = Effect.fn("motel/TelemetryStore.holdSizeBound")(
			function* () {
				if ((yield* liveBytes) > maxDbSizeBytes) {
					yield* cleanupPass()
				}
			},
		)

		const holdSizeBound = () => dbGate.withPermits(1)(holdSizeBoundUnsafe())

		const holdSizeBoundAfterExport = holdSizeBound().pipe(
			Effect.catchCause((cause) =>
				Effect.logWarning(
					`motel: post-export size bound failed: ${Cause.pretty(cause)}`,
				),
			),
		)

		// Retention only runs in the ingest worker so maintenance never blocks
		// the HTTP event loop and no second writer duplicates cleanup work.
		if (opts.runRetention) {
			// Cleanup runs on the telemetry worker, never the HTTP event loop.
			// A pass that deleted something, or a drain still in progress,
			// shortens the wait so the store converges without loading the
			// fixed interval. Idle passes keep the configured cadence.
			const maintenanceLoop = Effect.gen(function* () {
				while (true) {
					const didWork = yield* observeMaintenance(
						"retention",
						Effect.andThen(reconcileTraceSummaries, cleanupExpired()),
					).pipe(
						Effect.catchCause((cause) =>
							Effect.andThen(
								Effect.logWarning(
									`motel: maintenance pass failed: ${Cause.pretty(cause)}`,
								),
								Effect.succeed(false),
							),
						),
					)
					const pending = didWork || (yield* isDraining)
					yield* Effect.sleep(
						pending
							? "200 millis"
							: `${config.otel.retentionIntervalSeconds} seconds`,
					)
				}
			})
			yield* Effect.forkScoped(maintenanceLoop)

			// Page reclamation runs on a separate, faster cadence (10s) and
			// is independent of the eviction loop. The reason: a single sweep
			// at 60s intervals can move only ~8MB of pages before the next
			// burst of inserts grows the freelist again. Decoupling lets us
			// catch up adaptively (see VACUUM_PAGES_BUSY/PANIC) without
			// changing the cost of the heavier delete sweep.
			yield* Effect.forkScoped(
				Effect.repeat(
					observeMaintenance("reclaim", reclaimSpace()).pipe(
						Effect.catchCause((cause) =>
							Effect.logWarning(
								`motel: reclaim pass failed: ${Cause.pretty(cause)}`,
							),
						),
					),
					Schedule.fixed("10 seconds"),
				),
			)

			// Periodically refresh query planner stats. `PRAGMA optimize` is a
			// no-op when nothing has changed, so this is essentially free on idle
			// servers and keeps facet/search planner estimates accurate as data
			// grows. 15 minutes is slower than ingestion rates we care about but
			// frequent enough that the attribute picker stays snappy.
			const refreshPlannerStats = execute(`PRAGMA optimize`).pipe(Effect.ignore)
			yield* Effect.forkScoped(
				Effect.repeat(
					observeMaintenance("planner", refreshPlannerStats),
					Schedule.fixed("15 minutes"),
				),
			)
		}

		// Incrementally rebuild historical AI attributes in bounded batches.
		// The marker records the key set the index was built from, so a key
		// change invalidates old rows instead of silently missing text.
		// Queries fall back to LIKE until the marker is current.
		if (!opts.readonly) {
			const backfillAttrFtsBatch = Effect.gen(function* () {
				const keyList = AI_FTS_KEYS.map(
					(k) => `'${k.replace(/'/g, "''")}'`,
				).join(", ")
				const markerValue = yield* readMarker("span_attr_fts_v1")
				if (markerValue === aiTextMarker) {
					readiness.aiText = true
					return false
				}
				const cursorMarker =
					markerValue != null && /^\d+:\d+$/.test(markerValue)
						? markerValue
						: null
				let cursor = 0
				let maxRowId = 0
				if (cursorMarker) {
					;[cursor, maxRowId] = cursorMarker.split(":").map(Number)
				} else {
					maxRowId =
						(yield* queryRows<{ value: number }>(
							`SELECT COALESCE(MAX(rowid), 0) AS value FROM span_attributes`,
						))[0]?.value ?? 0
					yield* execute(
						`INSERT INTO span_attr_fts(span_attr_fts) VALUES ('delete-all')`,
					)
					yield* execute(
						`INSERT OR REPLACE INTO motel_maintenance(key, value) VALUES ('span_attr_fts_v1', ?)`,
						[`0:${maxRowId}`],
					)
				}
				const rows = yield* queryRows<{ rowid: number; value: string }>(
					`SELECT rowid, value FROM span_attributes WHERE key IN (${keyList}) AND rowid > ? AND rowid <= ? ORDER BY rowid ASC LIMIT 500`,
					[cursor, maxRowId],
				)
				if (rows.length === 0) {
					yield* execute(
						`UPDATE motel_maintenance SET value = ? WHERE key = 'span_attr_fts_v1'`,
						[aiTextMarker],
					)
					readiness.aiText = true
					return false
				}
				yield* sqlClient.withTransaction(
					Effect.gen(function* () {
						for (const row of rows) {
							yield* execute(
								`INSERT INTO span_attr_fts(rowid, value) VALUES (?, ?)`,
								[row.rowid, row.value],
							)
						}
						yield* execute(
							`UPDATE motel_maintenance SET value = ? WHERE key = 'span_attr_fts_v1'`,
							[`${rows.at(-1)!.rowid}:${maxRowId}`],
						)
					}),
				)
				return true
			}).pipe(Effect.catch(() => Effect.succeed(true)))
			const backfillAttrFts: Effect.Effect<void> = Effect.suspend(() =>
				Effect.flatMap(backfillAttrFtsBatch, (pending) =>
					pending
						? Effect.andThen(Effect.sleep("100 millis"), backfillAttrFts)
						: Effect.void,
				),
			)
			yield* Effect.forkScoped(backfillAttrFts)
		}

		/** The rows an export accumulates while its spans are written in one transaction. */
		interface SpanWriteBuffer {
			attributeRows: Array<readonly [string, string, string, string]>
			touchedTraceIds: Set<string>
		}

		/**
		 * Store one span and stage its attribute and search rows. An exporter can
		 * resend an export it stored but did not acknowledge, so an identical row
		 * is counted and left alone instead of rewritten.
		 */
		const storeExportSpan = (input: {
			readonly traceId: string
			readonly spanId: string
			readonly parentSpanId: string | null
			readonly serviceName: string
			readonly scopeName: string | null
			readonly operationName: string
			readonly kind: string | null
			readonly status: string
			readonly startTimeMs: number
			readonly endTimeMs: number
			readonly attributes: Readonly<Record<string, string>>
			readonly resourceAttributes: Readonly<Record<string, string>>
			readonly events: ReadonlyArray<{
				readonly name: string
				readonly timestamp: number
				readonly attributes: Readonly<Record<string, string>>
			}>
			readonly buffer: SpanWriteBuffer
		}) =>
			Effect.gen(function* () {
				const {
					traceId,
					spanId,
					parentSpanId,
					serviceName,
					scopeName,
					operationName,
					kind,
					status,
					startTimeMs,
					endTimeMs,
					attributes,
					resourceAttributes,
					events,
					buffer,
				} = input
				const mergedAttributes = { ...resourceAttributes, ...attributes }
				const row = [
					parentSpanId,
					serviceName,
					scopeName,
					operationName,
					kind,
					startTimeMs,
					endTimeMs,
					status,
					JSON.stringify(attributes),
					JSON.stringify(resourceAttributes),
					JSON.stringify(events),
				] as const
				const stored = (yield* queryRows<Record<string, unknown>>(
					`SELECT ${storedSpanColumns.join(", ")} FROM spans WHERE trace_id = ? AND span_id = ?`,
					[traceId, spanId],
				))[0]
				if (stored !== undefined && sameStoredSpan(stored, row)) {
					buffer.touchedTraceIds.add(traceId)
					return
				}
				const replaced = stored !== undefined
				yield* execute(insertSpanSql, [
					traceId,
					spanId,
					parentSpanId,
					serviceName,
					scopeName,
					operationName,
					kind,
					startTimeMs,
					endTimeMs,
					Math.max(0, endTimeMs - startTimeMs),
					status,
					row[8],
					row[9],
					row[10],
				])
				if (replaced) {
					yield* deleteSpanAttributesFor(traceId, spanId)
					// The same export may list this span again; keep its last
					// listing in the attribute set.
					buffer.attributeRows = buffer.attributeRows.filter(
						(attributeRow) =>
							attributeRow[0] !== traceId || attributeRow[1] !== spanId,
					)
				}
				for (const [key, value] of Object.entries(mergedAttributes)) {
					buffer.attributeRows.push([traceId, spanId, key, value])
				}
				buffer.touchedTraceIds.add(traceId)
			})

		const ingestTraces = Effect.fn("motel/TelemetryStore.ingestTraces")(
			function* (payload: OtlpTraceExportRequest) {
				const room = yield* dbGate.withPermits(1)(makeRoomUnsafe())
				if (!room.hasRoom) {
					return yield* Effect.fail(
						new StoreOverBound({
							usedBytes: room.usedBytes,
							maxBytes: room.maxBytes,
							message: `store is over its size bound (${room.usedBytes} of ${room.maxBytes} bytes); export refused`,
						}),
					)
				}
				let insertedSpans = 0
				yield* dbGate.withPermits(1)(
					sqlClient.withTransaction(
						Effect.gen(function* () {
							const buffer: SpanWriteBuffer = {
								attributeRows: [],
								touchedTraceIds: new Set(),
							}
							for (const resourceSpans of payload.resourceSpans ?? []) {
								const resourceAttributes = attributeMap(
									resourceSpans.resource?.attributes,
								)
								const serviceName =
									resourceAttributes["service.name"] ||
									resourceAttributes["service_name"] ||
									"unknown"

								for (const scopeSpans of resourceSpans.scopeSpans ?? []) {
									const scopeName = scopeSpans.scope?.name ?? null

									for (const span of scopeSpans.spans ?? []) {
										const traceId = normalizeOtlpBinaryId(span.traceId, 16)
										const spanId = normalizeOtlpBinaryId(span.spanId, 8)
										if (!traceId || !spanId) continue
										yield* storeExportSpan({
											traceId,
											spanId,
											parentSpanId: normalizeOtlpBinaryId(span.parentSpanId, 8),
											serviceName,
											scopeName,
											operationName: span.name ?? "unknown",
											kind: spanKindLabel(span.kind),
											status: spanStatusLabel(span.status?.code),
											startTimeMs: nanosToMilliseconds(span.startTimeUnixNano),
											endTimeMs: nanosToMilliseconds(span.endTimeUnixNano),
											attributes: attributeMap(span.attributes),
											resourceAttributes,
											events: (span.events ?? []).map((event) => ({
												name: event.name ?? "event",
												timestamp: nanosToMilliseconds(event.timeUnixNano),
												attributes: attributeMap(event.attributes),
											})),
											buffer,
										})
										insertedSpans += 1
									}
								}
							}
							for (
								let offset = 0;
								offset < buffer.attributeRows.length;
								offset += 2000
							) {
								yield* insertSpanAttributeRows(
									buffer.attributeRows.slice(offset, offset + 2000),
								)
							}
							for (const traceId of buffer.touchedTraceIds) {
								yield* execute(upsertTraceSummarySql, [traceId])
							}
						}),
					),
				)
				yield* holdSizeBoundAfterExport
				return { insertedSpans }
			},
		)

		const ingestLogs = Effect.fn("motel/TelemetryStore.ingestLogs")(function* (
			payload: OtlpLogExportRequest,
		) {
			const room = yield* dbGate.withPermits(1)(makeRoomUnsafe())
			if (!room.hasRoom) {
				return yield* Effect.fail(
					new StoreOverBound({
						usedBytes: room.usedBytes,
						maxBytes: room.maxBytes,
						message: `store is over its size bound (${room.usedBytes} of ${room.maxBytes} bytes); export refused`,
					}),
				)
			}
			let insertedLogs = 0
			yield* dbGate.withPermits(1)(
				sqlClient.withTransaction(
					Effect.gen(function* () {
						for (const resourceLogs of payload.resourceLogs ?? []) {
							const resourceAttributes = attributeMap(
								resourceLogs.resource?.attributes,
							)
							const serviceName =
								resourceAttributes["service.name"] ||
								resourceAttributes["service_name"] ||
								"unknown"

							for (const scopeLogs of resourceLogs.scopeLogs ?? []) {
								const scopeName = scopeLogs.scope?.name ?? null

								for (const record of scopeLogs.logRecords ?? []) {
									const attributes = attributeMap(record.attributes)
									const mergedAttributes = {
										...resourceAttributes,
										...attributes,
									}
									const timestampMs = nanosToMilliseconds(
										record.timeUnixNano ?? record.observedTimeUnixNano,
									)
									const body = stringifyValue(parseAnyValue(record.body))
									const rawTraceId =
										attributes.traceId ||
										attributes.trace_id ||
										record.traceId ||
										null
									const rawSpanId =
										attributes.spanId ||
										attributes.span_id ||
										record.spanId ||
										null
									yield* execute(insertLogSql, [
										normalizeOtlpBinaryId(rawTraceId, 16),
										normalizeOtlpBinaryId(rawSpanId, 8),
										serviceName,
										scopeName,
										record.severityText ?? "INFO",
										timestampMs,
										body,
										JSON.stringify(attributes),
										JSON.stringify(resourceAttributes),
									])
									const logId = yield* lastInsertRowid()
									yield* insertLogAttributesMany(logId, mergedAttributes)
									insertedLogs += 1
								}
							}
						}
					}),
				),
			)
			yield* holdSizeBoundAfterExport
			return { insertedLogs }
		})

		const listServices = Effect.fn("motel/TelemetryStore.listServices")(
			function* () {
				const cutoff =
					(yield* Clock.currentTimeMillis) -
					config.otel.traceLookbackMinutes * 60 * 1000
				// Discover recent activity from span rows, not trace starts: a
				// long-running trace can emit a current child after its root ages
				// outside the lookback window.
				const rows = yield* queryRows<{ service_name: string }>(
					listServicesSql(),
					[cutoff, cutoff],
				)
				const services = rows.map((row) => row.service_name)
				yield* Effect.annotateCurrentSpan(
					"trace.service_count",
					services.length,
				)
				return services
			},
		)()

		const loadTracesByIds = (traceIds: readonly string[]) =>
			Effect.gen(function* () {
				if (traceIds.length === 0) return [] as readonly TraceItem[]
				const rows = yield* queryRows<SpanRow>(
					`
					SELECT * FROM spans
					WHERE trace_id IN ${jsonValues}
					ORDER BY start_time_ms ASC
				`,
					[JSON.stringify(traceIds)],
				)

				const grouped = new Map<string, SpanRow[]>()
				for (const row of rows) {
					const group = grouped.get(row.trace_id) ?? []
					group.push(row)
					grouped.set(row.trace_id, group)
				}

				return traceIds
					.map((traceId) => grouped.get(traceId))
					.filter((group): group is SpanRow[] => group !== undefined)
					.map((group) => buildTrace(group[0]!.trace_id, group))
			})

		const listRecentTraces = Effect.fn("motel/TelemetryStore.listRecentTraces")(
			function* (
				serviceName: string | null,
				options?: {
					readonly lookbackMinutes?: number
					readonly limit?: number
				},
			) {
				yield* Effect.annotateCurrentSpan(
					"trace.service_name",
					serviceName ?? "all",
				)
				const summaries = yield* listTraceSummaries(serviceName, options)
				const traces = yield* loadTracesByIds(
					summaries.map((summary) => summary.traceId),
				)
				yield* Effect.annotateCurrentSpan("trace.result_count", traces.length)
				return traces
			},
		)

		const listTraceSummaries = Effect.fn(
			"motel/TelemetryStore.listTraceSummaries",
		)(function* (
			serviceName: string | null,
			options?: {
				readonly lookbackMinutes?: number
				readonly limit?: number
				readonly cursorStartedAtMs?: number
				readonly cursorTraceId?: string
			},
		) {
			yield* Effect.annotateCurrentSpan(
				"trace.service_name",
				serviceName ?? "all",
			)
			const cutoff =
				(yield* Clock.currentTimeMillis) -
				(options?.lookbackMinutes ?? config.otel.traceLookbackMinutes) *
					60 *
					1000
			const limit = options?.limit ?? config.otel.traceFetchLimit

			const clauses = ["started_at_ms >= ?"]
			const params: Array<string | number> = [cutoff]

			if (serviceName) {
				clauses.push("service_name = ?")
				params.push(serviceName)
			}

			if (options?.cursorStartedAtMs != null && options.cursorTraceId) {
				clauses.push(
					"(started_at_ms < ? OR (started_at_ms = ? AND trace_id < ?))",
				)
				params.push(
					options.cursorStartedAtMs,
					options.cursorStartedAtMs,
					options.cursorTraceId,
				)
			}

			const rows = yield* queryRows<TraceSummaryRow>(
				`
					SELECT trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count
					FROM trace_summaries
					WHERE ${clauses.join(" AND ")}
					ORDER BY started_at_ms DESC, trace_id DESC
					LIMIT ?
				`,
				[...params, limit],
			)
			const summaries = rows.map(parseSummaryRow)
			yield* Effect.annotateCurrentSpan("trace.result_count", summaries.length)
			return summaries
		})

		const searchTraceSummaries = Effect.fn(
			"motel/TelemetryStore.searchTraceSummaries",
		)(function* (input: TraceSearch) {
			yield* refreshSearchReadiness
			const cutoff =
				(yield* Clock.currentTimeMillis) -
				(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
			const limit = input.limit ?? config.otel.traceFetchLimit

			const clauses: string[] = ["started_at_ms >= ?"]
			const params: Array<string | number> = [cutoff]

			if (input.serviceName) {
				clauses.push("service_name = ?")
				params.push(input.serviceName)
			}
			if (input.status === "error") {
				clauses.push("error_count > 0")
			}
			if (input.status === "ok") {
				clauses.push("error_count = 0")
			}
			if (input.minDurationMs != null) {
				clauses.push("duration_ms >= ?")
				params.push(input.minDurationMs)
			}
			if (input.cursorStartedAtMs != null && input.cursorTraceId) {
				clauses.push(
					"(started_at_ms < ? OR (started_at_ms = ? AND trace_id < ?))",
				)
				params.push(
					input.cursorStartedAtMs,
					input.cursorStartedAtMs,
					input.cursorTraceId,
				)
			}

			if (input.operation) {
				const ftsQuery = toFtsMatchQuery(input.operation)
				if (readiness.spanOperation && ftsQuery) {
					clauses.push(
						"trace_id IN (SELECT trace_id FROM spans WHERE rowid IN (SELECT rowid FROM span_operation_fts WHERE span_operation_fts MATCH ?))",
					)
					params.push(ftsQuery)
				} else {
					clauses.push(
						"trace_id IN (SELECT DISTINCT trace_id FROM spans WHERE operation_name LIKE ? COLLATE NOCASE)",
					)
					params.push(`%${input.operation}%`)
				}
			}

			const exactAttrMatch = buildExactAttributeMatchSubquery(
				"span_attributes",
				["trace_id", "span_id"],
				input.attributeFilters,
			)
			if (exactAttrMatch) {
				clauses.push(
					`trace_id IN (SELECT DISTINCT trace_id FROM (${exactAttrMatch.sql}))`,
				)
				params.push(...exactAttrMatch.params)
			}

			// `:ai <query>` — FTS match against LLM content keys. Joins
			// span_attr_fts back to span_attributes to collect trace_ids
			// whose spans carry matching prompt/response content. Falls
			// through to no-op when the query tokenizes empty (e.g. only
			// stopwords or operator-chars) so users don't get a silently
			// empty list.
			if (input.aiText) {
				const aiFtsQuery = toFtsMatchQuery(input.aiText)
				if (readiness.aiText && aiFtsQuery) {
					clauses.push(`trace_id IN (
							SELECT DISTINCT sa.trace_id
							FROM span_attr_fts fts
							JOIN span_attributes sa ON sa.rowid = fts.rowid
							WHERE fts.value MATCH ?
						)`)
					params.push(aiFtsQuery)
				}
			}

			const rows = yield* queryRows<TraceSummaryRow>(
				`
					SELECT trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count
					FROM trace_summaries
					WHERE ${clauses.join(" AND ")}
					ORDER BY started_at_ms DESC, trace_id DESC
					LIMIT ?
				`,
				[...params, limit],
			)

			return rows.map(parseSummaryRow)
		})

		const getTrace = Effect.fn("motel/TelemetryStore.getTrace")(function* (
			traceId: string,
		) {
			yield* Effect.annotateCurrentSpan("trace.trace_id", traceId)
			const rows = yield* queryRows<SpanRow>(
				`SELECT * FROM spans WHERE trace_id = ? ORDER BY start_time_ms ASC`,
				[traceId],
			)
			return rows.length === 0 ? null : buildTrace(traceId, rows)
		})

		const getSpan = Effect.fn("motel/TelemetryStore.getSpan")(function* (
			spanId: string,
		) {
			yield* Effect.annotateCurrentSpan("trace.span_id", spanId)
			return yield* Effect.gen(function* () {
				// Fetch only the target span row (uses idx_spans_span_id)
				const spanRows = yield* queryRows<SpanRow>(
					`SELECT * FROM spans WHERE span_id = ? LIMIT 1`,
					[spanId],
				)
				const spanRow = spanRows[0] ?? null
				if (!spanRow) return null

				const traceId = spanRow.trace_id

				// Walk the parent chain in one recursive CTE instead of one query
				// per hop. Root context remains the earliest root in the trace,
				// matching full trace hydration even when input has multiple roots.
				let parentOperationName: string | null = null
				let depth = 0
				if (spanRow.parent_span_id) {
					const ancestors = yield* queryRows<{
						span_id: string
						parent_span_id: string | null
						operation_name: string
						hop: number
					}>(
						`
						WITH RECURSIVE ancestors(span_id, parent_span_id, operation_name, hop) AS (
							SELECT span_id, parent_span_id, operation_name, 1
							FROM spans WHERE trace_id = ? AND span_id = ?
							UNION ALL
							SELECT s.span_id, s.parent_span_id, s.operation_name, a.hop + 1
							FROM ancestors a
							JOIN spans s ON s.trace_id = ? AND s.span_id = a.parent_span_id
						)
						SELECT span_id, parent_span_id, operation_name, hop FROM ancestors ORDER BY hop ASC
					`,
						[traceId, spanRow.parent_span_id, traceId],
					)

					parentOperationName = ancestors[0]?.operation_name ?? null
					depth = ancestors.length
				}

				const rootRows = yield* queryRows<{ operation_name: string }>(
					`
					SELECT operation_name FROM spans
					WHERE trace_id = ? AND parent_span_id IS NULL
					ORDER BY start_time_ms ASC LIMIT 1
				`,
					[traceId],
				)
				const rootOperationName = rootRows[0]?.operation_name ?? "unknown"

				const parsed = parseSpanRow(spanRow)
				return {
					traceId,
					rootOperationName,
					parentOperationName,
					span: { ...parsed, depth },
				} satisfies SpanItem
			})
		})

		const listTraceSpans = Effect.fn("motel/TelemetryStore.listTraceSpans")(
			function* (traceId: string) {
				const rows = yield* queryRows<SpanRow>(
					`SELECT * FROM spans WHERE trace_id = ? ORDER BY start_time_ms ASC`,
					[traceId],
				)
				return rows.length === 0
					? ([] as readonly SpanItem[])
					: buildSpanItems(traceId, rows)
			},
		)

		const searchSpans = Effect.fn("motel/TelemetryStore.searchSpans")(
			function* (input: SpanSearch) {
				const cutoff =
					(yield* Clock.currentTimeMillis) -
					(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) *
						60 *
						1000
				const limit = input.limit ?? 100
				const hasContainsFilters =
					Object.keys(input.attributeContainsFilters ?? {}).length > 0
				// Only over-fetch when post-filtering will discard rows. Without
				// a parentOperation filter the SQL `LIMIT` already returns the
				// final set, and over-fetching just makes us parse JSON blobs
				// for rows we'll throw away.
				const needsPostFilter = !!input.parentOperation
				const candidateLimit = !needsPostFilter
					? limit
					: hasContainsFilters
						? Math.max(limit * 20, 500)
						: Math.max(limit * 10, 200)

				return yield* Effect.gen(function* () {
					yield* refreshSearchReadiness
					// First pass: fetch only the columns needed to filter and
					// to drive the parent-context lookup. Parsing the heavy
					// `*_json` blobs is deferred until after we've sliced down
					// to the final `limit`.
					let fromSql = "FROM spans AS s"
					const joinParams: Array<string | number> = []
					const clauses: string[] = ["s.start_time_ms >= ?"]
					const params: Array<string | number> = [cutoff]

					if (input.traceId) {
						clauses.push("s.trace_id = ?")
						params.push(input.traceId)
					}
					if (input.serviceName) {
						clauses.push("s.service_name = ?")
						params.push(input.serviceName)
					}
					if (input.operation) {
						const ftsQuery = toFtsMatchQuery(input.operation)
						if (readiness.spanOperation && ftsQuery) {
							fromSql += ` INNER JOIN (SELECT rowid AS span_rowid FROM span_operation_fts WHERE span_operation_fts MATCH ?) AS span_operation_match ON span_operation_match.span_rowid = s.rowid`
							joinParams.push(ftsQuery)
						} else {
							clauses.push("s.operation_name LIKE ? COLLATE NOCASE")
							params.push(`%${input.operation}%`)
						}
					}
					if (input.status) {
						clauses.push("s.status = ?")
						params.push(input.status)
					}
					if (input.minDurationMs != null) {
						clauses.push("s.duration_ms >= ?")
						params.push(input.minDurationMs)
					}

					const exactAttrMatch = buildExactAttributeMatchSubquery(
						"span_attributes",
						["trace_id", "span_id"],
						input.attributeFilters,
					)
					if (exactAttrMatch) {
						clauses.push(
							`EXISTS (SELECT 1 FROM (${exactAttrMatch.sql}) AS span_attr_match WHERE span_attr_match.trace_id = s.trace_id AND span_attr_match.span_id = s.span_id)`,
						)
						params.push(...exactAttrMatch.params)
					}

					const containsAttrMatch = buildContainsAttributeMatchSubquery(
						"span_attributes",
						["trace_id", "span_id"],
						input.attributeContainsFilters,
					)
					if (containsAttrMatch) {
						clauses.push(
							`EXISTS (SELECT 1 FROM (${containsAttrMatch.sql}) AS span_attr_contains_match WHERE span_attr_contains_match.trace_id = s.trace_id AND span_attr_contains_match.span_id = s.span_id)`,
						)
						params.push(...containsAttrMatch.params)
					}

					const orderBy =
						input.sort === "duration_desc"
							? "s.duration_ms DESC, s.start_time_ms DESC"
							: "s.start_time_ms DESC"
					const candidateRows = yield* queryRows<{
						trace_id: string
						span_id: string
						parent_span_id: string | null
						operation_name: string
						start_time_ms: number
						parent_operation_name: string | null
					}>(
						`
					SELECT s.trace_id, s.span_id, s.parent_span_id, s.operation_name, s.start_time_ms,
						(SELECT p.operation_name FROM spans p WHERE p.trace_id = s.trace_id AND p.span_id = s.parent_span_id) AS parent_operation_name
					${fromSql}
					WHERE ${clauses.join(" AND ")}
					ORDER BY ${orderBy}
					LIMIT ?
				`,
						[...joinParams, ...params, candidateLimit],
					)

					const parentOperationNeedle =
						input.parentOperation?.toLowerCase() ?? null
					const filteredLite = candidateRows
						.filter(
							(row) =>
								!parentOperationNeedle ||
								row.parent_operation_name
									?.toLowerCase()
									.includes(parentOperationNeedle),
						)
						.slice(0, limit)
					if (filteredLite.length === 0) return [] as readonly SpanItem[]

					const keyOf = (traceId: string, spanId: string) =>
						`${traceId}:${spanId}`
					const ancestors = yield* queryRows<{
						trace_id: string
						span_id: string
						parent_span_id: string | null
						operation_name: string
					}>(
						`
					WITH RECURSIVE ancestors(trace_id, span_id, parent_span_id, operation_name) AS (
						SELECT trace_id, span_id, parent_span_id, operation_name FROM spans
						WHERE (trace_id, span_id) IN ${jsonPairs}
						UNION
						SELECT s.trace_id, s.span_id, s.parent_span_id, s.operation_name
						FROM spans s JOIN ancestors a ON s.trace_id = a.trace_id AND s.span_id = a.parent_span_id
					) SELECT * FROM ancestors
				`,
						[
							JSON.stringify(
								filteredLite.map((row) => [row.trace_id, row.span_id]),
							),
						],
					)
					const spanContextById = new Map(
						ancestors.map((row) => [
							keyOf(row.trace_id, row.span_id),
							{
								parentSpanId: row.parent_span_id,
								operationName: row.operation_name,
							},
						]),
					)
					const getSpanContext = (traceId: string, spanId: string) =>
						spanContextById.get(keyOf(traceId, spanId)) ?? null
					const rootOperationByTraceId = new Map<
						string,
						{ operationName: string }
					>()
					for (const traceId of new Set(
						filteredLite.map((row) => row.trace_id),
					)) {
						const roots = yield* queryRows<{ operation_name: string }>(
							`SELECT operation_name FROM spans WHERE trace_id = ? AND parent_span_id IS NULL ORDER BY start_time_ms LIMIT 1`,
							[traceId],
						)
						const root = roots[0]
						if (root) {
							rootOperationByTraceId.set(traceId, {
								operationName: root.operation_name,
							})
						}
					}

					const depthById = new Map<string, number>()
					const getDepth = (traceId: string, spanId: string): number => {
						const path: string[] = []
						const visiting = new Set<string>()
						let current: string | null = spanId
						let depth = 0
						while (current) {
							const key = keyOf(traceId, current)
							const cached = depthById.get(key)
							if (cached !== undefined) {
								depth = cached
								break
							}
							if (visiting.has(key)) break
							const context = getSpanContext(traceId, current)
							if (!context?.parentSpanId) {
								depthById.set(key, 0)
								break
							}
							visiting.add(key)
							path.push(key)
							current = context.parentSpanId
						}
						for (const key of path.reverse()) depthById.set(key, ++depth)
						return depthById.get(keyOf(traceId, spanId)) ?? 0
					}

					// Hydrate only the kept rows: one batched fetch of the full
					// SpanRow (with resource_json / attributes_json / events_json)
					// keyed by the row-value pair, then parseSpanRow per kept row.
					// Result order follows `filteredLite` so the caller sees the
					// same ordering the candidate scan produced.
					const fullRows = yield* queryRows<SpanRow>(
						`
					SELECT * FROM spans WHERE (trace_id, span_id) IN ${jsonPairs}
				`,
						[
							JSON.stringify(
								filteredLite.map((row) => [row.trace_id, row.span_id]),
							),
						],
					)
					const fullRowByKey = new Map<string, SpanRow>()
					for (const row of fullRows) {
						fullRowByKey.set(keyOf(row.trace_id, row.span_id), row)
					}

					const items: SpanItem[] = []
					for (const lite of filteredLite) {
						const row = fullRowByKey.get(keyOf(lite.trace_id, lite.span_id))
						if (!row) continue
						const parentContext = row.parent_span_id
							? getSpanContext(row.trace_id, row.parent_span_id)
							: null
						const parsedSpan = parseSpanRow(row)
						const span = {
							...parsedSpan,
							depth: getDepth(row.trace_id, row.span_id),
							warnings:
								row.parent_span_id && !parentContext
									? [`missing span ${row.parent_span_id} (1 child)`]
									: parsedSpan.warnings,
						}
						items.push({
							traceId: row.trace_id,
							rootOperationName:
								rootOperationByTraceId.get(row.trace_id)?.operationName ??
								span.operationName,
							parentOperationName: parentContext?.operationName ?? null,
							span,
						})
					}
					return items
				})
			},
		)

		const searchTraces = Effect.fn("motel/TelemetryStore.searchTraces")(
			function* (input: TraceSearch) {
				const summaries = yield* searchTraceSummaries(input)
				return yield* loadTracesByIds(
					summaries.map((summary) => summary.traceId),
				)
			},
		)

		const searchLogs = Effect.fn("motel/TelemetryStore.searchLogs")(function* (
			input: LogSearch,
		) {
			const now = yield* Clock.currentTimeMillis
			return yield* Effect.gen(function* () {
				yield* refreshSearchReadiness
				const clauses: string[] = []
				const params: Array<string | number> = []

				if (input.serviceName) {
					clauses.push(`service_name = ?`)
					params.push(input.serviceName)
				}
				if (input.severity) {
					clauses.push(`severity_text = ? COLLATE NOCASE`)
					params.push(input.severity.toUpperCase())
				}
				if (input.traceId) {
					clauses.push(`trace_id = ?`)
					params.push(input.traceId)
				}
				if (input.spanId) {
					clauses.push(`span_id = ?`)
					params.push(input.spanId)
				}
				if (input.body) {
					const ftsQuery = toFtsMatchQuery(input.body)
					if (readiness.logBody && ftsQuery) {
						clauses.push(
							`id IN (SELECT rowid FROM log_body_fts WHERE log_body_fts MATCH ?)`,
						)
						params.push(ftsQuery)
					} else {
						clauses.push(`body LIKE ? COLLATE NOCASE`)
						params.push(`%${input.body}%`)
					}
				}
				if (input.lookbackMinutes) {
					const cutoff = now - input.lookbackMinutes * 60 * 1000
					clauses.push(`timestamp_ms >= ?`)
					params.push(cutoff)
				}
				if (input.cursorTimestampMs != null && input.cursorId) {
					clauses.push(`(timestamp_ms < ? OR (timestamp_ms = ? AND id < ?))`)
					params.push(
						input.cursorTimestampMs,
						input.cursorTimestampMs,
						Number(input.cursorId),
					)
				}

				const exactAttrMatch = buildExactAttributeMatchSubquery(
					"log_attributes",
					["log_id"],
					input.attributeFilters,
				)
				if (exactAttrMatch) {
					clauses.push(`id IN (${exactAttrMatch.sql})`)
					params.push(...exactAttrMatch.params)
				}

				const containsAttrMatch = buildContainsAttributeMatchSubquery(
					"log_attributes",
					["log_id"],
					input.attributeContainsFilters,
				)
				if (containsAttrMatch) {
					clauses.push(`id IN (${containsAttrMatch.sql})`)
					params.push(...containsAttrMatch.params)
				}

				const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""
				const limit = input.limit ?? config.otel.logFetchLimit
				const rows = yield* queryRows<LogRow>(
					`
					SELECT * FROM logs
					${where}
					ORDER BY timestamp_ms DESC, id DESC
					LIMIT ?
				`,
					[...params, limit],
				)

				return rows.map(parseLogRow)
			})
		})

		const traceStats = Effect.fn("motel/TelemetryStore.traceStats")(function* (
			input: TraceStatsSearch,
		) {
			const cutoff =
				(yield* Clock.currentTimeMillis) -
				(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
			const limit = input.limit ?? 20
			const hasAttrFilters =
				Object.keys(input.attributeFilters ?? {}).length > 0
			const isAttrGroupBy = input.groupBy.startsWith("attr.")

			if (isAttrGroupBy || hasAttrFilters || input.operation) {
				const summaries = yield* searchTraceSummaries({
					serviceName: input.serviceName,
					operation: input.operation,
					status: input.status,
					minDurationMs: input.minDurationMs,
					attributeFilters: input.attributeFilters,
					lookbackMinutes: input.lookbackMinutes,
					limit: 5000,
				})

				// For attr.* groupBy, we need to check span attributes — but only the groupBy key
				let attrLookup: Map<string, string> | null = null
				if (isAttrGroupBy) {
					const attrKey = input.groupBy.slice(5)
					const traceIds = summaries.map((s) => s.traceId)
					if (traceIds.length > 0) {
						const rows = yield* queryRows<{
							trace_id: string
							value: string
						}>(
							`
							SELECT trace_id, value
							FROM span_attributes
							WHERE key = ? AND trace_id IN ${jsonValues}
							GROUP BY trace_id
						`,
							[attrKey, JSON.stringify(traceIds)],
						)

						attrLookup = new Map()
						for (const row of rows) {
							attrLookup.set(row.trace_id, row.value)
						}
					}
				}

				const groups = new Map<
					string,
					{ durations: number[]; errorTraces: number }
				>()
				for (const summary of summaries) {
					const group =
						input.groupBy === "service"
							? summary.serviceName
							: input.groupBy === "operation"
								? summary.rootOperationName
								: input.groupBy === "status"
									? summary.errorCount > 0
										? "error"
										: "ok"
									: isAttrGroupBy
										? (attrLookup?.get(summary.traceId) ?? "unknown")
										: "unknown"

					const bucket = groups.get(group) ?? { durations: [], errorTraces: 0 }
					bucket.durations.push(summary.durationMs)
					if (summary.errorCount > 0) bucket.errorTraces++
					groups.set(group, bucket)
				}

				const rows = [...groups.entries()].map(([group, bucket]) => {
					const count = bucket.durations.length
					const value =
						input.agg === "count"
							? count
							: input.agg === "avg_duration"
								? bucket.durations.reduce((sum, d) => sum + d, 0) /
									Math.max(1, count)
								: input.agg === "p95_duration"
									? percentile(bucket.durations, 0.95)
									: bucket.errorTraces / Math.max(1, count)
					return { group, value, count }
				})

				return rows
					.sort((left, right) => right.value - left.value)
					.slice(0, limit)
			}

			return yield* Effect.gen(function* () {
				const whereClauses: string[] = ["started_at_ms >= ?"]
				const whereParams: Array<string | number> = [cutoff]

				if (input.serviceName) {
					whereClauses.push("service_name = ?")
					whereParams.push(input.serviceName)
				}

				if (input.status === "error") whereClauses.push("error_count > 0")
				if (input.status === "ok") whereClauses.push("error_count = 0")
				if (input.minDurationMs != null) {
					whereClauses.push("duration_ms >= ?")
					whereParams.push(input.minDurationMs)
				}

				const groupExpr =
					input.groupBy === "service"
						? "service_name"
						: input.groupBy === "operation"
							? "root_operation_name"
							: input.groupBy === "status"
								? "CASE WHEN error_count > 0 THEN 'error' ELSE 'ok' END"
								: "'unknown'"

				const aggExpr =
					input.agg === "count"
						? "COUNT(*)"
						: input.agg === "avg_duration"
							? "AVG(duration_ms)"
							: "CAST(SUM(CASE WHEN error_count > 0 THEN 1 ELSE 0 END) AS REAL) / COUNT(*)"

				if (input.agg === "p95_duration") {
					const rows = yield* queryRows<{
						grp: string
						duration_ms: number
					}>(
						`
						SELECT ${groupExpr} AS grp, duration_ms
						FROM trace_summaries
						WHERE ${whereClauses.join(" AND ")}
					`,
						whereParams,
					)

					const groups = new Map<string, number[]>()
					for (const row of rows) {
						const bucket = groups.get(row.grp) ?? []
						bucket.push(row.duration_ms)
						groups.set(row.grp, bucket)
					}

					return [...groups.entries()]
						.map(([group, durations]) => ({
							group,
							value: percentile(durations, 0.95),
							count: durations.length,
						}))
						.sort((left, right) => right.value - left.value)
						.slice(0, limit)
				}

				const rows = yield* queryRows<{
					grp: string
					value: number
					count: number
				}>(
					`
					SELECT ${groupExpr} AS grp, ${aggExpr} AS value, COUNT(*) AS count
					FROM trace_summaries
					WHERE ${whereClauses.join(" AND ")}
					GROUP BY grp
					ORDER BY value DESC
					LIMIT ?
				`,
					[...whereParams, limit],
				)

				return rows.map((row) => ({
					group: row.grp,
					value: row.value,
					count: row.count,
				}))
			})
		})

		const logStats = Effect.fn("motel/TelemetryStore.logStats")(function* (
			input: LogStatsSearch,
		) {
			const now = yield* Clock.currentTimeMillis
			const limit = input.limit ?? 20
			const hasAttrFilters =
				Object.keys(input.attributeFilters ?? {}).length > 0
			const isAttrGroupBy = input.groupBy.startsWith("attr.")

			// For attr.* groupBy or attr filters, fall back to in-memory grouping
			if (isAttrGroupBy || hasAttrFilters) {
				const logs = yield* searchLogs({
					serviceName: input.serviceName,
					traceId: input.traceId,
					spanId: input.spanId,
					body: input.body,
					lookbackMinutes: input.lookbackMinutes,
					attributeFilters: input.attributeFilters,
					limit: 5000,
				})

				const groups = new Map<string, number>()
				for (const log of logs) {
					const group =
						input.groupBy === "service"
							? log.serviceName
							: input.groupBy === "severity"
								? log.severityText.toUpperCase()
								: input.groupBy === "scope"
									? (log.scopeName ?? "unknown")
									: isAttrGroupBy
										? (log.attributes[input.groupBy.slice(5)] ?? "unknown")
										: "unknown"
					groups.set(group, (groups.get(group) ?? 0) + 1)
				}

				return [...groups.entries()]
					.map(([group, count]) => ({ group, value: count, count }))
					.sort((left, right) => right.value - left.value)
					.slice(0, limit)
			}

			// Pure SQL path for standard groupBy fields
			return yield* Effect.gen(function* () {
				const clauses: string[] = []
				const params: Array<string | number> = []

				if (input.serviceName) {
					clauses.push("service_name = ?")
					params.push(input.serviceName)
				}
				if (input.traceId) {
					clauses.push("trace_id = ?")
					params.push(input.traceId)
				}
				if (input.spanId) {
					clauses.push("span_id = ?")
					params.push(input.spanId)
				}
				if (input.body) {
					clauses.push("body LIKE ?")
					params.push(`%${input.body}%`)
				}
				if (input.lookbackMinutes) {
					clauses.push("timestamp_ms >= ?")
					params.push(now - input.lookbackMinutes * 60 * 1000)
				}

				const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : ""

				const groupExpr =
					input.groupBy === "service"
						? "service_name"
						: input.groupBy === "severity"
							? "UPPER(severity_text)"
							: input.groupBy === "scope"
								? "COALESCE(scope_name, 'unknown')"
								: "'unknown'"

				const rows = yield* queryRows<{ grp: string; count: number }>(
					`
					SELECT ${groupExpr} AS grp, COUNT(*) AS count
					FROM logs
					${where}
					GROUP BY grp
					ORDER BY count DESC
					LIMIT ?
				`,
					[...params, limit],
				)

				return rows.map((row) => ({
					group: row.grp,
					value: row.count,
					count: row.count,
				}))
			})
		})

		const listRecentLogs = Effect.fn("motel/TelemetryStore.listRecentLogs")(
			function* (serviceName: string) {
				yield* Effect.annotateCurrentSpan("log.service_name", serviceName)
				const logs = yield* searchLogs({
					serviceName,
					limit: config.otel.logFetchLimit,
				})
				yield* Effect.annotateCurrentSpan("log.result_count", logs.length)
				return logs
			},
		)

		const listFacets = Effect.fn("motel/TelemetryStore.listFacets")(function* (
			input: FacetSearch,
		) {
			const cutoff =
				(yield* Clock.currentTimeMillis) -
				(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
			const limit = input.limit ?? 20

			return yield* Effect.gen(function* () {
				if (input.type === "logs") {
					if (input.field === "service") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT service_name AS value, COUNT(*) AS count
							FROM logs INDEXED BY idx_logs_service_time
							WHERE timestamp_ms >= ?
							GROUP BY service_name
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							[cutoff, limit],
						)
						return rows
					}
					if (input.field === "severity") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT UPPER(severity_text) AS value, COUNT(*) AS count
							FROM logs
							WHERE timestamp_ms >= ?
							${input.serviceName ? "AND service_name = ?" : ""}
							GROUP BY value
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							input.serviceName
								? [cutoff, input.serviceName, limit]
								: [cutoff, limit],
						)
						return rows
					}
					if (input.field === "scope") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT COALESCE(scope_name, 'unknown') AS value, COUNT(*) AS count
							FROM logs
							WHERE timestamp_ms >= ?
							${input.serviceName ? "AND service_name = ?" : ""}
							GROUP BY COALESCE(scope_name, 'unknown')
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							input.serviceName
								? [cutoff, input.serviceName, limit]
								: [cutoff, limit],
						)
						return rows
					}
				}

				if (input.type === "traces") {
					if (input.field === "service") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT service_name AS value, COUNT(*) AS count
							FROM trace_summaries
							WHERE started_at_ms >= ?
							GROUP BY service_name
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							[cutoff, limit],
						)
						return rows
					}
					if (input.field === "operation") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT root_operation_name AS value, COUNT(*) AS count
							FROM trace_summaries
							WHERE started_at_ms >= ?
							${input.serviceName ? "AND service_name = ?" : ""}
							GROUP BY root_operation_name
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							input.serviceName
								? [cutoff, input.serviceName, limit]
								: [cutoff, limit],
						)
						return rows
					}
					if (input.field === "status") {
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT CASE WHEN error_count > 0 THEN 'error' ELSE 'ok' END AS value, COUNT(*) AS count
							FROM trace_summaries
							WHERE started_at_ms >= ?
							${input.serviceName ? "AND service_name = ?" : ""}
							GROUP BY value
							ORDER BY count DESC
							LIMIT ?
						`,
							input.serviceName
								? [cutoff, input.serviceName, limit]
								: [cutoff, limit],
						)
						return rows
					}
					if (input.field === "attribute_keys") {
						// Count distinct traces each attribute key appears on, optionally
						// scoped to a service. Keys with many distinct values (e.g. sessionId,
						// user id, model) rank higher than keys that are constant across every
						// trace (service.name, telemetry.sdk.*) — the latter can't discriminate
						// between traces so they're useless as filters.
						//
						// Performance note: we skip rows whose value blob is larger than
						// FACET_VALUE_MAX_LEN. For opencode this hides `ai.prompt`,
						// `ai.prompt.messages`, and `ai.prompt.tools` — which are 1-6MB text
						// blobs that you'd never want to filter by exact match anyway. The
						// WHERE clause lets SQLite skip reading those pages from disk.
						// COUNT(DISTINCT ...) does its own per-group dedup via a temp B-tree,
						// so the outer query needs no DISTINCT subquery in front of it. We
						// pre-filter trace_ids through trace_summaries (an indexed lookup) so
						// the planner can use a SEMI JOIN against the small in-window set
						// instead of joining every span_attributes row to trace_summaries.
						const params: Array<string | number> = []
						let traceFilter: string
						if (input.serviceName) {
							traceFilter = `(SELECT trace_id FROM trace_summaries WHERE started_at_ms >= ? AND service_name = ? ORDER BY started_at_ms DESC, trace_id DESC LIMIT ${ATTRIBUTE_KEY_SAMPLE_TRACES})`
							params.push(cutoff, input.serviceName)
						} else {
							traceFilter = `(SELECT trace_id FROM trace_summaries WHERE started_at_ms >= ? ORDER BY started_at_ms DESC, trace_id DESC LIMIT ${ATTRIBUTE_KEY_SAMPLE_TRACES})`
							params.push(cutoff)
						}
						params.push(FACET_VALUE_MAX_LEN, limit)
						const rows = yield* queryRows<{
							value: string
							count: number
							distinct_values: number
						}>(
							`
							SELECT key AS value,
							       COUNT(DISTINCT trace_id) AS count,
							       COUNT(DISTINCT value) AS distinct_values
							FROM span_attributes
							WHERE trace_id IN ${traceFilter}
							  AND LENGTH(value) < ?
							GROUP BY key
							ORDER BY (CASE WHEN distinct_values = 1 THEN 1 ELSE 0 END) ASC,
							         distinct_values DESC,
							         count DESC,
							         value ASC
							LIMIT ?
						`,
							params,
						)
						return rows.map((row) => ({ value: row.value, count: row.count }))
					}
					if (input.field === "attribute_values") {
						if (!input.key) return [] as FacetItem[]
						// Skip multi-KB values here too — they blow up GROUP BY on big text.
						// Matches the attribute_keys pre-filter so the picker stays responsive
						// if someone hand-crafts a URL that targets a fat key.
						const params: Array<string | number> = [
							input.key,
							FACET_VALUE_MAX_LEN,
							cutoff,
						]
						if (input.serviceName) params.push(input.serviceName)
						params.push(limit)
						const rows = yield* queryRows<{
							value: string
							count: number
						}>(
							`
							SELECT sa.value AS value, COUNT(DISTINCT sa.trace_id) AS count
							FROM span_attributes sa
							JOIN spans s ON s.trace_id = sa.trace_id AND s.span_id = sa.span_id
							WHERE sa.key = ? AND LENGTH(sa.value) < ?
							  AND s.start_time_ms >= ?
							${input.serviceName ? "AND s.service_name = ?" : ""}
							GROUP BY sa.value
							ORDER BY count DESC, value ASC
							LIMIT ?
						`,
							params,
						)
						return rows
					}
				}

				return [] as FacetItem[]
			})
		})

		const listTraceLogs = Effect.fn("motel/TelemetryStore.listTraceLogs")(
			function* (traceId: string) {
				yield* Effect.annotateCurrentSpan("log.trace_id", traceId)
				const logs = yield* searchLogs({
					traceId,
					limit: config.otel.logFetchLimit,
				})
				yield* Effect.annotateCurrentSpan("log.result_count", logs.length)
				return logs
			},
		)

		// ---------------------------------------------------------------------------
		// AI Call queries
		// ---------------------------------------------------------------------------

		/** Load attribute values for a set of spans by key */
		const loadSpanAttrValues = (
			spans: ReadonlyArray<{ trace_id: string; span_id: string }>,
			keys: readonly string[],
		) =>
			Effect.gen(function* () {
				if (spans.length === 0 || keys.length === 0) return new Map()

				const rows = yield* queryRows<{
					trace_id: string
					span_id: string
					key: string
					value: string
				}>(
					`
				SELECT trace_id, span_id, key, value
				FROM span_attributes
				WHERE (trace_id, span_id) IN ${jsonPairs}
				AND key IN ${jsonValues}
			`,
					[
						JSON.stringify(spans.map((s) => [s.trace_id, s.span_id])),
						JSON.stringify(keys),
					],
				)

				const result = new Map<string, Map<string, string>>()
				for (const row of rows) {
					const spanKey = `${row.trace_id}:${row.span_id}`
					let attrs = result.get(spanKey)
					if (!attrs) {
						attrs = new Map()
						result.set(spanKey, attrs)
					}
					attrs.set(row.key, row.value)
				}
				return result
			})

		const searchAiCalls = Effect.fn("motel/TelemetryStore.searchAiCalls")(
			function* (input: AiCallSearch) {
				const cutoff =
					(yield* Clock.currentTimeMillis) -
					(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) *
						60 *
						1000
				const limit = input.limit ?? 20

				return yield* Effect.gen(function* () {
					const { source, clauses, params } = buildAiWhereClauses(
						input,
						cutoff,
						{ hasAiIndex, hasAttrFts: readiness.aiText },
					)

					const rows = yield* queryRows<{
						trace_id: string
						span_id: string
						service_name: string
						operation_name: string
						start_time_ms: number
						duration_ms: number
						status: string
					}>(
						`
					SELECT s.trace_id, s.span_id, s.service_name, s.operation_name, s.start_time_ms, s.duration_ms, s.status
					FROM ${source}
					WHERE ${clauses.join(" AND ")}
					ORDER BY s.start_time_ms DESC
					LIMIT ?
				`,
						[...params, limit],
					)

					if (rows.length === 0) return [] as readonly AiCallSummary[]

					// Batch-load the attributes we need for summaries
					const summaryAttrKeys = AI_ALL_FIELD_KEYS
					const attrMap = yield* loadSpanAttrValues(rows, summaryAttrKeys)

					// Count tool call child spans per AI span
					const toolCountRows = yield* queryRows<{
						parent_span_id: string
						cnt: number
					}>(
						`
					SELECT parent_span_id, COUNT(*) AS cnt
					FROM spans
					WHERE (trace_id, parent_span_id) IN ${jsonPairs}
					AND (
						operation_name LIKE 'ai.toolCall%'
						OR EXISTS (
							SELECT 1 FROM span_attributes AS toolop
							WHERE toolop.trace_id = spans.trace_id AND toolop.span_id = spans.span_id
							AND toolop.key = '${AI_ATTR_MAP.genAiOperation}' AND toolop.value = 'execute_tool'
						)
					)
					GROUP BY trace_id, parent_span_id
				`,
						[JSON.stringify(rows.map((r) => [r.trace_id, r.span_id]))],
					)
					const toolCounts = new Map(
						toolCountRows.map((r) => [r.parent_span_id, r.cnt]),
					)

					return rows.map((row): AiCallSummary => {
						const spanKey = `${row.trace_id}:${row.span_id}`
						const attrs = attrMap.get(spanKey)
						const get = (key: string) => attrs?.get(key) ?? null
						const first = (keys: readonly string[]) => firstAttr(attrs, keys)
						const firstNum = (keys: readonly string[]) =>
							firstAttrNumber(attrs, keys)

						const promptContent =
							first(AI_FIELD_KEYS.promptMessages) ?? first(AI_FIELD_KEYS.prompt)

						return {
							traceId: row.trace_id,
							spanId: row.span_id,
							operation: parseAiOperation(
								row.operation_name,
								get(AI_ATTR_MAP.genAiOperation),
							),
							service: row.service_name,
							functionId: first(AI_FIELD_KEYS.functionId),
							provider: first(AI_FIELD_KEYS.provider),
							model: first(AI_FIELD_KEYS.model),
							status: row.status === "error" ? "error" : "ok",
							startedAt: new Date(row.start_time_ms).toISOString(),
							durationMs: row.duration_ms,
							sessionId: first(AI_FIELD_KEYS.sessionId),
							userId: first(AI_FIELD_KEYS.userId),
							promptPreview: truncatePreview(promptContent),
							responsePreview: truncatePreview(
								first(AI_FIELD_KEYS.responseText),
							),
							finishReason: first(AI_FIELD_KEYS.finishReason),
							toolCallCount: toolCounts.get(row.span_id) ?? 0,
							usage: {
								inputTokens: firstNum(AI_FIELD_KEYS.inputTokens),
								outputTokens: firstNum(AI_FIELD_KEYS.outputTokens),
								totalTokens: firstNum(AI_FIELD_KEYS.totalTokens),
								cachedInputTokens: firstNum(AI_FIELD_KEYS.cachedInputTokens),
								reasoningTokens: firstNum(AI_FIELD_KEYS.reasoningTokens),
							},
						}
					})
				})
			},
		)

		const getAiCall = Effect.fn("motel/TelemetryStore.getAiCall")(function* (
			spanId: string,
		) {
			return yield* Effect.gen(function* () {
				const row =
					(yield* queryRows<SpanRow>(
						`SELECT * FROM spans AS s WHERE s.span_id = ? AND ${aiCallPredicate} LIMIT 1`,
						[spanId],
					))[0] ?? null
				if (!row) return null

				// Load all attributes for this span
				const attrRows = yield* queryRows<{
					key: string
					value: string
				}>(
					`SELECT key, value FROM span_attributes WHERE trace_id = ? AND span_id = ?`,
					[row.trace_id, row.span_id],
				)
				const attrs = new Map(attrRows.map((r) => [r.key, r.value]))
				const get = (key: string) => attrs.get(key) ?? null
				const first = (keys: readonly string[]) => firstAttr(attrs, keys)
				const firstNum = (keys: readonly string[]) =>
					firstAttrNumber(attrs, keys)

				// Load tool call child spans
				const toolCallRows = yield* queryRows<SpanRow>(
					`
					SELECT span_id, operation_name, duration_ms, status, attributes_json
					FROM spans
					WHERE trace_id = ? AND parent_span_id = ? AND (
						operation_name LIKE 'ai.toolCall%'
						OR EXISTS (
							SELECT 1 FROM span_attributes AS toolop
							WHERE toolop.trace_id = spans.trace_id AND toolop.span_id = spans.span_id
							AND toolop.key = '${AI_ATTR_MAP.genAiOperation}' AND toolop.value = 'execute_tool'
						)
					)
					ORDER BY start_time_ms ASC
				`,
					[row.trace_id, row.span_id],
				)

				const toolCalls = toolCallRows.map((tc) => {
					let tcAttrs: Record<string, string>
					try {
						tcAttrs = JSON.parse(tc.attributes_json) as Record<string, string>
					} catch {
						tcAttrs = EMPTY_RECORD
					}
					return {
						name:
							tcAttrs["ai.toolCall.name"] ??
							tcAttrs[AI_ATTR_MAP.genAiToolName] ??
							tc.operation_name,
						spanId: tc.span_id,
						status:
							tc.status === "error" ? ("error" as const) : ("ok" as const),
						durationMs: tc.duration_ms,
					}
				})

				// Load correlated logs
				const logRows = yield* queryRows<LogRow>(
					`SELECT * FROM logs WHERE span_id = ? ORDER BY timestamp_ms ASC`,
					[row.span_id],
				)
				const logs = logRows.map(parseLogRow)

				// Parse prompt - try as JSON first for structured display
				const promptRaw =
					first(AI_FIELD_KEYS.promptMessages) ?? first(AI_FIELD_KEYS.prompt)
				let promptMessages: unknown = null
				if (promptRaw) {
					try {
						promptMessages = JSON.parse(promptRaw)
					} catch {
						promptMessages = promptRaw
					}
				}

				// Parse tools
				const toolsRaw = first(AI_FIELD_KEYS.tools)
				let toolsAvailable: unknown = null
				if (toolsRaw) {
					try {
						toolsAvailable = JSON.parse(toolsRaw)
					} catch {
						toolsAvailable = toolsRaw
					}
				}

				// Parse provider metadata
				const providerMetaRaw = first(AI_FIELD_KEYS.providerMetadata)
				let providerMetadata: unknown = null
				if (providerMetaRaw) {
					try {
						providerMetadata = JSON.parse(providerMetaRaw)
					} catch {
						providerMetadata = providerMetaRaw
					}
				}

				return {
					traceId: row.trace_id,
					spanId: row.span_id,
					operation: parseAiOperation(
						row.operation_name,
						get(AI_ATTR_MAP.genAiOperation),
					),
					service: row.service_name,
					functionId: first(AI_FIELD_KEYS.functionId),
					provider: first(AI_FIELD_KEYS.provider),
					model: first(AI_FIELD_KEYS.model),
					status: row.status === "error" ? ("error" as const) : ("ok" as const),
					startedAt: new Date(row.start_time_ms).toISOString(),
					durationMs: row.duration_ms,
					sessionId: first(AI_FIELD_KEYS.sessionId),
					userId: first(AI_FIELD_KEYS.userId),
					finishReason: first(AI_FIELD_KEYS.finishReason),
					promptMessages,
					responseText: first(AI_FIELD_KEYS.responseText),
					toolCalls,
					toolsAvailable,
					providerMetadata,
					usage: {
						inputTokens: firstNum(AI_FIELD_KEYS.inputTokens),
						outputTokens: firstNum(AI_FIELD_KEYS.outputTokens),
						totalTokens: firstNum(AI_FIELD_KEYS.totalTokens),
						cachedInputTokens: firstNum(AI_FIELD_KEYS.cachedInputTokens),
						reasoningTokens: firstNum(AI_FIELD_KEYS.reasoningTokens),
					},
					timing: {
						msToFirstChunk: firstNum(AI_FIELD_KEYS.msToFirstChunk),
						msToFinish: firstNum(AI_FIELD_KEYS.msToFinish),
						avgOutputTokensPerSecond: firstNum(
							AI_FIELD_KEYS.avgOutputTokensPerSecond,
						),
					},
					logs,
				} satisfies AiCallDetail
			})
		})

		const aiCallStats = Effect.fn("motel/TelemetryStore.aiCallStats")(
			function* (input: AiCallStatsSearch) {
				const cutoff =
					(yield* Clock.currentTimeMillis) -
					(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) *
						60 *
						1000
				const limit = input.limit ?? 20

				return yield* Effect.gen(function* () {
					const { source, clauses, params } = buildAiWhereClauses(
						input,
						cutoff,
						{ hasAiIndex, hasAttrFts: readiness.aiText },
					)

					// For status groupBy, we can do it purely from the spans table
					if (input.groupBy === "status") {
						const rows = yield* queryRows<{
							grp: string
							count: number
							avg_dur: number
						}>(
							`
						SELECT s.status AS grp, COUNT(*) AS count, AVG(s.duration_ms) AS avg_dur
						FROM ${source}
						WHERE ${clauses.join(" AND ")}
						GROUP BY s.status
						ORDER BY count DESC
						LIMIT ?
					`,
							[...params, limit],
						)

						if (input.agg === "count")
							return rows.map((r) => ({
								group: r.grp,
								value: r.count,
								count: r.count,
							}))
						if (input.agg === "avg_duration")
							return rows.map((r) => ({
								group: r.grp,
								value: r.avg_dur,
								count: r.count,
							}))
					}

					// For attribute-based groupBy, resolve the first present
					// candidate key per span through correlated subqueries.
					const groupByKeys =
						input.groupBy === "provider"
							? AI_FIELD_KEYS.provider
							: input.groupBy === "model"
								? AI_FIELD_KEYS.model
								: input.groupBy === "functionId"
									? AI_FIELD_KEYS.functionId
									: input.groupBy === "sessionId"
										? AI_FIELD_KEYS.sessionId
										: null

					if (!groupByKeys) return []

					// First get the matching spans with their group values
					const rows = yield* queryRows<{
						grp: string
						span_id: string
						duration_ms: number
						status: string
					}>(
						`
					SELECT
						${firstAttrSql(groupByKeys)} AS grp,
						s.span_id,
						s.duration_ms,
						s.status
					FROM ${source}
					WHERE ${clauses.join(" AND ")}
				`,
						params,
					)

					// Group and aggregate in JS (need p95 and token aggregation)
					const groups = new Map<
						string,
						{ durations: number[]; count: number; spanIds: string[] }
					>()
					for (const row of rows) {
						const bucket = groups.get(row.grp) ?? {
							durations: [],
							count: 0,
							spanIds: [],
						}
						bucket.durations.push(row.duration_ms)
						bucket.count++
						bucket.spanIds.push(row.span_id)
						groups.set(row.grp, bucket)
					}

					// For token aggregations, batch-load the candidate keys and
					// take the first present key per span.
					if (
						input.agg === "total_input_tokens" ||
						input.agg === "total_output_tokens"
					) {
						const tokenKeys =
							input.agg === "total_input_tokens"
								? AI_FIELD_KEYS.inputTokens
								: AI_FIELD_KEYS.outputTokens
						const allSpanIds = [...groups.values()].flatMap((b) => b.spanIds)
						if (allSpanIds.length > 0) {
							const tokenRows = yield* queryRows<{
								span_id: string
								key: string
								tokens: number
							}>(
								`
							SELECT span_id, key, CAST(value AS REAL) AS tokens
							FROM span_attributes
							WHERE key IN ${jsonValues} AND span_id IN ${jsonValues}
						`,
								[JSON.stringify(tokenKeys), JSON.stringify(allSpanIds)],
							)

							const tokensBySpan = new Map<string, Map<string, number>>()
							for (const row of tokenRows) {
								const values = tokensBySpan.get(row.span_id) ?? new Map()
								values.set(row.key, row.tokens)
								tokensBySpan.set(row.span_id, values)
							}

							return [...groups.entries()]
								.map(([group, bucket]) => {
									const total = bucket.spanIds.reduce(
										(sum, sid) =>
											sum + firstToken(tokensBySpan.get(sid), tokenKeys),
										0,
									)
									return { group, value: total, count: bucket.count }
								})
								.sort((a, b) => b.value - a.value)
								.slice(0, limit)
						}
					}

					return [...groups.entries()]
						.map(([group, bucket]) => {
							const value =
								input.agg === "count"
									? bucket.count
									: input.agg === "avg_duration"
										? bucket.durations.reduce((s, d) => s + d, 0) /
											Math.max(1, bucket.count)
										: input.agg === "p95_duration"
											? percentile(bucket.durations, 0.95)
											: bucket.count
							return { group, value, count: bucket.count }
						})
						.sort((a, b) => b.value - a.value)
						.slice(0, limit)
				})
			},
		)

		const toStoreBackend = (error: unknown): StoreBackend =>
			error instanceof StoreBackend
				? error
				: new StoreBackend({
						message: error instanceof Error ? error.message : String(error),
					})
		const wrapReader = <A, E, R>(
			effect: Effect.Effect<A, E, R>,
		): Effect.Effect<A, StoreBackend, R> =>
			effect.pipe(Effect.mapError(toStoreBackend))
		const wrapReaderMethod =
			<Args extends readonly unknown[], A, E, R>(
				method: (...args: Args) => Effect.Effect<A, E, R>,
			) =>
			(...args: Args): Effect.Effect<A, StoreBackend, R> =>
				wrapReader(method(...args))
		const wrapIngestMethod =
			<Args extends readonly unknown[], A, E, R>(
				method: (...args: Args) => Effect.Effect<A, E, R>,
			) =>
			(...args: Args): Effect.Effect<A, StoreOverBound | StoreBackend, R> =>
				method(...args).pipe(
					Effect.mapError((error): StoreOverBound | StoreBackend =>
						error instanceof StoreOverBound ? error : toStoreBackend(error),
					),
				)

		return TelemetryStore.of({
			ingestTraces: wrapIngestMethod(ingestTraces),
			ingestLogs: wrapIngestMethod(ingestLogs),
			listServices: wrapReader(listServices),
			listRecentTraces: wrapReaderMethod(listRecentTraces),
			listTraceSummaries: wrapReaderMethod(listTraceSummaries),
			searchTraces: wrapReaderMethod(searchTraces),
			searchTraceSummaries: wrapReaderMethod(searchTraceSummaries),
			traceStats: wrapReaderMethod(traceStats),
			getTrace: wrapReaderMethod(getTrace),
			getSpan: wrapReaderMethod(getSpan),
			listTraceSpans: wrapReaderMethod(listTraceSpans),
			searchSpans: wrapReaderMethod(searchSpans),
			searchLogs: wrapReaderMethod(searchLogs),
			logStats: wrapReaderMethod(logStats),
			listFacets: wrapReaderMethod(listFacets),
			listRecentLogs: wrapReaderMethod(listRecentLogs),
			listTraceLogs: wrapReaderMethod(listTraceLogs),
			searchAiCalls: wrapReaderMethod(searchAiCalls),
			getAiCall: wrapReaderMethod(getAiCall),
			aiCallStats: wrapReaderMethod(aiCallStats),
			runRetentionNow: Effect.asVoid(cleanupExpired()),
			makeRoom: makeRoom(),
			holdSizeBound: holdSizeBound(),
			checkWritable,
		})
	})

/** Compatibility factory for callers constructing a writer/query-capable store layer. */
export const makeTelemetryStoreLayer = (opts: TelemetryStoreOptions) =>
	Layer.effect(TelemetryStore, makeTelemetryStoreEffect(opts)).pipe(
		Layer.provide(BunFileSystem.layer),
		Layer.provide(Reactivity.layer),
	)

/**
 * Default writer runtime used by tests and direct store consumers.
 */
export const TelemetryStoreLive = makeTelemetryStoreLayer({
	readonly: false,
	runRetention: true,
})

/**
 * The ingest worker's writer. It is the managed daemon's sole owner of
 * schema migrations, FTS backfill, retention, and page reclamation.
 */
export const TelemetryStoreWorkerLive = TelemetryStoreLive

const fileIdentity = (path: string): string | null => {
	try {
		const stat = statSync(path)
		return `${stat.dev}:${stat.ino}`
	} catch {
		return null
	}
}

/**
 * Read-only instance for query-only processes (currently the TUI and
 * HTTP query handlers). Skips every DDL/DML statement at startup so
 * the connection can be opened while a writer is mid-transaction
 * without racing for the write lock. Provided as TelemetryStoreReadonly
 * — a distinct service identifier so it can coexist with the writer
 * TelemetryStore in the same runtime.
 *
 * Follows the file: once the database at the configured path is replaced
 * (`motel reset`), the next call reopens it. A connection left on the
 * deleted file fails with "disk I/O error" and pins its disk space until
 * the process exits.
 */
export const TelemetryStoreReadonlyLive = Layer.effect(
	TelemetryStoreReadonly,
	Effect.gen(function* () {
		const layer = Layer.effect(
			TelemetryStoreReadonly,
			makeTelemetryStoreEffect({ readonly: true, runRetention: false }),
		).pipe(Layer.provide(BunFileSystem.layer), Layer.provide(Reactivity.layer))
		const open = Effect.gen(function* () {
			const identity = fileIdentity(config.otel.databasePath)
			const scope = yield* Scope.make()
			const memoMap = yield* Layer.makeMemoMap
			const context = yield* Layer.buildWithMemoMap(layer, memoMap, scope).pipe(
				Effect.onError((cause) => Scope.close(scope, Exit.failCause(cause))),
			)
			return {
				identity,
				scope,
				store: Context.get(context, TelemetryStoreReadonly),
			}
		})

		let current = yield* open
		yield* Effect.addFinalizer(() => Scope.close(current.scope, Exit.void))
		const reopenLock = yield* Semaphore.make(1)

		const isCurrent = () => {
			const identity = fileIdentity(config.otel.databasePath)
			return identity === null || identity === current.identity
		}
		const currentStore = Effect.suspend(() =>
			isCurrent()
				? Effect.succeed(current.store)
				: reopenLock.withPermits(1)(
						Effect.suspend(() => {
							if (isCurrent()) return Effect.succeed(current.store)
							return Effect.gen(function* () {
								const previous = current
								current = yield* open
								yield* Scope.close(previous.scope, Exit.void)
								return current.store
							})
						}),
					),
		)

		type Store = TelemetryStoreReadonly["Service"]
		const delegate = (key: keyof Store): unknown => {
			if (Effect.isEffect(current.store[key])) {
				return Effect.flatMap(
					currentStore,
					(store) => store[key] as Effect.Effect<unknown, unknown>,
				)
			}
			return (...args: ReadonlyArray<unknown>) =>
				Effect.flatMap(currentStore, (store) =>
					(
						store[key] as (
							...args: ReadonlyArray<unknown>
						) => Effect.Effect<unknown, unknown>
					)(...args),
				)
		}
		return TelemetryStoreReadonly.of(
			Object.fromEntries(
				(Object.keys(current.store) as Array<keyof Store>).map((key) => [
					key,
					delegate(key),
				]),
			) as unknown as Store,
		)
	}),
).pipe(Layer.provide(BunFileSystem.layer), Layer.provide(Reactivity.layer))

export const queryWorkerBootstrapSchedule = Schedule.spaced("50 millis").pipe(
	Schedule.upTo({ duration: START_TIMEOUT_MS }),
)

/** Query-worker reader that waits for the sole writer to finish schema bootstrap. */
export const TelemetryStoreQueryWorkerLive = Layer.effect(
	TelemetryStoreReadonly,
	makeTelemetryStoreEffect({ readonly: true, runRetention: false }).pipe(
		Effect.map((store) => TelemetryStoreReadonly.of(store)),
		Effect.retry(queryWorkerBootstrapSchedule),
	),
).pipe(Layer.provide(BunFileSystem.layer), Layer.provide(Reactivity.layer))
