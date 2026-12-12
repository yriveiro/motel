import { ByteSize, Context, Duration, Effect, Exit, Layer } from "effect"
import * as Semaphore from "effect/Semaphore"
import { SqlClient } from "effect/sql/SqlClient"
import type { SqlError } from "effect/sql/SqlError"
import { config } from "../../config.js"
import { WriterDiagnostics, type WriterEvent } from "./ingestReadiness.ts"
import {
	initializeSearchIndexes,
	queryFirstRow,
	readSearchMarker,
	SEARCH_INDEX_MARKER,
	SEARCH_INDEXES,
	type SearchReadiness,
	searchIndexLayout,
} from "./searchIndex.ts"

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
	readonly capabilities?: TelemetryStoreCapabilities
}

export interface TelemetryStoreCapabilities {
	readonly journalModeWAL: boolean
	readonly mmapSize: boolean
	readonly vacuum: "incremental" | "none"
	readonly walCheckpoint: boolean
	readonly startupPragmas: boolean
	readonly sizeProbe: boolean
}

export const bunTelemetryStoreCapabilities: TelemetryStoreCapabilities = {
	journalModeWAL: true,
	mmapSize: true,
	vacuum: "incremental",
	walCheckpoint: true,
	startupPragmas: true,
	sizeProbe: true,
}

export const neutralTelemetryStoreCapabilities: TelemetryStoreCapabilities = {
	journalModeWAL: false,
	mmapSize: false,
	vacuum: "none",
	walCheckpoint: false,
	startupPragmas: false,
	sizeProbe: false,
}

export const applyStartupPragmas = (
	client: SqlClient,
	capabilities: TelemetryStoreCapabilities,
	readonly: boolean,
) =>
	Effect.gen(function* () {
		if (!capabilities.startupPragmas) return
		if (readonly) {
			// Readonly connections skip schema init entirely — the schema
			// already exists (a writer created it) and any `CREATE TABLE IF
			// NOT EXISTS` / `PRAGMA journal_mode = WAL` statement would
			// attempt a write and fight the daemon for the write lock.
			// `query_only = 1` logically blocks any DML the app might
			// accidentally send; still bump cache + mmap since those are
			// safe and keep queries fast.
			yield* client.unsafe("PRAGMA query_only = 1")
			yield* client.unsafe("PRAGMA busy_timeout = 15000")
			yield* client.unsafe("PRAGMA cache_size = -65536")
			if (capabilities.mmapSize) {
				yield* client.unsafe("PRAGMA mmap_size = 268435456")
			}
			return
		}
		yield* client.unsafe("PRAGMA cache_size = -65536")
		if (capabilities.mmapSize) {
			yield* client.unsafe("PRAGMA mmap_size = 268435456")
		}
		// auto_vacuum is a header-level setting: it only takes effect on
		// an empty DB, or on the next VACUUM after a change. Setting it
		// here, BEFORE the first CREATE TABLE, is the only path that
		// makes incremental_vacuum work without a full VACUUM. For
		// existing DBs that predate this setting keep their current mode;
		// Motel never performs a surprise full-file VACUUM at startup.
		if (capabilities.vacuum === "incremental") {
			yield* client
				.unsafe("PRAGMA auto_vacuum = INCREMENTAL")
				.pipe(Effect.ignore)
		}
	})

export const walPragmas = (
	capabilities: TelemetryStoreCapabilities,
): ReadonlyArray<string> =>
	capabilities.journalModeWAL
		? [
				"PRAGMA journal_mode = WAL",
				"PRAGMA synchronous = NORMAL",
				"PRAGMA temp_store = MEMORY",
				"PRAGMA wal_autocheckpoint = 4000",
				"PRAGMA journal_size_limit = 134217728",
			]
		: []

export const maybeIncrementalVacuum = (
	client: SqlClient,
	capabilities: TelemetryStoreCapabilities,
	pages: number,
) =>
	capabilities.vacuum === "incremental"
		? client.unsafe(`PRAGMA incremental_vacuum(${pages})`).pipe(Effect.ignore)
		: Effect.void

export const maybeWalCheckpoint = (
	client: SqlClient,
	capabilities: TelemetryStoreCapabilities,
	mode: string,
) =>
	capabilities.walCheckpoint
		? client.unsafe(`PRAGMA wal_checkpoint(${mode})`).pipe(Effect.ignore)
		: Effect.void

export interface StoreInternals {
	readonly sqlClient: SqlClient
	readonly queryRows: <Row extends object>(
		sqlText: string,
		params?: ReadonlyArray<unknown>,
	) => Effect.Effect<ReadonlyArray<Row>, SqlError>
	readonly execute: (
		sqlText: string,
		params?: ReadonlyArray<unknown>,
	) => Effect.Effect<ReadonlyArray<Record<string, unknown>>, SqlError>
	readonly checkWritable: Effect.Effect<void, SqlError>
	readonly scalarNumber: (
		sqlText: string,
		key: string,
	) => Effect.Effect<number, SqlError>
	readonly changes: () => Effect.Effect<number, SqlError>
	readonly lastInsertRowid: () => Effect.Effect<number, SqlError>
	readonly dbGate: Semaphore.Semaphore
	readonly readiness: SearchReadiness
	readonly refreshSearchReadiness: Effect.Effect<void, never>
	readonly readMarker: (key: string) => Effect.Effect<string | null, never>
	readonly observeMaintenance: <A, E, R>(
		operation: string,
		effect: Effect.Effect<A, E, R>,
	) => Effect.Effect<A, E, R>
	readonly maxDbSizeBytes: number
	readonly maxSpans: number
	readonly retentionPassBudgetMs: number
	readonly lowWaterBytes: number
	readonly evictStartBytes: number
	readonly hasAiIndex: boolean
	readonly opts: TelemetryStoreOptions
	readonly capabilities: TelemetryStoreCapabilities
	readonly databasePath: string
}

export const StoreInternals = Context.Service<StoreInternals>(
	"motel/StoreInternals",
)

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

const buildStoreInternals = (opts: TelemetryStoreOptions) =>
	Effect.gen(function* () {
		const capabilities = opts.capabilities ?? neutralTelemetryStoreCapabilities
		const databasePath = opts.databasePath ?? config.otel.databasePath
		const sqlClient = yield* SqlClient
		yield* applyStartupPragmas(sqlClient, capabilities, opts.readonly)
		if (!opts.readonly) {
			const ddl = [
				...walPragmas(capabilities),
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

		const observeMaintenance = makeObserveMaintenance(yield* WriterDiagnostics)

		return {
			sqlClient,
			queryRows,
			execute,
			checkWritable,
			scalarNumber,
			changes,
			lastInsertRowid,
			dbGate,
			readiness,
			refreshSearchReadiness,
			readMarker,
			observeMaintenance,
			maxDbSizeBytes,
			maxSpans,
			retentionPassBudgetMs,
			lowWaterBytes,
			evictStartBytes,
			hasAiIndex,
			opts,
			capabilities,
			databasePath,
		}
	})

export const makeStoreInternalsLayer = (opts: TelemetryStoreOptions) =>
	Layer.effect(StoreInternals, buildStoreInternals(opts))
