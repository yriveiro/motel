import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, ManagedRuntime, References } from "effect"

const directory = mkdtempSync(join(tmpdir(), "motel-retention-"))
const databasePath = join(directory, "telemetry.sqlite")

process.env.MOTEL_OTEL_DB_PATH = databasePath

const MIB = 1024 * 1024

describe("low-water retention", () => {
	let runtime: ReturnType<typeof makeRuntime>
	let TelemetryStore: typeof import("./TelemetryStore.ts")["TelemetryStore"]
	let makeLayer: typeof import("./TelemetryStore.ts")["makeTelemetryStoreLayer"]

	const makeRuntime = () =>
		ManagedRuntime.make(
			makeLayer({
				readonly: false,
				runRetention: false,
				databasePath,
				maxDbSizeBytes: MIB,
				evictionLowWaterPercent: 90,
			}),
		)

	const seedTraces = (seed: Database, firstIndex: number, count: number) => {
		const today = Date.now()
		const filler = "x".repeat(16_000)
		const insertSpan = seed.prepare(
			`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
			 VALUES (?, ?, NULL, 'pressure', 'scope', 'op', 'INTERNAL', ?, ?, 1, 'OK', ?, '{}', '[]')`,
		)
		const insertSummary = seed.prepare(
			`INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
			 VALUES (?, 'pressure', 'op', ?, ?, 0, 1, 1, 0)`,
		)
		seed.exec("BEGIN IMMEDIATE")
		for (let offset = 0; offset < count; offset++) {
			const index = firstIndex + offset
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
	}

	beforeAll(async () => {
		const suffix = `?retention=${Date.now()}`
		const module = await import(`./TelemetryStore.ts${suffix}`)
		TelemetryStore = module.TelemetryStore
		makeLayer = module.makeTelemetryStoreLayer
		runtime = makeRuntime()
		await runtime.runPromise(Effect.flatMap(TelemetryStore, () => Effect.void))

		const seed = new Database(databasePath)
		try {
			seedTraces(seed, 0, 620)
		} finally {
			seed.close()
		}
	})

	afterAll(async () => {
		await runtime.dispose()
		rmSync(directory, { recursive: true, force: true })
		for (const key of ["MOTEL_OTEL_DB_PATH"]) {
			delete process.env[key]
		}
	})

	const liveBytes = () => {
		const probe = new Database(databasePath, { readonly: true })
		try {
			const pageCount = (
				probe.query(`PRAGMA page_count`).get() as { page_count: number }
			).page_count
			const freePages = (
				probe.query(`PRAGMA freelist_count`).get() as { freelist_count: number }
			).freelist_count
			const pageSize = (
				probe.query(`PRAGMA page_size`).get() as { page_size: number }
			).page_size
			return (pageCount - freePages) * pageSize
		} finally {
			probe.close()
		}
	}

	const traceCount = () => {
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

	it("drains below the bound to the low-water mark over bounded batches", async () => {
		expect(liveBytes()).toBeGreaterThan(MIB)
		expect(traceCount()).toBe(620)

		const runPass = () =>
			runtime.runPromise(
				Effect.flatMap(TelemetryStore, (store) => store.runRetentionNow).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)

		// Each pass deletes one bounded batch and carries the drain flag into
		// the next, so the store converges over several passes.
		for (let pass = 0; pass < 20 && liveBytes() > MIB * 0.95; pass++) {
			await runPass()
		}

		// It passed the cap and kept evicting toward 90% instead of stopping
		// at the cap. Page granularity leaves a little slack above the target.
		expect(liveBytes()).toBeLessThanOrEqual(MIB * 0.95)
		expect(traceCount()).toBeLessThan(620)
		expect(traceCount()).toBeGreaterThan(0)

		const probe = new Database(databasePath, { readonly: true })
		try {
			const oldest = probe
				.query(
					`SELECT trace_id FROM trace_summaries ORDER BY started_at_ms ASC LIMIT 1`,
				)
				.get() as { trace_id: string } | null
			expect(oldest?.trace_id).not.toBe("pressure-0000")
		} finally {
			probe.close()
		}
	})

	it("leaves the store alone on an idle pass below the low-water mark", async () => {
		const before = traceCount()
		await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.runRetentionNow).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)
		expect(traceCount()).toBe(before)
	})

	it("persists the drain flag across a store restart", async () => {
		const seed = new Database(databasePath)
		try {
			seedTraces(seed, 1_000, 300)
		} finally {
			seed.close()
		}

		const runPass = () =>
			runtime.runPromise(
				Effect.flatMap(TelemetryStore, (store) => store.runRetentionNow).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)

		const readFlag = () => {
			const probe = new Database(databasePath, { readonly: true })
			try {
				const row = probe
					.query(`SELECT value FROM motel_maintenance WHERE key = 'size_drain'`)
					.get() as { value: string } | null
				return row?.value ?? null
			} finally {
				probe.close()
			}
		}

		await runPass()
		expect(readFlag()).toBe("1")
		const afterFirstPass = traceCount()

		// A fresh store must resume the drain from the persisted flag.
		await runtime.dispose()
		runtime = makeRuntime()
		await runtime.runPromise(Effect.flatMap(TelemetryStore, () => Effect.void))

		for (let pass = 0; pass < 40 && readFlag() === "1"; pass++) {
			await runPass()
		}
		expect(readFlag()).toBe("0")
		expect(traceCount()).toBeLessThan(afterFirstPass)
	})

	it("keeps newer logs when older traces are evicted first", async () => {
		const seed = new Database(databasePath)
		const now = Date.now()
		try {
			const filler = "x".repeat(2_000_000)
			seed.exec("BEGIN IMMEDIATE")
			seed
				.prepare(
					`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json)
					 VALUES ('frontier-trace', 'frontier-span', NULL, 'pressure', 'scope', 'op', 'INTERNAL', ?, ?, 1, 'OK', ?, '{}', '[]')`,
				)
				.run(now - 7_200_000, now - 7_199_999, JSON.stringify({ filler }))
			seed
				.prepare(
					`INSERT INTO trace_summaries (trace_id, service_name, root_operation_name, started_at_ms, ended_at_ms, active_span_count, duration_ms, span_count, error_count)
					 VALUES ('frontier-trace', 'pressure', 'op', ?, ?, 0, 1, 1, 0)`,
				)
				.run(now - 7_200_000, now - 7_199_999)
			seed
				.prepare(
					`INSERT INTO logs (service_name, severity_text, timestamp_ms, body, attributes_json, resource_json)
					 VALUES ('frontier-log', 'INFO', ?, 'fresh', '{}', '{}')`,
				)
				.run(now)
			seed.exec("COMMIT")
			seed.exec("PRAGMA wal_checkpoint(TRUNCATE)")
		} finally {
			seed.close()
		}

		await runtime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.runRetentionNow).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)

		const probe = new Database(databasePath, { readonly: true })
		try {
			const trace = probe
				.query(
					`SELECT 1 FROM trace_summaries WHERE trace_id = 'frontier-trace'`,
				)
				.get()
			expect(trace).toBeNull()
			const log = probe
				.query(
					`SELECT COUNT(*) AS count FROM logs WHERE service_name = 'frontier-log'`,
				)
				.get() as { count: number }
			expect(log.count).toBe(1)
		} finally {
			probe.close()
		}
	})
})
