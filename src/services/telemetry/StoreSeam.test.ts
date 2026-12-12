import { afterAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { SqliteClient } from "@effect/sql-sqlite-bun"
import { Effect, Layer, ManagedRuntime } from "effect"
import { SqlClient } from "effect/sql/SqlClient"
import { parseTraceId } from "../../Domain.js"
import type { OtlpTraceExportRequest } from "../../Otlp.js"
import { neutralTelemetryStoreCapabilities } from "./Internals.ts"
import { makeTelemetryStoreLayer, TelemetryStore } from "./TelemetryStore.ts"
import { makeBunTelemetryStoreLayer } from "./TelemetryStoreBun.js"

const directory = mkdtempSync(join(tmpdir(), "motel-seam-"))

const tracePayload = (traceId: string): OtlpTraceExportRequest => {
	const nowNanos = BigInt(Date.now()) * 1_000_000n
	return {
		resourceSpans: [
			{
				resource: {
					attributes: [
						{ key: "service.name", value: { stringValue: "seam-api" } },
					],
				},
				scopeSpans: [
					{
						scope: { name: "seam" },
						spans: [
							{
								traceId,
								spanId: `${traceId}-root`,
								name: "seam.op",
								kind: 2,
								startTimeUnixNano: String(nowNanos),
								endTimeUnixNano: String(nowNanos + 1_000_000n),
								attributes: [],
							},
						],
					},
				],
			},
		],
	}
}

const journalModeOf = async (path: string): Promise<string> => {
	const runtime = ManagedRuntime.make(
		SqliteClient.layer({ filename: path, readonly: true }),
	)
	try {
		return await runtime.runPromise(
			Effect.flatMap(SqlClient, (client) =>
				Effect.map(
					client.unsafe<{ journal_mode: string }>("PRAGMA journal_mode"),
					(rows) => rows[0]?.journal_mode ?? "",
				),
			),
		)
	} finally {
		await runtime.dispose()
	}
}

afterAll(() => {
	rmSync(directory, { recursive: true, force: true })
})

describe("store seam", () => {
	it("runs over an injected in-memory SqlClient", async () => {
		const clientLayer = SqliteClient.layer({
			filename: ":memory:",
			disableWAL: true,
		})
		const storeLayer = makeTelemetryStoreLayer({
			readonly: false,
			runRetention: false,
			capabilities: neutralTelemetryStoreCapabilities,
		}).pipe(Layer.provide(clientLayer))
		const runtime = ManagedRuntime.make(Layer.merge(clientLayer, storeLayer))
		try {
			const result = await runtime.runPromise(
				Effect.gen(function* () {
					const store = yield* TelemetryStore
					const ingest = yield* store.ingestTraces(tracePayload("seam-trace"))
					yield* store.runRetentionNow
					const traces = yield* store.listRecentTraces(null)
					const client = yield* SqlClient
					const rows = yield* client.unsafe<{ count: number }>(
						"SELECT COUNT(*) AS count FROM spans",
					)
					return {
						insertedSpans: ingest.insertedSpans,
						traceIds: traces.map((trace) => trace.traceId),
						count: rows[0]?.count ?? 0,
					}
				}),
			)
			expect(result.insertedSpans).toBe(1)
			expect(result.traceIds).toEqual([parseTraceId("seam-trace")])
			expect(result.count).toBe(1)
		} finally {
			await runtime.dispose()
		}
	})

	it("enables WAL only when capabilities ask for it", async () => {
		const neutralPath = join(directory, "neutral.sqlite")
		const neutralRuntime = ManagedRuntime.make(
			makeTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath: neutralPath,
				capabilities: neutralTelemetryStoreCapabilities,
			}).pipe(
				Layer.provide(
					SqliteClient.layer({ filename: neutralPath, disableWAL: true }),
				),
			),
		)
		await neutralRuntime.runPromise(
			Effect.flatMap(TelemetryStore, () => Effect.void),
		)
		await neutralRuntime.dispose()
		expect(await journalModeOf(neutralPath)).toBe("delete")

		const bunPath = join(directory, "bun.sqlite")
		const bunRuntime = ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath: bunPath,
			}),
		)
		await bunRuntime.runPromise(
			Effect.flatMap(TelemetryStore, () => Effect.void),
		)
		await bunRuntime.dispose()
		expect(await journalModeOf(bunPath)).toBe("wal")
	})
})
