import {
	AI_ATTR_MAP,
	AI_FIELD_KEYS,
	AI_FTS_KEYS,
	AI_TEXT_SEARCH_KEYS,
	GEN_AI_MARKER_KEYS,
} from "../../domain.js"
import { jsonValues } from "./rowParsing.ts"
import type { AiCallSearch, AiCallStatsSearch } from "./rowTypes.ts"
import { toFtsMatchQuery } from "./sqlFragments.ts"

export const parseAiOperation = (
	operationName: string,
	genAiOperation?: string | null,
): string => {
	if (operationName.startsWith("ai.")) {
		const parts = operationName.replace(/^ai\./, "").split(".")
		return parts[0] ?? operationName
	}
	return genAiOperation ?? operationName
}

export const GEN_AI_MARKER_IN = GEN_AI_MARKER_KEYS.map(
	(key) => `'${key}'`,
).join(", ")

export const AI_ALL_FIELD_KEYS = [
	...new Set([
		...Object.values(AI_FIELD_KEYS).flat(),
		AI_ATTR_MAP.genAiOperation,
	]),
]

/** First non-null attribute value across a field's candidate keys for span `s`. */
export const firstAttrSql = (keys: readonly string[]) => {
	const parts = keys.map(
		(key) =>
			`(SELECT value FROM span_attributes AS a WHERE a.trace_id = s.trace_id AND a.span_id = s.span_id AND a.key = '${key}' LIMIT 1)`,
	)
	return `COALESCE(${parts.join(", ")}, 'unknown')`
}

/** First present value across a field's candidate keys. */
export const firstPresent = <T>(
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

export const firstAttr = (
	attrs: ReadonlyMap<string, string> | undefined,
	keys: readonly string[],
): string | null => firstPresent(attrs, keys)

export const firstAttrNumber = (
	attrs: ReadonlyMap<string, string> | undefined,
	keys: readonly string[],
): number | null => {
	const value = firstPresent(attrs, keys)
	return value != null ? Number(value) : null
}

export const firstToken = (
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
export const aiSpanSourceFor = (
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
export const aiCallPredicate = `(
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

export interface AiFilterFragment {
	readonly clauses: readonly string[]
	readonly params: ReadonlyArray<string | number>
}

export const aiOperationFilter = (operation: string): AiFilterFragment => ({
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

export const aiAttributeFilters = (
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

export const buildAiWhereClauses = (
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
