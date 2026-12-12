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
