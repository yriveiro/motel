import { TRACE_SUMMARY_SELECT_SQL } from "./rowParsing.ts"

export const percentile = (values: readonly number[], ratio: number) => {
	if (values.length === 0) return 0
	const sorted = [...values].sort((left, right) => left - right)
	const index = Math.min(
		sorted.length - 1,
		Math.max(0, Math.ceil(sorted.length * ratio) - 1),
	)
	return sorted[index] ?? 0
}

export const tokenizeFts = (value: string) =>
	value.match(/[A-Za-z0-9_]+/g)?.filter((token) => token.length > 1) ?? []

export const toFtsMatchQuery = (value: string) => {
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

export const buildExactAttributeMatchSubquery = (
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

export const buildContainsAttributeMatchSubquery = (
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

export const insertSpanSql = `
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

export const insertLogSql = `
	INSERT INTO logs (
		trace_id, span_id, service_name, scope_name, severity_text, timestamp_ms, body, attributes_json, resource_json
	) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`

export const upsertTraceSummarySql = `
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
