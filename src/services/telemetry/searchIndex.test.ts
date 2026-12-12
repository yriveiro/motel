import { Database } from "bun:sqlite"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, ManagedRuntime, References } from "effect"
import { parseSpanId, parseTraceId } from "../../domain.js"
import type {
	OtlpLogExportRequest,
	OtlpTraceExportRequest,
} from "../../otlp.js"

type StoreModule = Awaited<typeof import("./TelemetryStoreBun.ts")>
type Store = StoreModule["TelemetryStore"]["Service"]

const MIB = 1024 * 1024

const toNanos = (ms: number) => String(BigInt(ms) * 1_000_000n)

const spanPayload = (
	traceId: string,
	spanId: string,
	name: string,
): OtlpTraceExportRequest =>
	JSON.parse(
		`{"resourceSpans":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"search-test"}}]},"scopeSpans":[{"scope":{"name":"test"},"spans":[{"traceId":"${traceId}","spanId":"${spanId}","name":"${name}","kind":1,"startTimeUnixNano":"${toNanos(Date.now() - 10)}","endTimeUnixNano":"${toNanos(Date.now())}"}]}]}]}`,
	) as OtlpTraceExportRequest

const bulkSpanPayload = (
	spans: ReadonlyArray<{ traceId: string; spanId: string; name: string }>,
): OtlpTraceExportRequest =>
	JSON.parse(
		JSON.stringify({
			resourceSpans: [
				{
					resource: {
						attributes: [
							{ key: "service.name", value: { stringValue: "search-test" } },
						],
					},
					scopeSpans: [
						{
							scope: { name: "test" },
							spans: spans.map((span) => ({
								...span,
								kind: 1,
								startTimeUnixNano: toNanos(Date.now() - 10),
								endTimeUnixNano: toNanos(Date.now()),
							})),
						},
					],
				},
			],
		}),
	) as OtlpTraceExportRequest

const logPayload = (body: string): OtlpLogExportRequest =>
	JSON.parse(
		`{"resourceLogs":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"search-test"}}]},"scopeLogs":[{"scope":{"name":"test"},"logRecords":[{"timeUnixNano":"${toNanos(Date.now())}","severityText":"INFO","body":{"stringValue":"${body}"}}]}]}]}`,
	) as OtlpLogExportRequest

const LEGACY_DDL = `
	DROP TRIGGER IF EXISTS span_operation_fts_ai; DROP TRIGGER IF EXISTS span_operation_fts_ad; DROP TRIGGER IF EXISTS span_operation_fts_au;
	DROP TABLE IF EXISTS span_operation_fts;
	CREATE VIRTUAL TABLE span_operation_fts USING fts5(trace_id UNINDEXED, span_id UNINDEXED, operation_name, tokenize='unicode61');
	INSERT INTO span_operation_fts (trace_id, span_id, operation_name) SELECT trace_id, span_id, operation_name FROM spans;
	DROP TRIGGER IF EXISTS log_body_fts_ai; DROP TRIGGER IF EXISTS log_body_fts_ad; DROP TRIGGER IF EXISTS log_body_fts_au;
	DROP TABLE IF EXISTS log_body_fts;
	CREATE VIRTUAL TABLE log_body_fts USING fts5(log_id UNINDEXED, body, tokenize='unicode61');
	INSERT INTO log_body_fts (log_id, body) SELECT CAST(id AS TEXT), body FROM logs;
`

