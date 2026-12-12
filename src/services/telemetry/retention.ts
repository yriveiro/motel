import { Cause, Clock, Effect, Exit, Schedule } from "effect"
import { config } from "../../config.js"
import {
	planSizeBatch,
	type TraceAge,
	takeTracesBySpanBudget,
} from "../retentionBatch.js"
import { StoreInternals } from "./internals.ts"
import { jsonValues } from "./rowParsing.ts"
import { upsertTraceSummarySql } from "./sqlFragments.ts"

export const reconcileTraceSummaries = Effect.gen(function* () {
	const { sqlClient, queryRows, execute } = yield* StoreInternals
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

// Freelist-ratio thresholds for the adaptive reclaim loop. Below the
// LOW threshold there's nothing worth doing; above HIGH we are in the
// 17GB-DB-with-10GB-freelist failure mode and need to reclaim aggressively
// even if it costs writer-lock time.
export const FREELIST_LOW_RATIO = 0.05
export const FREELIST_MID_RATIO = 0.2
export const FREELIST_HIGH_RATIO = 0.5
export const VACUUM_PAGES_NORMAL = 2000 // ~8MB/pass
export const VACUUM_PAGES_BUSY = 20000 // ~80MB/pass — used when freelist > 20%
export const VACUUM_PAGES_PANIC = 50000 // ~200MB/pass — only when ratio > 50%

export const ftsTableNames = [
	"span_attr_fts",
	"log_body_fts",
	"span_operation_fts",
] as const

export const incrementalFtsMerge = (pages: number) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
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

export const reclaimSpace = Effect.fn("motel/TelemetryStore.reclaimSpace")(
	function* () {
		const { queryRows, execute } = yield* StoreInternals
		const pageCount =
			(yield* queryRows<{ page_count: number }>(`PRAGMA page_count`))[0]
				?.page_count ?? 0
		const freePages =
			(yield* queryRows<{ freelist_count: number }>(`PRAGMA freelist_count`))[0]
				?.freelist_count ?? 0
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

		yield* execute(`PRAGMA incremental_vacuum(${pages})`).pipe(Effect.ignore)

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

// The drain spans several passes. A restarted or reloaded collector
// must remember it, so the flag lives in `motel_maintenance` instead
// of process memory.
export const isDraining = Effect.gen(function* () {
	const { queryRows } = yield* StoreInternals
	const row = (yield* queryRows<{ value: string }>(
		`SELECT value FROM motel_maintenance WHERE key = 'size_drain'`,
	))[0]
	return row?.value === "1"
})
export const setDraining = (value: boolean) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
		return yield* execute(
			`INSERT INTO motel_maintenance(key, value) VALUES ('size_drain', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
			[value ? "1" : "0"],
		)
	})
export const liveBytes = Effect.gen(function* () {
	const { queryRows } = yield* StoreInternals
	const pageCount =
		(yield* queryRows<{ page_count: number }>(`PRAGMA page_count`))[0]
			?.page_count ?? 0
	const freePages =
		(yield* queryRows<{ freelist_count: number }>(`PRAGMA freelist_count`))[0]
			?.freelist_count ?? 0
	const pageSize =
		(yield* queryRows<{ page_size: number }>(`PRAGMA page_size`))[0]
			?.page_size ?? 0
	return (pageCount - freePages) * pageSize
})

export const storedSpanCount = Effect.gen(function* () {
	const { queryRows } = yield* StoreInternals
	const row = (yield* queryRows<{ value: number }>(
		`SELECT COALESCE(SUM(span_count), 0) AS value FROM trace_summaries`,
	))[0]
	return row?.value ?? 0
})

/** Deletes every row reachable from the trace ids, in 500-id batches. */
export const evictTraces = (traceIds: readonly string[]) =>
	Effect.gen(function* () {
		const { execute } = yield* StoreInternals
		if (traceIds.length === 0) return 0
		const BATCH_SIZE = 500
		for (let offset = 0; offset < traceIds.length; offset += BATCH_SIZE) {
			const batch = JSON.stringify(traceIds.slice(offset, offset + BATCH_SIZE))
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
export const evictOldestLogs = (limit: number, beforeMs: number) =>
	Effect.gen(function* () {
		const { execute, changes } = yield* StoreInternals
		yield* execute(
			`DELETE FROM logs WHERE id IN (SELECT id FROM logs WHERE timestamp_ms <= ? ORDER BY timestamp_ms ASC LIMIT ?)`,
			[beforeMs, limit],
		)
		return yield* changes()
	})

export const cleanupPass = Effect.fn("motel/TelemetryStore.cleanupExpired")(
	function* () {
		const {
			queryRows,
			execute,
			changes,
			maxSpans,
			retentionPassBudgetMs,
			lowWaterBytes,
			evictStartBytes,
		} = yield* StoreInternals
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
					progress += yield* evictTraces(timeExpired.map((row) => row.trace_id))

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
						live > lowWaterBytes && (storedDraining || live > evictStartBytes)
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
						const plan = planSizeBatch(oldest, config.otel.retentionSpanBatch)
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

export const cleanupExpired = () =>
	Effect.gen(function* () {
		const { dbGate } = yield* StoreInternals
		return yield* dbGate.withPermits(1)(cleanupPass())
	})

export const makeRoomUnsafe = Effect.fn("motel/TelemetryStore.makeRoom")(
	function* () {
		const { maxDbSizeBytes } = yield* StoreInternals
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

export const makeRoom = () =>
	Effect.gen(function* () {
		const { dbGate } = yield* StoreInternals
		return yield* dbGate.withPermits(1)(makeRoomUnsafe())
	})

export const holdSizeBoundUnsafe = Effect.fn(
	"motel/TelemetryStore.holdSizeBound",
)(function* () {
	const { maxDbSizeBytes } = yield* StoreInternals
	if ((yield* liveBytes) > maxDbSizeBytes) {
		yield* cleanupPass()
	}
})

export const holdSizeBound = () =>
	Effect.gen(function* () {
		const { dbGate } = yield* StoreInternals
		return yield* dbGate.withPermits(1)(holdSizeBoundUnsafe())
	})

export const holdSizeBoundAfterExport = Effect.gen(function* () {
	return yield* holdSizeBound().pipe(
		Effect.catchCause((cause) =>
			Effect.logWarning(
				`motel: post-export size bound failed: ${Cause.pretty(cause)}`,
			),
		),
	)
})

export const startRetentionLoops = Effect.gen(function* () {
	const { observeMaintenance, execute } = yield* StoreInternals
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
})
