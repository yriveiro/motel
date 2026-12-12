import { Clock, Effect } from "effect"
import { config } from "../../config.js"
import type {
	FacetItem,
	SpanId,
	SpanItem,
	TraceId,
	TraceItem,
} from "../../domain.js"
import { parseTraceId } from "../../domain.js"
import {
	aiCallPredicate,
	aiOperationFilter,
	aiSpanSourceFor,
	buildAiWhereClauses,
	firstAttr,
	firstAttrNumber,
} from "./aiExtract.ts"
import { StoreInternals } from "./internals.ts"
import {
	ATTRIBUTE_KEY_SAMPLE_TRACES,
	buildSpanItem,
	buildSpanItems,
	buildTrace,
	FACET_VALUE_MAX_LEN,
	jsonPairs,
	jsonValues,
	matchesAttributeContains,
	matchesAttributes,
	parseLogRow,
	parseSpanRow,
	parseSummaryRow,
	TRACE_SUMMARY_SELECT_SQL,
} from "./rowParsing.ts"
import type {
	AiCallStatsSearch,
	FacetSearch,
	LogRow,
	LogSearch,
	LogStatsSearch,
	SpanRow,
	SpanSearch,
	TraceListOptions,
	TraceSearch,
	TraceStatsSearch,
	TraceSummaryRow,
} from "./rowTypes.ts"
import {
	buildContainsAttributeMatchSubquery,
	buildExactAttributeMatchSubquery,
	listServicesSql,
	percentile,
	toFtsMatchQuery,
} from "./sqlFragments.ts"

export const listServices = Effect.fn("motel/TelemetryStore.listServices")(
	function* () {
		const { queryRows } = yield* StoreInternals
		const cutoff =
			(yield* Clock.currentTimeMillis) -
			config.otel.traceLookbackMinutes * 60 * 1000
		// Discover recent activity from span rows, not trace starts: a
		// long-running trace can emit a current child after its root ages
		// outside the lookback window.
		const rows = yield* queryRows<{ service_name: string }>(listServicesSql(), [
			cutoff,
			cutoff,
		])
		const services = rows.map((row) => row.service_name)
		yield* Effect.annotateCurrentSpan("trace.service_count", services.length)
		return services
	},
)()

export const loadTracesByIds = (traceIds: readonly string[]) =>
	Effect.gen(function* () {
		const { queryRows } = yield* StoreInternals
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
			.map((group) => buildTrace(parseTraceId(group[0]!.trace_id), group))
	})

export const listRecentTraces = Effect.fn(
	"motel/TelemetryStore.listRecentTraces",
)(function* (
	serviceName: string | null,
	options?: {
		readonly lookbackMinutes?: number
		readonly limit?: number
	},
) {
	yield* Effect.annotateCurrentSpan("trace.service_name", serviceName ?? "all")
	const summaries = yield* listTraceSummaries(serviceName, options)
	const traces = yield* loadTracesByIds(
		summaries.map((summary) => summary.traceId),
	)
	yield* Effect.annotateCurrentSpan("trace.result_count", traces.length)
	return traces
})