describe("search indexes", () => {
	const tempDir = mkdtempSync(join(tmpdir(), "motel-search-"))
	let mod: StoreModule
	let runtimes: Array<ManagedRuntime.ManagedRuntime<unknown, unknown>> = []
	let dbCount = 0

	const freshDbPath = () => join(tempDir, `telemetry-${dbCount++}.sqlite`)

	const openStore = (
		path: string,
		opts: { readonly: boolean; runRetention: boolean },
	) => {
		const runtime = ManagedRuntime.make(
			mod.makeBunTelemetryStoreLayer({ ...opts, databasePath: path }),
		)
		runtimes.push(runtime as ManagedRuntime.ManagedRuntime<unknown, unknown>)
		return <A, E>(
			f: (store: Store) => Effect.Effect<A, E, never>,
		): Promise<A> =>
			runtime.runPromise(
				Effect.flatMap(mod.TelemetryStore, f).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)
	}

	const withDb = <A>(path: string, f: (db: Database) => A): A => {
		const db = new Database(path)
		try {
			return f(db)
		} finally {
			db.close()
		}
	}

	const matchCount = (path: string, table: string, term: string) =>
		withDb(
			path,
			(db) =>
				(
					db
						.query(`SELECT COUNT(*) c FROM ${table} WHERE ${table} MATCH ?`)
						.get(term) as { c: number }
				).c,
		)

	const tableSql = (path: string, table: string) =>
		withDb(
			path,
			(db) =>
				(
					db
						.query(`SELECT sql FROM sqlite_master WHERE name = ?`)
						.get(table) as { sql: string }
				).sql,
		)

	const integrityCheck = (path: string) =>
		withDb(path, (db) => {
			for (const table of ["span_operation_fts", "log_body_fts"]) {
				db.exec(
					`INSERT INTO ${table}(${table}, rank) VALUES ('integrity-check', 1)`,
				)
			}
		})

	beforeAll(async () => {
		mod = await import(`./TelemetryStoreBun.ts?search=${Date.now()}`)
	})

	afterEach(async () => {
		for (const runtime of runtimes) await runtime.dispose()
		runtimes = []
	})

	afterAll(() => {
		rmSync(tempDir, { recursive: true, force: true })
	})

	it("keeps one index row per span across re-exports", async () => {
		const path = freshDbPath()
		const run = openStore(path, { readonly: false, runRetention: false })

		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "checkout.create")),
		)
		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "checkout.create")),
		)
		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "payment.charge")),
		)

		const byNew = await run((store) =>
			store.searchSpans({ operation: "payment" }),
		)
		const byOld = await run((store) =>
			store.searchSpans({ operation: "checkout" }),
		)
		expect(byNew.map((item) => item.span.spanId)).toEqual([parseSpanId("s1")])
		expect(byOld).toEqual([])
		expect(matchCount(path, "span_operation_fts", "payment")).toBe(1)
		expect(tableSql(path, "span_operation_fts")).toContain("content='spans'")
		expect(tableSql(path, "log_body_fts")).toContain("content='logs'")
		integrityCheck(path)
	})

	it("keeps indexes in sync when source rows are deleted", async () => {
		const path = freshDbPath()
		const run = openStore(path, { readonly: false, runRetention: false })
		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "inventory.allocate")),
		)
		await run((store) => store.ingestLogs(logPayload("allocation failed")))

		withDb(path, (db) => {
			db.exec("DELETE FROM spans")
			db.exec("DELETE FROM logs")
		})

		expect(matchCount(path, "span_operation_fts", "allocate")).toBe(0)
		expect(matchCount(path, "log_body_fts", "allocation")).toBe(0)
		expect(
			await run((store) => store.searchSpans({ operation: "allocate" })),
		).toEqual([])
		integrityCheck(path)
	})

	it("matches trace and log search through the rowid join", async () => {
		const path = freshDbPath()
		const run = openStore(path, { readonly: false, runRetention: false })
		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "inventory.allocate")),
		)
		await run((store) =>
			store.ingestTraces(spanPayload("t2", "s2", "orders.create")),
		)
		await run((store) =>
			store.ingestLogs(logPayload("allocation failed for sku")),
		)
		await run((store) => store.ingestLogs(logPayload("order created")))

		const traces = await run((store) =>
			store.searchTraceSummaries({ operation: "allocate" }),
		)
		expect(traces.map((trace) => trace.traceId)).toEqual([parseTraceId("t1")])
		const logs = await run((store) => store.searchLogs({ body: "allocation" }))
		expect(logs.map((log) => log.body)).toEqual(["allocation failed for sku"])
	})

	it("migrates a legacy layout when it owns retention, and leaves it alone otherwise", async () => {
		const path = freshDbPath()
		const seed = openStore(path, { readonly: false, runRetention: false })
		await seed((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "inventory.allocate")),
		)
		await seed((store) => store.ingestLogs(logPayload("allocation failed")))
		for (const runtime of runtimes) await runtime.dispose()
		runtimes = []
		withDb(path, (db) => db.exec(LEGACY_DDL))

		const follower = openStore(path, { readonly: false, runRetention: false })
		expect(
			(
				await follower((store) => store.searchSpans({ operation: "allocate" }))
			).map((item) => item.span.spanId),
		).toEqual([parseSpanId("s1")])
		expect(tableSql(path, "span_operation_fts")).toContain("UNINDEXED")

		const owner = openStore(path, { readonly: false, runRetention: true })
		await owner((store) => store.listServices)
		expect(tableSql(path, "span_operation_fts")).toContain("content='spans'")
		expect(tableSql(path, "log_body_fts")).toContain("content='logs'")
		integrityCheck(path)

		expect(
			(
				await follower((store) => store.searchSpans({ operation: "allocate" }))
			).map((item) => item.span.spanId),
		).toEqual([parseSpanId("s1")])
		expect(
			(await owner((store) => store.searchLogs({ body: "allocation" }))).map(
				(log) => log.body,
			),
		).toEqual(["allocation failed"])

		await owner((store) =>
			store.ingestTraces(spanPayload("t2", "s2", "orders.create")),
		)
		await owner((store) =>
			store.ingestTraces(spanPayload("t2", "s2", "orders.update")),
		)
		integrityCheck(path)
	})

	it("applies a 510-span operation re-export as one unit and rolls it all back on failure", async () => {
		const path = freshDbPath()
		const run = openStore(path, { readonly: false, runRetention: false })
		const bulk = Array.from({ length: 510 }, (_, index) => ({
			traceId: `bulk-${index}`,
			spanId: parseSpanId("root"),
			name: `oldop${index}`,
		}))
		await run((store) => store.ingestTraces(bulkSpanPayload(bulk)))
		expect(matchCount(path, "span_operation_fts", "oldop509")).toBe(1)

		withDb(path, (db) =>
			db.exec(
				`CREATE TRIGGER reject_operation_sync BEFORE UPDATE OF operation_name ON spans WHEN NEW.trace_id = 'bulk-509' BEGIN SELECT RAISE(ABORT, 'index failure'); END`,
			),
		)
		const relabeled = bulk.map((span, index) => ({
			...span,
			name: `newop${index}`,
		}))
		await expect(
			run((store) => store.ingestTraces(bulkSpanPayload(relabeled))),
		).rejects.toThrow()

		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT COUNT(*) AS count FROM spans WHERE operation_name LIKE 'newop%'`,
							)
							.get() as { count: number }
					).count,
			),
		).toBe(0)
		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT operation_name FROM spans WHERE trace_id = 'bulk-509' AND span_id = 'root'`,
							)
							.get() as { operation_name: string }
					).operation_name,
			),
		).toBe("oldop509")
		expect(matchCount(path, "span_operation_fts", "newop509")).toBe(0)
		expect(matchCount(path, "span_operation_fts", "oldop509")).toBe(1)
		integrityCheck(path)

		withDb(path, (db) => db.exec("DROP TRIGGER reject_operation_sync"))
		await run((store) => store.ingestTraces(bulkSpanPayload(relabeled)))
		expect(matchCount(path, "span_operation_fts", "newop509")).toBe(1)
		expect(matchCount(path, "span_operation_fts", "oldop509")).toBe(0)
		integrityCheck(path)
	})

	it("keeps one operation row when a re-export lands before the index is ready", async () => {
		const path = freshDbPath()
		const run = openStore(path, { readonly: false, runRetention: false })
		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "checkout.old")),
		)
		withDb(path, (db) =>
			db
				.query(
					`DELETE FROM motel_maintenance WHERE key = 'span_operation_fts_v1'`,
				)
				.run(),
		)

		await run((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "payment.new")),
		)

		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT operation_name FROM spans WHERE trace_id = 't1' AND span_id = 's1'`,
							)
							.get() as { operation_name: string }
					).operation_name,
			),
		).toBe("payment.new")
		expect(matchCount(path, "span_operation_fts", "payment")).toBe(1)
		expect(matchCount(path, "span_operation_fts", "checkout")).toBe(0)
		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'span_search_rows'`,
							)
							.get() as { count: number }
					).count,
			),
		).toBe(0)
		integrityCheck(path)
	})

	it("rebuilds a legacy operation index once from its source and stays idle afterwards", async () => {
		const path = freshDbPath()
		const seed = openStore(path, { readonly: false, runRetention: false })
		await seed((store) =>
			store.ingestTraces(spanPayload("t1", "s1", "inventory.allocate")),
		)
		for (const runtime of runtimes) await runtime.dispose()
		runtimes = []
		withDb(path, (db) => db.exec(LEGACY_DDL))
		withDb(path, (db) =>
			db
				.query(
					`DELETE FROM motel_maintenance WHERE key = 'span_operation_fts_v1'`,
				)
				.run(),
		)

		const owner = openStore(path, { readonly: false, runRetention: true })
		await owner((store) => store.listServices)
		expect(tableSql(path, "span_operation_fts")).toContain("content='spans'")
		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT value FROM motel_maintenance WHERE key = 'span_operation_fts_v1'`,
							)
							.get() as { value: string }
					).value,
			),
		).toBe("complete")
		expect(
			(
				await owner((store) => store.searchSpans({ operation: "inventory" }))
			).map((item) => item.span.spanId),
		).toEqual([parseSpanId("s1")])
		integrityCheck(path)

		await owner((store) =>
			store.ingestTraces(spanPayload("t2", "s2", "orders.create")),
		)
		await owner((store) => store.runRetentionNow)
		const indexRows = withDb(
			path,
			(db) =>
				(
					db
						.query(`SELECT COUNT(*) AS count FROM span_operation_fts`)
						.get() as {
						count: number
					}
				).count,
		)
		const spanRows = withDb(
			path,
			(db) =>
				(
					db.query(`SELECT COUNT(*) AS count FROM spans`).get() as {
						count: number
					}
				).count,
		)
		expect(indexRows).toBe(spanRows)
		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT value FROM motel_maintenance WHERE key = 'span_operation_fts_v1'`,
							)
							.get() as { value: string }
					).value,
			),
		).toBe("complete")
		integrityCheck(path)
	})

	it("drains size eviction oldest-first across passes until live bytes fit, then stops", async () => {
		const path = freshDbPath()
		const runtime = ManagedRuntime.make(
			mod.makeBunTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath: path,
				maxDbSizeBytes: MIB,
				evictionLowWaterPercent: 90,
				retentionPassBudgetMs: 0,
			}),
		)
		runtimes.push(runtime as ManagedRuntime.ManagedRuntime<unknown, unknown>)
		const run = <A, E>(
			f: (store: Store) => Effect.Effect<A, E, never>,
		): Promise<A> =>
			runtime.runPromise(
				Effect.flatMap(mod.TelemetryStore, f).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)
		await run((store) => store.listServices)

		const filler = "x".repeat(16_000)
		const seed = new Database(path)
		try {
			const today = Date.now()
			const insertSpan = seed.prepare(
				`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
				 VALUES (?, ?, NULL, 'pressure', 'scope', 'op', 'INTERNAL', ?, ?, 1, 'OK', ?, '{}', '[]')`,
			)
			const insertSummary = seed.prepare(
				`INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
				 VALUES (?, 'pressure', 'op', ?, ?, 0, 1, 1, 0)`,
			)
			seed.exec("BEGIN IMMEDIATE")
			for (let index = 0; index < 620; index++) {
				const traceId = `pressure-${index.toString().padStart(4, "0")}`
				const startedAt = today - 60_000 + index
				insertSpan.run(
					traceId,
					`span-${index}`,
					startedAt,
					startedAt + 1,
					JSON.stringify({ filler }),
				)
				insertSummary.run(traceId, startedAt, startedAt + 1)
			}
			seed.exec("COMMIT")
			seed.exec("PRAGMA wal_checkpoint(TRUNCATE)")
		} finally {
			seed.close()
		}

		const liveBytes = () =>
			withDb(path, (db) => {
				const pageCount = (
					db.query(`PRAGMA page_count`).get() as { page_count: number }
				).page_count
				const freePages = (
					db.query(`PRAGMA freelist_count`).get() as { freelist_count: number }
				).freelist_count
				const pageSize = (
					db.query(`PRAGMA page_size`).get() as { page_size: number }
				).page_size
				return (pageCount - freePages) * pageSize
			})
		const traceCount = () =>
			withDb(
				path,
				(db) =>
					(
						db.query(`SELECT COUNT(*) AS c FROM trace_summaries`).get() as {
							c: number
						}
					).c,
			)

		expect(liveBytes()).toBeGreaterThan(MIB)
		let passes = 0
		while (liveBytes() > MIB * 0.9 && passes < 40) {
			await run((store) => store.runRetentionNow)
			passes += 1
		}
		expect(passes).toBeGreaterThan(1)
		expect(liveBytes()).toBeLessThanOrEqual(MIB)
		expect(traceCount()).toBeGreaterThan(0)
		expect(
			withDb(path, (db) =>
				db
					.query(
						`SELECT 1 FROM trace_summaries WHERE trace_id = 'pressure-0000'`,
					)
					.get(),
			),
		).toBeNull()
		expect(
			withDb(path, (db) =>
				db
					.query(
						`SELECT 1 FROM trace_summaries WHERE trace_id = 'pressure-0619'`,
					)
					.get(),
			),
		).not.toBeNull()

		const settled = traceCount()
		await run((store) => store.runRetentionNow)
		expect(traceCount()).toBe(settled)

		expect(
			withDb(
				path,
				(db) =>
					(
						db
							.query(
								`SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'span_search_rows'`,
							)
							.get() as { count: number }
					).count,
			),
		).toBe(0)
		const remainingSpans = withDb(
			path,
			(db) =>
				(
					db.query(`SELECT COUNT(*) AS count FROM spans`).get() as {
						count: number
					}
				).count,
		)
		expect(matchCount(path, "span_operation_fts", "op")).toBe(remainingSpans)
		integrityCheck(path)
	})
})
