import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, ManagedRuntime, References } from "effect"
import { AI_FTS_KEYS, parseSpanId, parseTraceId } from "../../Domain.js"

const directory = mkdtempSync(join(tmpdir(), "motel-search-repair-"))
const databasePath = join(directory, "telemetry.sqlite")
const service = "search-repair"

describe("search index repair", () => {
	let TelemetryStore: typeof import("./TelemetryStoreBun.ts")["TelemetryStore"]
	let makeBunTelemetryStoreLayer: typeof import("./TelemetryStoreBun.ts")["makeBunTelemetryStoreLayer"]

	const runtimeFor = (readonly: boolean) =>
		ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly,
				runRetention: false,
				databasePath,
			}),
		)

	const waitForMarker = async (
		key: string,
		matches: (value: string) => boolean,
	) => {
		for (let attempt = 0; attempt < 100; attempt++) {
			const probe = new Database(databasePath, { readonly: true })
			try {
				const row = probe
					.query(`SELECT value FROM motel_maintenance WHERE key = ?`)
					.get(key) as { value: string } | null
				if (row && matches(row.value)) return row.value
			} finally {
				probe.close()
			}
			await Bun.sleep(50)
		}
		throw new Error(`marker ${key} did not reach the expected value`)
	}

	beforeAll(async () => {
		const module = await import(`./TelemetryStoreBun.ts?repair=${Date.now()}`)
		TelemetryStore = module.TelemetryStore
		makeBunTelemetryStoreLayer = module.makeBunTelemetryStoreLayer

		const now = BigInt(Date.now()) * 1_000_000n
		const writer = runtimeFor(false)
		try {
			await writer.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					Effect.all([
						store.ingestTraces({
							resourceSpans: [
								{
									resource: {
										attributes: [
											{ key: "service.name", value: { stringValue: service } },
										],
									},
									scopeSpans: [
										{
											spans: [
												{
													traceId: parseTraceId("repair-trace"),
													spanId: parseSpanId("repair-checkout"),
													name: "checkout",
													startTimeUnixNano: String(now),
													endTimeUnixNano: String(now + 1_000_000n),
												},
												{
													traceId: parseTraceId("repair-trace"),
													spanId: parseSpanId("repair-ai"),
													parentSpanId: "repair-checkout",
													name: "ai.streamText",
													startTimeUnixNano: String(now + 2_000_000n),
													endTimeUnixNano: String(now + 3_000_000n),
													attributes: [
														{
															key: "ai.prompt",
															value: { stringValue: "needle in the haystack" },
														},
													],
												},
											],
										},
									],
								},
							],
						}),
						store.ingestLogs({
							resourceLogs: [
								{
									resource: {
										attributes: [
											{ key: "service.name", value: { stringValue: service } },
										],
									},
									scopeLogs: [
										{
											logRecords: [
												{
													timeUnixNano: String(now),
													body: { stringValue: "payment confirmed" },
												},
											],
										},
									],
								},
							],
						}),
					]),
				),
			)
		} finally {
			await writer.dispose()
		}
	})

	afterAll(() => {
		rmSync(directory, { recursive: true, force: true })
	})

	test("falls back to LIKE, then repairs the span and log indexes", async () => {
		const damage = new Database(databasePath)
		try {
			damage.exec("DELETE FROM span_operation_fts")
			damage.exec("DELETE FROM log_body_fts")
			damage.exec(
				`DELETE FROM motel_maintenance WHERE key IN ('span_operation_fts_v1', 'log_body_fts_v1')`,
			)
		} finally {
			damage.close()
		}

		const reader = runtimeFor(true)
		try {
			const spans = await reader.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.searchSpans({ serviceName: service, operation: "checkout" }),
				).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
			)
			expect(spans.map((row) => row.span.spanId)).toContain(
				parseSpanId("repair-checkout"),
			)

			const logs = await reader.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.searchLogs({ serviceName: service, body: "payment" }),
				).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
			)
			expect(logs).toHaveLength(1)
		} finally {
			await reader.dispose()
		}

		const repair = runtimeFor(false)
		try {
			await repair.runPromise(
				Effect.flatMap(TelemetryStore, (store) => store.listServices),
			)
			await waitForMarker(
				"span_operation_fts_v1",
				(value) => value === "complete",
			)
			await waitForMarker("log_body_fts_v1", (value) => value === "complete")
		} finally {
			await repair.dispose()
		}

		const probe = new Database(databasePath, { readonly: true })
		try {
			const spanRows = (
				probe
					.query(`SELECT COUNT(*) AS count FROM span_operation_fts`)
					.get() as { count: number }
			).count
			const logRows = (
				probe.query(`SELECT COUNT(*) AS count FROM log_body_fts`).get() as {
					count: number
				}
			).count
			expect(spanRows).toBe(2)
			expect(logRows).toBe(1)
		} finally {
			probe.close()
		}
	})

	test("rebuilds AI text when the key marker is stale", async () => {
		const expectedMarker = `keys:${AI_FTS_KEYS.join("|")}`
		const damage = new Database(databasePath)
		try {
			damage.exec(
				`INSERT INTO span_attr_fts(span_attr_fts) VALUES ('delete-all')`,
			)
			damage.exec(
				`UPDATE motel_maintenance SET value = 'keys:old' WHERE key = 'span_attr_fts_v1'`,
			)
		} finally {
			damage.close()
		}

		const reader = runtimeFor(true)
		try {
			const calls = await reader.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.searchAiCalls({ text: "needle" }),
				).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
			)
			expect(calls.map((call) => call.spanId)).toContain(
				parseSpanId("repair-ai"),
			)
		} finally {
			await reader.dispose()
		}

		const repair = runtimeFor(false)
		try {
			await repair.runPromise(
				Effect.flatMap(TelemetryStore, (store) => store.listServices),
			)
			await waitForMarker(
				"span_attr_fts_v1",
				(value) => value === expectedMarker,
			)
		} finally {
			await repair.dispose()
		}

		const probe = new Database(databasePath, { readonly: true })
		try {
			const match = (
				probe
					.query(
						`SELECT COUNT(*) AS count FROM span_attr_fts WHERE span_attr_fts MATCH 'needle'`,
					)
					.get() as { count: number }
			).count
			expect(match).toBe(1)
		} finally {
			probe.close()
		}
	})
})
