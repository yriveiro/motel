import { Clock, Effect } from "effect"
import { config } from "../../config.js"
import {
	AI_ATTR_MAP,
	AI_FIELD_KEYS,
	parseSpanId,
	parseTraceId,
	truncatePreview,
} from "../../domain.js"
import type { AiCallDetail, AiCallSummary } from "../../domain.ts"
import {
	AI_ALL_FIELD_KEYS,
	aiAttributeFilters,
	aiCallPredicate,
	aiOperationFilter,
	aiSpanSourceFor,
	buildAiWhereClauses,
	firstAttr,
	firstAttrNumber,
	firstAttrSql,
	firstToken,
	parseAiOperation,
} from "./aiExtract.ts"
import { StoreInternals } from "./internals.ts"
import type {
	AiCallSearch,
	AiCallStatsSearch,
	LogRow,
	SpanRow,
} from "./rowTypes.ts"
import { percentile, toFtsMatchQuery } from "./searchClauses.ts"
import {
	EMPTY_RECORD,
	jsonPairs,
	jsonValues,
	parseLogRow,
	parseRecord,
} from "./storedRows.ts"

// ---------------------------------------------------------------------------
// AI Call queries
// ---------------------------------------------------------------------------

/** Load attribute values for a set of spans by key */
export const loadSpanAttrValues = (
	spans: ReadonlyArray<{ trace_id: string; span_id: string }>,
	keys: readonly string[],
) =>
	Effect.gen(function* () {
		const { queryRows } = yield* StoreInternals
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

export const searchAiCalls = Effect.fn("motel/TelemetryStore.searchAiCalls")(
	function* (input: AiCallSearch) {
		const { queryRows, readiness, hasAiIndex } = yield* StoreInternals
		const cutoff =
			(yield* Clock.currentTimeMillis) -
			(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
		const limit = input.limit ?? 20

		return yield* Effect.gen(function* () {
			const { source, clauses, params } = buildAiWhereClauses(input, cutoff, {
				hasAiIndex,
				hasAttrFts: readiness.aiText,
			})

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
					traceId: parseTraceId(row.trace_id),
					spanId: parseSpanId(row.span_id),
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
					responsePreview: truncatePreview(first(AI_FIELD_KEYS.responseText)),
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

export const getAiCall = Effect.fn("motel/TelemetryStore.getAiCall")(function* (
	spanId: string,
) {
	const { queryRows } = yield* StoreInternals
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
		const firstNum = (keys: readonly string[]) => firstAttrNumber(attrs, keys)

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
				spanId: tc.span_id === null ? null : parseSpanId(tc.span_id),
				status: tc.status === "error" ? ("error" as const) : ("ok" as const),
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
			traceId: parseTraceId(row.trace_id),
			spanId: parseSpanId(row.span_id),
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

export const aiCallStats = Effect.fn("motel/TelemetryStore.aiCallStats")(
	function* (input: AiCallStatsSearch) {
		const { queryRows, readiness, hasAiIndex } = yield* StoreInternals
		const cutoff =
			(yield* Clock.currentTimeMillis) -
			(input.lookbackMinutes ?? config.otel.traceLookbackMinutes) * 60 * 1000
		const limit = input.limit ?? 20

		return yield* Effect.gen(function* () {
			const { source, clauses, params } = buildAiWhereClauses(input, cutoff, {
				hasAiIndex,
				hasAttrFts: readiness.aiText,
			})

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
