import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Exit, ManagedRuntime, References } from "effect"
import type { OtlpLogExportRequest } from "../../Otlp.js"

const directory = mkdtempSync(join(tmpdir(), "motel-bound-"))

describe("store size bound", () => {
	let TelemetryStore: typeof import("./TelemetryStoreBun.ts")["TelemetryStore"]
	let makeBunTelemetryStoreLayer: typeof import("./TelemetryStoreBun.ts")["makeBunTelemetryStoreLayer"]
	const disposers: Array<() => Promise<unknown>> = []

	const openStore = async (name: string, maxDbSizeBytes: number) => {
		const databasePath = join(directory, `${name}.sqlite`)
		const runtime = ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath,
				maxDbSizeBytes,
			}),
		)
		disposers.push(() => runtime.dispose())
		await runtime.runPromise(Effect.flatMap(TelemetryStore, () => Effect.void))
		return { runtime, databasePath }
	}

	const logPayload = (body: string) =>
		JSON.parse(
			`{"resourceLogs":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"bound-test"}}]},"scopeLogs":[{"logRecords":[{"timeUnixNano":"0","body":{"stringValue":${JSON.stringify(body)}}}]}]}]}`,
		) as OtlpLogExportRequest

	const liveBytesAt = (path: string) => {
		const db = new Database(path)
		try {
			db.exec("PRAGMA wal_checkpoint(TRUNCATE)")
			const pragma = (name: string) =>
				Object.values(
					db.query(`PRAGMA ${name}`).get() as Record<string, unknown>,
				)[0] as number
			return (
				(pragma("page_count") - pragma("freelist_count")) * pragma("page_size")
			)
		} finally {
			db.close()
		}
	}

	const seedCompletedTraces = (
		databasePath: string,
		count: number,
		fillerChars: number,
	) => {
		const db = new Database(databasePath)
		try {
			const startedAt = Date.now() - 120_000
			const attributes = JSON.stringify({ filler: "x".repeat(fillerChars) })
			db.exec("BEGIN IMMEDIATE")
			db.prepare(
				`WITH RECURSIVE seq(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM seq WHERE n + 1 < ?)
				 INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
				 SELECT 'seed-' || n, 'span-' || n, NULL, 'pressure', 'scope', 'op', 'INTERNAL', ? + n * 1000, ? + n * 1000 + 1, 1, 'OK', ?, '{}', '[]' FROM seq`,
			).run(count, startedAt, startedAt, attributes)
			db.prepare(
				`WITH RECURSIVE seq(n) AS (SELECT 0 UNION ALL SELECT n + 1 FROM seq WHERE n + 1 < ?)
				 INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
				 SELECT 'seed-' || n, 'pressure', 'op', ? + n * 1000, ? + n * 1000 + 1, 0, 1, 1, 0 FROM seq`,
			).run(count, startedAt, startedAt)
			db.exec("COMMIT")
			db.exec("PRAGMA wal_checkpoint(TRUNCATE)")
		} finally {
			db.close()
		}
	}

	const summaryCountAt = (databasePath: string) => {
		const probe = new Database(databasePath, { readonly: true })
		try {
			return (
				probe.query(`SELECT COUNT(*) AS count FROM trace_summaries`).get() as {
					count: number
				}
			).count
		} finally {
			probe.close()
		}
	}

	beforeAll(async () => {
		const module = await import(`./TelemetryStoreBun.ts?bound=${Date.now()}`)
		TelemetryStore = module.TelemetryStore
		makeBunTelemetryStoreLayer = module.makeBunTelemetryStoreLayer
	})

	afterAll(async () => {
		for (const dispose of disposers) await dispose()
		rmSync(directory, { recursive: true, force: true })
	})

	it("refuses an export when a pass cannot free space", async () => {
		// The schema alone is larger than this cap, so no pass can make room.
		const { runtime } = await openStore("refuse", 16_384)

		const room = await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.makeRoom),
		)
		expect(room.hasRoom).toBe(false)
		expect(room.usedBytes).toBeGreaterThan(room.maxBytes)

		const exit = await runtime.runPromise(
			Effect.exit(
				Effect.flatMap(TelemetryStore, (store) =>
					store.ingestLogs(logPayload("refused")),
				),
			),
		)
		expect(Exit.isFailure(exit)).toBe(true)
		if (Exit.isFailure(exit)) {
			expect(JSON.stringify(exit.cause)).toContain("StoreOverBound")
		}
	})

	it("makes room and accepts the export when a completed trace is evictable", async () => {
		const { runtime, databasePath } = await openStore("room", 1024 * 1024)

		const seed = new Database(databasePath)
		try {
			const filler = "x".repeat(2_000_000)
			const now = Date.now()
			seed.exec("BEGIN IMMEDIATE")
			seed
				.prepare(
					`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
					 VALUES ('old-trace', 'old-span', NULL, 'pressure', 'scope', 'op', 'INTERNAL', ?, ?, 1, 'OK', ?, '{}', '[]')`,
				)
				.run(now, now + 1, JSON.stringify({ filler }))
			seed
				.prepare(
					`INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
					 VALUES ('old-trace', 'pressure', 'op', ?, ?, 0, 1, 1, 0)`,
				)
				.run(now, now + 1)
			seed.exec("COMMIT")
			seed.exec("PRAGMA wal_checkpoint(TRUNCATE)")
		} finally {
			seed.close()
		}

		const result = await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestLogs(logPayload("kept")),
			),
		)
		expect(result.insertedLogs).toBe(1)

		const probe = new Database(databasePath, { readonly: true })
		try {
			const summaries = (
				probe.query(`SELECT COUNT(*) AS count FROM trace_summaries`).get() as {
					count: number
				}
			).count
			expect(summaries).toBe(0)
		} finally {
			probe.close()
		}
	})

	it("evicts a running trace rather than wedging the store", async () => {
		const { runtime, databasePath } = await openStore("running", 1024 * 1024)

		const seed = new Database(databasePath)
		try {
			const filler = "x".repeat(2_000_000)
			const now = Date.now()
			seed.exec("BEGIN IMMEDIATE")
			seed
				.prepare(
					`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
					 VALUES ('running-trace', 'running-span', NULL, 'pressure', 'scope', 'op', 'INTERNAL', ?, ?, 1, 'OK', ?, '{}', '[]')`,
				)
				.run(now, now + 1, JSON.stringify({ filler }))
			seed
				.prepare(
					`INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
					 VALUES ('running-trace', 'pressure', 'op', ?, ?, 1, 1, 1, 0)`,
				)
				.run(now, now + 1)
			seed.exec("COMMIT")
			seed.exec("PRAGMA wal_checkpoint(TRUNCATE)")
		} finally {
			seed.close()
		}

		const room = await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.makeRoom),
		)
		expect(room.hasRoom).toBe(true)

		const probe = new Database(databasePath, { readonly: true })
		try {
			const summaries = (
				probe.query(`SELECT COUNT(*) AS count FROM trace_summaries`).get() as {
					count: number
				}
			).count
			expect(summaries).toBe(0)
		} finally {
			probe.close()
		}
	})

	it("holds the size bound immediately after a log export that crosses it", async () => {
		const cap = 1024 * 1024
		const { runtime, databasePath } = await openStore("post-log", cap)
		seedCompletedTraces(databasePath, 6, 100_000)
		expect(liveBytesAt(databasePath)).toBeLessThanOrEqual(cap)

		const body = "y".repeat(400_000)
		const payload = JSON.parse(
			`{"resourceLogs":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"bound-test"}}]},"scopeLogs":[{"logRecords":[{"timeUnixNano":"${String(Date.now() * 1_000_000)}","body":{"stringValue":${JSON.stringify(body)}}}]}]}]}`,
		) as OtlpLogExportRequest
		const result = await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.ingestLogs(payload)),
		)

		expect(result.insertedLogs).toBe(1)
		expect(liveBytesAt(databasePath)).toBeLessThanOrEqual(cap)
		expect(summaryCountAt(databasePath)).toBeLessThan(6)

		const probe = new Database(databasePath, { readonly: true })
		try {
			const logs = (
				probe
					.query(`SELECT COUNT(*) AS count FROM logs WHERE body = ?`)
					.get(body) as {
					count: number
				}
			).count
			expect(logs).toBe(1)
		} finally {
			probe.close()
		}
	})

	it("holds the size bound immediately after a trace export that crosses it", async () => {
		const cap = 1024 * 1024
		const { runtime, databasePath } = await openStore("post-trace", cap)
		seedCompletedTraces(databasePath, 6, 100_000)
		expect(liveBytesAt(databasePath)).toBeLessThanOrEqual(cap)

		const filler = "y".repeat(400_000)
		const nowNano = String(Date.now() * 1_000_000)
		const payload = JSON.parse(
			`{"resourceSpans":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"bound-test"}}]},"scopeSpans":[{"spans":[{"traceId":"${"aa".repeat(16)}","spanId":"${"bb".repeat(8)}","name":"post-bound-op","startTimeUnixNano":"${nowNano}","endTimeUnixNano":"${nowNano}","attributes":[{"key":"filler","value":{"stringValue":${JSON.stringify(filler)}}}]}]}]}]}`,
		)
		const result = await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.ingestTraces(payload)),
		)

		expect(result.insertedSpans).toBe(1)
		expect(liveBytesAt(databasePath)).toBeLessThanOrEqual(cap)
		expect(summaryCountAt(databasePath)).toBeLessThan(6)
	})
})
