import { Cause, Effect, Exit } from "effect"
import type { SqlClient } from "effect/sql/SqlClient"
import { AI_FTS_KEYS } from "../../Domain.js"
import { StoreInternals } from "./Internals.ts"

export const SEARCH_INDEX_MARKER = `keys:${AI_FTS_KEYS.join("|")}`

export const queryFirstRow = <Row extends object>(
	client: SqlClient,
	sql: string,
	params: ReadonlyArray<unknown> = [],
) =>
	Effect.gen(function* () {
		return yield* client.unsafe<Row>(sql, params).pipe(
			Effect.map((rows) => rows[0] ?? null),
			Effect.catch(() => Effect.succeed(null)),
		)
	})
export const readSearchMarkerWithLikeFallback = (
	client: SqlClient,
	key: string,
) =>
	Effect.gen(function* () {
		return yield* queryFirstRow<{ value: string }>(
			client,
			`SELECT value FROM motel_maintenance WHERE key = ?`,
			[key],
		).pipe(Effect.map((row) => row?.value ?? null))
	})
export const writeSearchMarker = (
	client: SqlClient,
	key: string,
	value: string,
) =>
	Effect.gen(function* () {
		return yield* client
			.unsafe(
				`INSERT INTO motel_maintenance(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
				[key, value],
			)
			.pipe(Effect.ignore)
	})
export interface SearchIndex {
	readonly table: string
	readonly content: string
	readonly markerKey: string
	readonly readinessKey: "spanOperation" | "logBody"
	readonly statements: ReadonlyArray<string>
}

export const SEARCH_INDEXES: ReadonlyArray<SearchIndex> = [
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

export type SearchIndexLayout = "missing" | "legacy" | "rowid"

export const searchIndexLayout = (client: SqlClient, index: SearchIndex) =>
	Effect.gen(function* () {
		return yield* queryFirstRow<{ sql: string | null }>(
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
	})
export const rebuildSearchIndex = (client: SqlClient, index: SearchIndex) =>
	Effect.gen(function* () {
		yield* client.unsafe(
			`INSERT INTO ${index.table}(${index.table}) VALUES ('rebuild')`,
		)
		yield* writeSearchMarker(client, index.markerKey, "complete")
	})

export const migrateSearchIndex = (client: SqlClient, index: SearchIndex) =>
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

export interface SearchReadiness {
	spanOperation: boolean
	logBody: boolean
	aiText: boolean
}

export const initializeSearchIndexes = (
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
				if (
					(yield* readSearchMarkerWithLikeFallback(client, index.markerKey)) ===
					"complete"
				) {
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

export const backfillAttrFtsBatch = Effect.gen(function* () {
	const { sqlClient, queryRows, execute, readiness, readMarker } =
		yield* StoreInternals
	const keyList = AI_FTS_KEYS.map((k) => `'${k.replace(/'/g, "''")}'`).join(
		", ",
	)
	const markerValue = yield* readMarker("span_attr_fts_v1")
	if (markerValue === SEARCH_INDEX_MARKER) {
		readiness.aiText = true
		return false
	}
	const cursorMarker =
		markerValue != null && /^\d+:\d+$/.test(markerValue) ? markerValue : null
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
			[SEARCH_INDEX_MARKER],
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

export const backfillAttrFts: Effect.Effect<void, never, StoreInternals> =
	Effect.suspend(() =>
		Effect.flatMap(backfillAttrFtsBatch, (pending) =>
			pending
				? Effect.andThen(Effect.sleep("100 millis"), backfillAttrFts)
				: Effect.void,
		),
	)
