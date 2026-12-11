import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Exit, ManagedRuntime, References } from "effect"
import type { OtlpLogExportRequest } from "../otlp.js"

const directory = mkdtempSync(join(tmpdir(), "motel-bound-"))

describe("store size bound", () => {
	let TelemetryStore: typeof import("./TelemetryStore.ts")["TelemetryStore"]
	let makeTelemetryStoreLayer: typeof import("./TelemetryStore.ts")["makeTelemetryStoreLayer"]
	const disposers: Array<() => Promise<unknown>> = []

	const openStore = async (name: string, maxDbSizeBytes: number) => {
		const databasePath = join(directory, `${name}.sqlite`)
		const runtime = ManagedRuntime.make(
			makeTelemetryStoreLayer({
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

	beforeAll(async () => {
		const module = await import(`./TelemetryStore.ts?bound=${Date.now()}`)
		TelemetryStore = module.TelemetryStore
		makeTelemetryStoreLayer = module.makeTelemetryStoreLayer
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
})