export const listTraceSummaries = Effect.fn(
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
	const { queryRows } = yield* StoreInternals
	yield* Effect.annotateCurrentSpan("trace.service_name", serviceName ?? "all")
	const cutoff =
		(yield* Clock.currentTimeMillis) -
		(options?.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
	const limit = options?.limit ?? config.otel.traceFetchLimit

	const clauses = ["started_at_ms >= ?"]
	const params: Array<string | number> = [cutoff]

	if (serviceName) {
		clauses.push("service_name = ?")
		params.push(serviceName)
	}

	if (options?.cursorStartedAtMs != null && options.cursorTraceId) {
		clauses.push("(started_at_ms < ? OR (started_at_ms = ? AND trace_id < ?))")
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

export const searchTraceSummaries = Effect.fn(
	"motel/TelemetryStore.searchTraceSummaries",
)(function* (input: TraceSearch) {
	const { queryRows, readiness, refreshSearchReadiness } = yield* StoreInternals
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
		clauses.push("(started_at_ms < ? OR (started_at_ms = ? AND trace_id < ?))")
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

export const getTrace = Effect.fn("motel/TelemetryStore.getTrace")(function* (
	traceId: TraceId,
) {
	const { queryRows } = yield* StoreInternals
	yield* Effect.annotateCurrentSpan("trace.trace_id", traceId)
	const rows = yield* queryRows<SpanRow>(
		`SELECT * FROM spans WHERE trace_id = ? ORDER BY start_time_ms ASC`,
		[traceId],
	)
	return rows.length === 0 ? null : buildTrace(traceId, rows)
})

export const getSpan = Effect.fn("motel/TelemetryStore.getSpan")(function* (
	spanId: SpanId,
) {
	const { queryRows } = yield* StoreInternals
	yield* Effect.annotateCurrentSpan("trace.span_id", spanId)
	return yield* Effect.gen(function* () {
		// Fetch only the target span row (uses idx_spans_span_id)
		const spanRows = yield* queryRows<SpanRow>(
			`SELECT * FROM spans WHERE span_id = ? LIMIT 1`,
			[spanId],
		)
		const spanRow = spanRows[0] ?? null
		if (!spanRow) return null

		const traceId = parseTraceId(spanRow.trace_id)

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

export const listTraceSpans = Effect.fn("motel/TelemetryStore.listTraceSpans")(
	function* (traceId: TraceId) {
		const { queryRows } = yield* StoreInternals
		const rows = yield* queryRows<SpanRow>(
			`SELECT * FROM spans WHERE trace_id = ? ORDER BY start_time_ms ASC`,
			[traceId],
		)
		return rows.length === 0
			? ([] as readonly SpanItem[])
			: buildSpanItems(traceId, rows)
	},
)

export const searchSpans = Effect.fn("motel/TelemetryStore.searchSpans")(
	function* (input: SpanSearch) {
		const { queryRows, readiness, refreshSearchReadiness } =
			yield* StoreInternals
		const cutoff =
			(yield* Clock.currentTimeMillis) -
			(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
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

			const parentOperationNeedle = input.parentOperation?.toLowerCase() ?? null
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

			const keyOf = (traceId: string, spanId: string) => `${traceId}:${spanId}`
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
			for (const traceId of new Set(filteredLite.map((row) => row.trace_id))) {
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
					traceId: parseTraceId(row.trace_id),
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

export const searchTraces = Effect.fn("motel/TelemetryStore.searchTraces")(
	function* (input: TraceSearch) {
		const summaries = yield* searchTraceSummaries(input)
		return yield* loadTracesByIds(summaries.map((summary) => summary.traceId))
	},
)

export const searchLogs = Effect.fn("motel/TelemetryStore.searchLogs")(
	function* (input: LogSearch) {
		const { queryRows, readiness, refreshSearchReadiness } =
			yield* StoreInternals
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
	},
)

export const traceStats = Effect.fn("motel/TelemetryStore.traceStats")(
	function* (input: TraceStatsSearch) {
		const { queryRows } = yield* StoreInternals
		const cutoff =
			(yield* Clock.currentTimeMillis) -
			(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
		const limit = input.limit ?? 20
		const hasAttrFilters = Object.keys(input.attributeFilters ?? {}).length > 0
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
	},
)

export const logStats = Effect.fn("motel/TelemetryStore.logStats")(function* (
	input: LogStatsSearch,
) {
	const { queryRows } = yield* StoreInternals
	const now = yield* Clock.currentTimeMillis
	const limit = input.limit ?? 20
	const hasAttrFilters = Object.keys(input.attributeFilters ?? {}).length > 0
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

export const listRecentLogs = Effect.fn("motel/TelemetryStore.listRecentLogs")(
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

export const listFacets = Effect.fn("motel/TelemetryStore.listFacets")(
	function* (input: FacetSearch) {
		const { queryRows } = yield* StoreInternals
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
	},
)

export const listTraceLogs = Effect.fn("motel/TelemetryStore.listTraceLogs")(
	function* (traceId: TraceId) {
		yield* Effect.annotateCurrentSpan("log.trace_id", traceId)
		const logs = yield* searchLogs({
			traceId,
			limit: config.otel.logFetchLimit,
		})
		yield* Effect.annotateCurrentSpan("log.result_count", logs.length)
		return logs
	},
)
