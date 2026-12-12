import {
	type LogItem,
	parseSpanId,
	parseTraceId,
	type SpanId,
	type SpanItem,
	type TraceId,
	type TraceItem,
	type TraceSpanEvent,
	type TraceSummaryItem,
} from "../../domain.js"
import { stringifyValue } from "../../otlp.js"
import type {
	InternalTraceSpanItem,
	LogRow,
	SpanRow,
	TraceSummaryRow,
} from "./rowTypes.ts"

export const isSpanRunning = (startTimeMs: number, endTimeMs: number) =>
	endTimeMs <= 0 || endTimeMs < startTimeMs

/**
 * The columns compared to decide whether an exporter resent an export we
 * already stored. `duration_ms` is derived from the two timestamps.
 */
export const storedSpanColumns = [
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
export const sameStoredSpan = (
	stored: Record<string, unknown>,
	values: ReadonlyArray<string | number | null>,
) =>
	storedSpanColumns.every((column, index) => {
		const value = stored[column]
		return (typeof value === "bigint" ? Number(value) : value) === values[index]
	})

/** List-valued inputs bind as one JSON array, not one placeholder per value. */
export const jsonValues = "(SELECT value FROM json_each(?))"
export const jsonPairs =
	"(SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?))"

export const liveDurationMs = (
	startTimeMs: number,
	endTimeMs: number,
	isRunning: boolean,
) => Math.max(0, (isRunning ? Date.now() : endTimeMs) - startTimeMs)

export const parseSummaryRow = (row: TraceSummaryRow): TraceSummaryItem => ({
	isRunning: row.active_span_count > 0,
	traceId: parseTraceId(row.trace_id),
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
export const FACET_VALUE_MAX_LEN = 512
export const ATTRIBUTE_KEY_SAMPLE_TRACES = 500

export const TRACE_SUMMARY_SELECT_SQL = `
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
export const RECORD_PARSE_CACHE_MAX_VALUE_LEN = 1024
export const RECORD_PARSE_CACHE_LIMIT = 256
export const recordParseCache = new Map<string, Record<string, string>>()
export const EMPTY_RECORD: Record<string, string> = {}

export const parseRecord = (value: string): Record<string, string> => {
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

export const parseEvents = (value: string): readonly TraceSpanEvent[] => {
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

export const parseSpanRow = (row: SpanRow): InternalTraceSpanItem => {
	const isRunning = isSpanRunning(row.start_time_ms, row.end_time_ms)
	return {
		spanId: parseSpanId(row.span_id),
		parentSpanId:
			row.parent_span_id === null ? null : parseSpanId(row.parent_span_id),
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

export const parseLogRow = (row: LogRow): LogItem => ({
	id: String(row.id),
	timestamp: new Date(row.timestamp_ms),
	serviceName: row.service_name,
	severityText: row.severity_text,
	body: row.body,
	traceId: row.trace_id === null ? null : parseTraceId(row.trace_id),
	spanId: row.span_id === null ? null : parseSpanId(row.span_id),
	scopeName: row.scope_name,
	attributes: {
		...parseRecord(row.resource_json),
		...parseRecord(row.attributes_json),
	},
})

export const orderTraceSpans = (spans: readonly InternalTraceSpanItem[]) => {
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

export const buildTrace = (
	traceId: TraceId,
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
			spanId: parseSpanId(missingParentId),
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

export const buildSpanItems = (
	traceId: TraceId,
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

export const buildSpanItem = (
	traceId: TraceId,
	spanRows: readonly SpanRow[],
	spanId: SpanId,
): SpanItem | null =>
	buildSpanItems(traceId, spanRows).find(
		(item) => item.span.spanId === spanId,
	) ?? null

export const matchesAttributes = (
	attributes: Readonly<Record<string, string>>,
	filters: Readonly<Record<string, string>> | undefined,
) =>
	!filters ||
	Object.entries(filters).every(([key, value]) => attributes[key] === value)

export const matchesAttributeContains = (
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
