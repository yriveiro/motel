import { Database } from "bun:sqlite"
import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { copyFileSync, mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Exit, Fiber, ManagedRuntime, References } from "effect"
import { TestClock } from "effect/testing"
import { parseSpanId, parseTraceId } from "../../domain.js"
import type {
	OtlpLogExportRequest,
	OtlpTraceExportRequest,
} from "../../otlp.js"
import { decodeProtobufLogs, decodeProtobufTraces } from "../../otlpProtobuf.js"
import { logsFixture, traceFixture } from "../../otlpProtobufFixtures.js"
import {
	attributeContainsFiltersFromArgs,
	attributeFiltersFromArgs,
	isAttributeContainsToken,
	isAttributeFilterToken,
} from "../../queryFilters.js"
import { listServicesSql } from "./searchClauses.ts"

describe("motel telemetry store", () => {
	const tempDir = mkdtempSync(join(tmpdir(), "motel-test-"))
	const dbPath = join(tempDir, "telemetry.sqlite")
	const previousDatabasePath = process.env.MOTEL_OTEL_DB_PATH
	const previousRetentionHours = process.env.MOTEL_OTEL_RETENTION_HOURS
	let storeRuntime: Awaited<typeof import("../../runtime.ts")>["storeRuntime"]
	let TelemetryStore: Awaited<
		typeof import("./TelemetryStoreBun.ts")
	>["TelemetryStore"]
	let makeBunTelemetryStoreLayer: Awaited<
		typeof import("./TelemetryStoreBun.ts")
	>["makeBunTelemetryStoreLayer"]
	let queryWorkerBootstrapSchedule: Awaited<
		typeof import("./TelemetryStoreBun.ts")
	>["queryWorkerBootstrapSchedule"]
	let motelOpenApiSpec: Awaited<
		typeof import("../../httpApi.ts")
	>["motelOpenApiSpec"]

	beforeAll(async () => {
		process.env.MOTEL_OTEL_DB_PATH = dbPath
		process.env.MOTEL_OTEL_RETENTION_HOURS = "24"
		const suffix = `?test=${Date.now()}`
		;({
			TelemetryStore,
			queryWorkerBootstrapSchedule,
			makeBunTelemetryStoreLayer,
		} = await import(`./TelemetryStoreBun.ts${suffix}`))
		;({ motelOpenApiSpec } = await import(`../../httpApi.ts${suffix}`))
		// Build the store here with an explicit path. Importing runtime.ts would
		// reuse a config.js cached by an earlier test file, whose database path
		// differs, and the schema would land in the wrong file.
		storeRuntime = ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath: dbPath,
			}),
		)

		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const oneSecond = 1_000_000_000n

		const ingest = Effect.flatMap(TelemetryStore, (store) =>
			Effect.flatMap(
				store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{ key: "service.name", value: { stringValue: "test-api" } },
									{
										key: "deployment.environment.name",
										value: { stringValue: "local" },
									},
								],
							},
							scopeSpans: [
								{
									scope: { name: "test-scope" },
									spans: [
										{
											traceId: parseTraceId("trace-1"),
											spanId: parseSpanId("root-1"),
											name: "SessionProcessor.stream",
											kind: 2,
											startTimeUnixNano: String(nowNanos),
											endTimeUnixNano: String(nowNanos + 4n * oneSecond),
											attributes: [
												{
													key: "sessionID",
													value: { stringValue: "session-1" },
												},
												{ key: "modelID", value: { stringValue: "gpt-5.4" } },
											],
										},
										{
											traceId: parseTraceId("trace-1"),
											spanId: parseSpanId("child-1"),
											parentSpanId: "root-1",
											name: "tool.call",
											kind: 1,
											startTimeUnixNano: String(nowNanos + oneSecond),
											endTimeUnixNano: String(nowNanos + 2n * oneSecond),
											attributes: [
												{ key: "tool", value: { stringValue: "search" } },
											],
										},
									],
								},
							],
						},
						{
							resource: {
								attributes: [
									{ key: "service.name", value: { stringValue: "test-api" } },
									{
										key: "deployment.environment.name",
										value: { stringValue: "local" },
									},
								],
							},
							scopeSpans: [
								{
									scope: { name: "test-scope" },
									spans: [
										{
											traceId: parseTraceId("trace-2"),
											spanId: parseSpanId("root-2"),
											name: "SessionProcessor.stream",
											kind: 2,
											startTimeUnixNano: String(nowNanos + 10n * oneSecond),
											endTimeUnixNano: String(nowNanos + 12n * oneSecond),
											status: { code: 2 },
											attributes: [
												{
													key: "sessionID",
													value: { stringValue: "session-2" },
												},
												{ key: "modelID", value: { stringValue: "gpt-5.4" } },
											],
										},
									],
								},
							],
						},
					],
				}),
				() =>
					store.ingestLogs({
						resourceLogs: [
							{
								resource: {
									attributes: [
										{ key: "service.name", value: { stringValue: "test-api" } },
									],
								},
								scopeLogs: [
									{
										scope: { name: "app" },
										logRecords: [
											{
												timeUnixNano: String(nowNanos + 500_000_000n),
												severityText: "INFO",
												traceId: parseTraceId("trace-1"),
												spanId: parseSpanId("child-1"),
												body: { stringValue: "tool call started" },
												attributes: [
													{ key: "tool", value: { stringValue: "search" } },
												],
											},
											{
												timeUnixNano: String(nowNanos + 11n * oneSecond),
												severityText: "ERROR",
												traceId: parseTraceId("trace-2"),
												spanId: parseSpanId("root-2"),
												body: { stringValue: "stream failed" },
												attributes: [
													{ key: "tool", value: { stringValue: "none" } },
												],
											},
										],
									},
								],
							},
						],
					}),
			).pipe(
				Effect.flatMap(() =>
					Effect.flatMap(TelemetryStore, (store) =>
						store.ingestTraces({
							resourceSpans: [
								{
									resource: {
										attributes: [
											{
												key: "service.name",
												value: { stringValue: "test-api" },
											},
										],
									},
									scopeSpans: [
										{
											scope: { name: "ai" },
											spans: [
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("ai-stream-1"),
													name: "ai.streamText",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 20n * oneSecond),
													endTimeUnixNano: String(nowNanos + 40n * oneSecond),
													attributes: [
														{
															key: "ai.operationId",
															value: { stringValue: "ai.streamText" },
														},
														{
															key: "gen_ai.operation.name",
															value: { stringValue: "chat" },
														},
														{
															key: "ai.telemetry.functionId",
															value: { stringValue: "session.llm" },
														},
														{
															key: "ai.model.provider",
															value: { stringValue: "openai.responses" },
														},
														{
															key: "ai.model.id",
															value: { stringValue: "gpt-5.4" },
														},
														{
															key: "ai.telemetry.metadata.sessionId",
															value: { stringValue: "ses_test123" },
														},
														{
															key: "ai.telemetry.metadata.userId",
															value: { stringValue: "kit" },
														},
														{
															key: "ai.prompt.messages",
															value: {
																stringValue:
																	'[{"role":"user","content":"Tell me a joke about programming"}]',
															},
														},
														{
															key: "ai.response.text",
															value: {
																stringValue:
																	"Why do programmers prefer dark mode? Because light attracts bugs!",
															},
														},
														{
															key: "ai.response.finishReason",
															value: { stringValue: "stop" },
														},
														{
															key: "ai.usage.inputTokens",
															value: { stringValue: "150" },
														},
														{
															key: "ai.usage.outputTokens",
															value: { stringValue: "42" },
														},
														{
															key: "ai.usage.totalTokens",
															value: { stringValue: "192" },
														},
														{
															key: "ai.usage.cachedInputTokens",
															value: { stringValue: "100" },
														},
														{
															key: "ai.response.msToFirstChunk",
															value: { stringValue: "500.5" },
														},
														{
															key: "ai.response.msToFinish",
															value: { stringValue: "20000" },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("ai-stream-1-do"),
													parentSpanId: "ai-stream-1",
													name: "ai.streamText.doStream",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 21n * oneSecond),
													endTimeUnixNano: String(nowNanos + 39n * oneSecond),
													attributes: [
														{
															key: "ai.operationId",
															value: { stringValue: "ai.streamText.doStream" },
														},
														{
															key: "ai.telemetry.functionId",
															value: { stringValue: "session.llm" },
														},
														{
															key: "ai.model.provider",
															value: { stringValue: "openai.responses" },
														},
														{
															key: "ai.model.id",
															value: { stringValue: "gpt-5.4" },
														},
														{
															key: "ai.telemetry.metadata.sessionId",
															value: { stringValue: "ses_test123" },
														},
														{
															key: "ai.prompt.messages",
															value: {
																stringValue:
																	'[{"role":"user","content":"Tell me a joke about programming"}]',
															},
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("ai-tool-1"),
													parentSpanId: "ai-stream-1",
													name: "execute_tool bash",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 25n * oneSecond),
													endTimeUnixNano: String(nowNanos + 26n * oneSecond),
													attributes: [
														{
															key: "ai.operationId",
															value: { stringValue: "ai.toolCall" },
														},
														{
															key: "ai.toolCall.name",
															value: { stringValue: "bash" },
														},
														{
															key: "gen_ai.operation.name",
															value: { stringValue: "execute_tool" },
														},
														{
															key: "gen_ai.conversation.id",
															value: { stringValue: "ses_genai_tool" },
														},
														{
															key: "gen_ai.tool.name",
															value: { stringValue: "bash-genai" },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("ai-stream-2"),
													name: "ai.generateText",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 50n * oneSecond),
													endTimeUnixNano: String(nowNanos + 55n * oneSecond),
													status: { code: 2 },
													attributes: [
														{
															key: "ai.operationId",
															value: { stringValue: "ai.generateText" },
														},
														{
															key: "ai.telemetry.functionId",
															value: { stringValue: "session.llm" },
														},
														{
															key: "ai.model.provider",
															value: { stringValue: "anthropic" },
														},
														{
															key: "ai.model.id",
															value: { stringValue: "claude-opus-4" },
														},
														{
															key: "ai.telemetry.metadata.sessionId",
															value: { stringValue: "ses_test456" },
														},
														{
															key: "ai.prompt.messages",
															value: {
																stringValue:
																	'[{"role":"user","content":"Summarize this"}]',
															},
														},
														{
															key: "ai.response.text",
															value: { stringValue: "Error: rate limited" },
														},
														{
															key: "ai.response.finishReason",
															value: { stringValue: "error" },
														},
														{
															key: "ai.usage.inputTokens",
															value: { stringValue: "80" },
														},
														{
															key: "ai.usage.outputTokens",
															value: { stringValue: "10" },
														},
														{
															key: "ai.usage.totalTokens",
															value: { stringValue: "90" },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("ai-tool-legacy"),
													parentSpanId: "ai-stream-2",
													name: "ai.toolCall",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 51n * oneSecond),
													endTimeUnixNano: String(nowNanos + 52n * oneSecond),
													attributes: [],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("genai-chat"),
													parentSpanId: "ai-stream-2",
													name: "chat anthropic.claude",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 60n * oneSecond),
													endTimeUnixNano: String(nowNanos + 62n * oneSecond),
													attributes: [
														{
															key: "gen_ai.operation.name",
															value: { stringValue: "chat" },
														},
														{
															key: "gen_ai.conversation.id",
															value: { stringValue: "ses_genai_chat" },
														},
														{
															key: "gen_ai.system",
															value: { stringValue: "anthropic" },
														},
														{
															key: "gen_ai.request.model",
															value: { stringValue: "claude-sonnet-4" },
														},
														{
															key: "gen_ai.response.finish_reasons",
															value: { stringValue: "end_turn" },
														},
														{
															key: "gen_ai.usage.input_tokens",
															value: { stringValue: "120" },
														},
														{
															key: "gen_ai.usage.output_tokens",
															value: { stringValue: "30" },
														},
														{
															key: "gen_ai.input.messages",
															value: {
																stringValue:
																	'[{"role":"user","content":"Summarize the changelog"}]',
															},
														},
														{
															key: "gen_ai.output.messages",
															value: { stringValue: "Three fixes landed." },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("genai-tool-2"),
													parentSpanId: "genai-chat",
													name: "execute_tool web_search",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 60_500_000_000n),
													endTimeUnixNano: String(nowNanos + 61n * oneSecond),
													attributes: [
														{
															key: "gen_ai.operation.name",
															value: { stringValue: "execute_tool" },
														},
														{
															key: "gen_ai.tool.name",
															value: { stringValue: "web-search" },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("dual-span"),
													parentSpanId: "ai-stream-2",
													name: "openai.chat",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 65n * oneSecond),
													endTimeUnixNano: String(nowNanos + 66n * oneSecond),
													attributes: [
														{
															key: "ai.operationId",
															value: { stringValue: "ai.generateText" },
														},
														{
															key: "gen_ai.operation.name",
															value: { stringValue: "chat" },
														},
													],
												},
												{
													traceId: parseTraceId("trace-ai"),
													spanId: parseSpanId("genai-system-only"),
													parentSpanId: "ai-stream-2",
													name: "openai.chat",
													kind: 1,
													startTimeUnixNano: String(nowNanos + 67n * oneSecond),
													endTimeUnixNano: String(nowNanos + 68n * oneSecond),
													attributes: [
														{
															key: "gen_ai.system",
															value: { stringValue: "openai" },
														},
														{
															key: "gen_ai.request.model",
															value: { stringValue: "o4-mini" },
														},
													],
												},
											],
										},
									],
								},
							],
						}),
					),
				),
			),
		)

		await storeRuntime.runPromise(
			ingest.pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
	})

	afterAll(async () => {
		await storeRuntime.dispose()
		rmSync(tempDir, { recursive: true, force: true })
		if (previousDatabasePath === undefined)
			delete process.env.MOTEL_OTEL_DB_PATH
		else process.env.MOTEL_OTEL_DB_PATH = previousDatabasePath
		if (previousRetentionHours === undefined)
			delete process.env.MOTEL_OTEL_RETENTION_HOURS
		else process.env.MOTEL_OTEL_RETENTION_HOURS = previousRetentionHours
	})

	it("creates fresh DBs with auto_vacuum=INCREMENTAL", () => {
		// Headline regression test: PRAGMA auto_vacuum is a header-level
		// setting that only takes effect when set BEFORE the first CREATE
		// TABLE, or after a full VACUUM. The previous code set it AFTER
		// schema init, so every motel DB ever created had auto_vacuum=NONE
		// and incremental_vacuum was silently a no-op — the documented
		// mechanism behind the 17GB telemetry.sqlite this test exists to
		// prevent.
		const probe = new Database(dbPath, { readonly: true })
		try {
			const mode = (
				probe.query(`PRAGMA auto_vacuum`).get() as { auto_vacuum: number }
			).auto_vacuum
			expect(mode).toBe(2) // 2 = INCREMENTAL
		} finally {
			probe.close()
		}
	})

	it("incremental_vacuum reclaims pages back to the OS after deletes", () => {
		// Proves the full reclaim chain works on the real schema: DELETE
		// → wal_checkpoint → incremental_vacuum → page_count drops. With
		// the previous auto_vacuum=NONE bug, page_count would not change
		// no matter how many incremental_vacuum calls were made.
		// Operate on a copy of the seed DB so we don't destroy state that
		// later tests rely on. Checkpoint first so the copy is consistent.
		const sourceProbe = new Database(dbPath)
		try {
			sourceProbe.exec(`PRAGMA wal_checkpoint(TRUNCATE);`)
		} finally {
			sourceProbe.close()
		}
		const clonePath = join(tempDir, "telemetry-vacuum-clone.sqlite")
		copyFileSync(dbPath, clonePath)
		const probe = new Database(clonePath)
		try {
			probe.exec(`PRAGMA busy_timeout = 5000;`)

			// Bulk-insert filler so we have enough pages to make truncation
			// observable. SQLite frees pages whole-page-at-a-time, so a tiny
			// fixture (a handful of partial pages) won't yield a measurable
			// page_count delta. 1000 rows × ~600 bytes = ~600KB ≈ 150 pages.
			const stmt = probe.prepare(
				`INSERT INTO spans (trace_id, span_id, parent_span_id, service_name, scope_name, operation_name, kind, start_time_ms, end_time_ms, duration_ms, status, attributes_json, resource_json, events_json) VALUES (?, ?, NULL, 'vac', 'scope', 'op', 'INTERNAL', 0, 0, 0, 'OK', '{}', '{}', '[]')`,
			)
			probe.exec(`BEGIN IMMEDIATE;`)
			const filler = "x".repeat(512)
			for (let i = 0; i < 1000; i++) {
				stmt.run(
					`v${i.toString().padStart(8, "0")}-${filler.slice(0, 40)}`,
					`s${i.toString(16).padStart(15, "0")}`,
				)
			}
			probe.exec(`COMMIT;`)

			const pageCountBefore = (
				probe.query(`PRAGMA page_count`).get() as { page_count: number }
			).page_count
			expect(pageCountBefore).toBeGreaterThan(50)

			probe.exec(`DELETE FROM spans WHERE service_name = 'vac';`)

			const freelistAfterDelete = (
				probe.query(`PRAGMA freelist_count`).get() as { freelist_count: number }
			).freelist_count
			expect(freelistAfterDelete).toBeGreaterThan(0)

			probe.exec(`PRAGMA wal_checkpoint(RESTART);`)
			probe.exec(`PRAGMA incremental_vacuum;`)
			probe.exec(`PRAGMA wal_checkpoint(TRUNCATE);`)

			const pageCountAfter = (
				probe.query(`PRAGMA page_count`).get() as { page_count: number }
			).page_count
			const freelistAfter = (
				probe.query(`PRAGMA freelist_count`).get() as { freelist_count: number }
			).freelist_count
			expect(pageCountAfter).toBeLessThan(pageCountBefore)
			expect(freelistAfter).toBeLessThan(freelistAfterDelete)
		} finally {
			probe.close()
		}
	})

	it("retention prunes old correlated orphan logs and preserves recent logs", async () => {
		const oldNanos = BigInt(Date.now() - 200 * 60 * 60 * 1000) * 1_000_000n
		const recentNanos = BigInt(Date.now()) * 1_000_000n
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				Effect.andThen(
					store.ingestLogs({
						resourceLogs: [
							{
								resource: {
									attributes: [
										{
											key: "service.name",
											value: { stringValue: "retention-test" },
										},
									],
								},
								scopeLogs: [
									{
										logRecords: [
											{
												traceId: parseTraceId("missing-old-trace"),
												timeUnixNano: String(oldNanos),
												body: { stringValue: "expired-correlated-log" },
											},
											{
												traceId: parseTraceId("missing-recent-trace"),
												timeUnixNano: String(recentNanos),
												body: { stringValue: "recent-correlated-log" },
											},
										],
									},
								],
							},
						],
					}),
					store.runRetentionNow,
				),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const probe = new Database(dbPath, { readonly: true })
		try {
			const oldCount = (
				probe
					.query(
						`SELECT COUNT(*) AS c FROM logs WHERE body = 'expired-correlated-log'`,
					)
					.get() as { c: number }
			).c
			const recentCount = (
				probe
					.query(
						`SELECT COUNT(*) AS c FROM logs WHERE body = 'recent-correlated-log'`,
					)
					.get() as { c: number }
			).c
			expect(oldCount).toBe(0)
			expect(recentCount).toBe(1)
		} finally {
			probe.close()
		}
	})

	it("retention cleans orphan log attributes and indexed bodies follow log deletes", async () => {
		const probe = new Database(dbPath)
		try {
			probe
				.query(
					`INSERT INTO log_attributes(log_id, key, value) VALUES (?, 'orphan', 'value')`,
				)
				.run(9_999_999)
			const inserted = probe
				.query(
					`INSERT INTO logs (service_name, severity_text, timestamp_ms, body, attributes_json, resource_json) VALUES ('orphan-svc', 'INFO', ?, 'orphanbodyterm', '{}', '{}') RETURNING id`,
				)
				.get(Date.now()) as { id: number }
			probe.query(`DELETE FROM logs WHERE id = ?`).run(inserted.id)
		} finally {
			probe.close()
		}

		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.runRetentionNow).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)

		const check = new Database(dbPath, { readonly: true })
		try {
			expect(
				(
					check
						.query(
							`SELECT COUNT(*) AS c FROM log_attributes WHERE log_id = 9999999`,
						)
						.get() as { c: number }
				).c,
			).toBe(0)
			expect(
				(
					check
						.query(
							`SELECT COUNT(*) AS c FROM log_body_fts WHERE log_body_fts MATCH 'orphanbodyterm'`,
						)
						.get() as { c: number }
				).c,
			).toBe(0)
		} finally {
			check.close()
		}
	})

	it("does not rewrite legacy auto_vacuum databases on startup", async () => {
		const legacyPath = join(tempDir, "legacy-no-vacuum.sqlite")
		const legacy = new Database(legacyPath)
		legacy.exec(
			`PRAGMA auto_vacuum = NONE; CREATE TABLE legacy(value TEXT); INSERT INTO legacy VALUES ('kept');`,
		)
		legacy.close()

		const open = Bun.spawn({
			cmd: [
				process.execPath,
				"-e",
				`const { Effect } = await import('effect'); const { storeRuntime } = await import('./src/runtime.ts'); const { TelemetryStore } = await import('./src/services/telemetry/TelemetryStore.ts'); await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.listServices)); await storeRuntime.dispose()`,
			],
			cwd: process.cwd(),
			env: { ...process.env, MOTEL_OTEL_DB_PATH: legacyPath },
			stdout: "ignore",
			stderr: "pipe",
		})
		expect(await open.exited).toBe(0)

		const probe = new Database(legacyPath, { readonly: true })
		try {
			expect(
				(probe.query(`PRAGMA auto_vacuum`).get() as { auto_vacuum: number })
					.auto_vacuum,
			).toBe(0)
			expect(
				(probe.query(`SELECT value FROM legacy`).get() as { value: string })
					.value,
			).toBe("kept")
		} finally {
			probe.close()
		}
	})

	it("incrementally backfills historical AI FTS content", async () => {
		const historicalPath = join(tempDir, "historical-fts.sqlite")
		const seedScript = `
			const { Effect } = await import('effect')
			const { storeRuntime } = await import('./src/runtime.ts')
			const { TelemetryStore } = await import('./src/services/telemetry/TelemetryStore.ts')
			await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.ingestTraces({ resourceSpans: [{ resource: { attributes: [{ key: 'service.name', value: { stringValue: 'historical-fts' } }] }, scopeSpans: [{ spans: [{ traceId: 'historical-trace', spanId: 'historical-span', name: 'ai.generateText', startTimeUnixNano: '1', endTimeUnixNano: '2', attributes: [{ key: 'ai.response.text', value: { stringValue: 'historical-backfill-token' } }] }] }] }] })))
			await storeRuntime.dispose()
		`
		const seed = Bun.spawn({
			cmd: [process.execPath, "-e", seedScript],
			cwd: process.cwd(),
			env: { ...process.env, MOTEL_OTEL_DB_PATH: historicalPath },
			stdout: "ignore",
			stderr: "pipe",
		})
		expect(await seed.exited).toBe(0)

		const damage = new Database(historicalPath)
		damage
			.query(`INSERT INTO span_attr_fts(span_attr_fts) VALUES ('delete-all')`)
			.run()
		damage
			.query(`DELETE FROM motel_maintenance WHERE key = 'span_attr_fts_v1'`)
			.run()
		damage.close()

		const repair = Bun.spawn({
			cmd: [
				process.execPath,
				"-e",
				`const { Effect } = await import('effect'); const { storeRuntime } = await import('./src/runtime.ts'); const { TelemetryStore } = await import('./src/services/telemetry/TelemetryStore.ts'); await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.listServices)); await Bun.sleep(500); await storeRuntime.dispose()`,
			],
			cwd: process.cwd(),
			env: { ...process.env, MOTEL_OTEL_DB_PATH: historicalPath },
			stdout: "ignore",
			stderr: "pipe",
		})
		expect(await repair.exited).toBe(0)

		const probe = new Database(historicalPath, { readonly: true })
		try {
			const match = (
				probe
					.query(
						`SELECT COUNT(*) AS c FROM span_attr_fts WHERE span_attr_fts MATCH 'historical'`,
					)
					.get() as { c: number }
			).c
			const marker = (
				probe
					.query(
						`SELECT value FROM motel_maintenance WHERE key = 'span_attr_fts_v1'`,
					)
					.get() as { value: string }
			).value
			expect(match).toBe(1)
			expect(marker.startsWith("keys:")).toBe(true)
			expect(marker).toContain("ai.prompt")
		} finally {
			probe.close()
		}
	})

	it("filters traces by attr.* fields", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchTraces({
					serviceName: "test-api",
					attributeFilters: {
						sessionID: "session-1",
						"deployment.environment.name": "local",
					},
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.traceId).toBe(parseTraceId("trace-1"))
	})

	it("looks up a span directly by spanId", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getSpan(parseSpanId("child-1")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result?.traceId).toBe(parseTraceId("trace-1"))
		expect(result?.rootOperationName).toBe("SessionProcessor.stream")
		expect(result?.span.operationName).toBe("tool.call")
		expect(result?.span.depth).toBe(1)
	})

	it("returns trace details through the query worker when spans share empty event arrays", async () => {
		const workerDbPath = join(tempDir, "query-worker-shared-events.sqlite")
		const script = `
			const { Effect, ManagedRuntime } = await import("effect")
			const { storeRuntime } = await import("./src/runtime.ts")
			const { TelemetryStore, TelemetryStoreReadonly } = await import("./src/services/telemetry/TelemetryStore.ts")
			await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.ingestTraces({
				resourceSpans: [{
					resource: { attributes: [{ key: "service.name", value: { stringValue: "worker-repro" } }] },
					scopeSpans: [{ spans: [
						{ traceId: "shared-trace", spanId: "root", name: "root", startTimeUnixNano: "1", endTimeUnixNano: "3" },
						{ traceId: "shared-trace", spanId: "child", parentSpanId: "root", name: "child", startTimeUnixNano: "2", endTimeUnixNano: "3" },
					] }],
				}],
			})))
			await storeRuntime.dispose()
			const { ReadonlyStoreBridgeLive } = await import("./src/services/query/readonlyStoreBridge.ts")
			const queryRuntime = ManagedRuntime.make(ReadonlyStoreBridgeLive)
			try {
				const trace = await queryRuntime.runPromise(Effect.flatMap(TelemetryStoreReadonly, (store) => store.getTrace("shared-trace")))
				if (trace?.spans.length !== 2) throw new Error("Expected two spans")
			} finally {
				await queryRuntime.dispose()
			}
		`
		const child = Bun.spawn({
			cmd: [process.execPath, "-e", script],
			cwd: process.cwd(),
			env: { ...process.env, MOTEL_OTEL_DB_PATH: workerDbPath },
			stdout: "ignore",
			stderr: "pipe",
		})
		const [exitCode, stderr] = await Promise.all([
			child.exited,
			new Response(child.stderr).text(),
		])
		expect(exitCode, stderr).toBe(0)
	})

	it("round-trips the typed query RPCs through the worker", async () => {
		const workerDbPath = join(tempDir, "query-worker-typed-rpcs.sqlite")
		const script = `
			const { Effect, ManagedRuntime } = await import("effect")
			const { storeRuntime } = await import("./src/runtime.ts")
			const { TelemetryStore, TelemetryStoreReadonly } = await import("./src/services/telemetry/TelemetryStore.ts")
			const nowMs = Date.now()
			const nanos = (ms) => String(BigInt(ms) * 1_000_000n)
			await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.ingestTraces({
				resourceSpans: [{
					resource: { attributes: [{ key: "service.name", value: { stringValue: "typed-query" } }] },
					scopeSpans: [{ spans: [
						{ traceId: "typed-trace", spanId: "root", name: "root", startTimeUnixNano: nanos(nowMs - 10), endTimeUnixNano: nanos(nowMs) },
						{ traceId: "typed-trace", spanId: "child", parentSpanId: "root", name: "child", startTimeUnixNano: nanos(nowMs - 5), endTimeUnixNano: nanos(nowMs) },
					] }],
				}],
			})))
			await storeRuntime.runPromise(Effect.flatMap(TelemetryStore, (store) => store.ingestLogs({
				resourceLogs: [{
					resource: { attributes: [{ key: "service.name", value: { stringValue: "typed-query" } }] },
					scopeLogs: [{ logRecords: [
						{ timeUnixNano: nanos(nowMs), severityText: "INFO", body: { stringValue: "typed log" }, traceId: "typed-trace", spanId: "root" },
					] }],
				}],
			})))
			await storeRuntime.dispose()
			const { ReadonlyStoreBridgeLive } = await import("./src/services/query/readonlyStoreBridge.ts")
			const queryRuntime = ManagedRuntime.make(ReadonlyStoreBridgeLive)
			const run = (write) => queryRuntime.runPromise(Effect.flatMap(TelemetryStoreReadonly, write))
			try {
				const services = await run((store) => store.listServices)
				if (!services.includes("typed-query")) throw new Error("Expected typed-query service")
				const summaries = await run((store) => store.listTraceSummaries("typed-query", { limit: 10 }))
				if (summaries.length !== 1 || summaries[0].traceId !== "typed-trace") throw new Error("Bad summaries")
				const traces = await run((store) => store.listRecentTraces("typed-query", { limit: 10 }))
				if (traces.length !== 1 || traces[0].spans.length !== 2) throw new Error("Bad traces")
				if (!(traces[0].startedAt instanceof Date)) throw new Error("startedAt lost its Date")
				const trace = await run((store) => store.getTrace("typed-trace"))
				if (trace?.spans.length !== 2) throw new Error("Bad trace detail")
				const spans = await run((store) => store.listTraceSpans("typed-trace"))
				if (spans.length !== 2) throw new Error("Bad spans")
				const searched = await run((store) => store.searchSpans({ serviceName: "typed-query", limit: 10 }))
				if (searched.length !== 2) throw new Error("Bad span search")
				const logs = await run((store) => store.searchLogs({ serviceName: "typed-query", body: "typed", limit: 10 }))
				if (logs.length !== 1 || logs[0].body !== "typed log") throw new Error("Bad log search")
				if (!(logs[0].timestamp instanceof Date)) throw new Error("timestamp lost its Date")
				const recentLogs = await run((store) => store.listRecentLogs("typed-query"))
				if (recentLogs.length !== 1) throw new Error("Bad recent logs")
				const facets = await run((store) => store.listFacets({ type: "logs", field: "service", limit: 10 }))
				if (facets.length !== 1 || facets[0].value !== "typed-query") throw new Error("Bad facets")
			} finally {
				await queryRuntime.dispose()
			}
		`
		const child = Bun.spawn({
			cmd: [process.execPath, "-e", script],
			cwd: process.cwd(),
			env: { ...process.env, MOTEL_OTEL_DB_PATH: workerDbPath },
			stdout: "ignore",
			stderr: "pipe",
		})
		const [exitCode, stderr] = await Promise.all([
			child.exited,
			new Response(child.stderr).text(),
		])
		expect(exitCode, stderr).toBe(0)
	})

	it("uses the canonical earliest root when directly looking up a later root span", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getSpan(parseSpanId("ai-stream-2")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result?.traceId).toBe(parseTraceId("trace-ai"))
		expect(result?.span.operationName).toBe("ai.generateText")
		expect(result?.rootOperationName).toBe("ai.streamText")
	})

	it("filters logs by spanId", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({
					spanId: parseSpanId("child-1"),
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.body).toBe("tool call started")
	})

	it("searches spans by operation, parent operation, and attr filters", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchSpans({
					serviceName: "test-api",
					operation: "tool.call",
					parentOperation: "SessionProcessor.stream",
					attributeFilters: {
						tool: "search",
					},
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.traceId).toBe(parseTraceId("trace-1"))
		expect(result[0]?.span.operationName).toBe("tool.call")
		expect(result[0]?.parentOperationName).toBe("SessionProcessor.stream")
	})

	it("lists spans for a trace", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.listTraceSpans(parseTraceId("trace-1")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2)
		expect(result[0]?.traceId).toBe(parseTraceId("trace-1"))
	})

	it("documents the span lookup route in OpenAPI", () => {
		expect(motelOpenApiSpec.paths["/api/spans/{spanId}"]).toBeDefined()
	})

	it("aggregates trace stats by operation", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.traceStats({
					groupBy: "operation",
					agg: "avg_duration",
					serviceName: "test-api",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.length).toBeGreaterThanOrEqual(1)
		const sessionOp = result.find((r) => r.group === "SessionProcessor.stream")
		expect(sessionOp).toBeDefined()
		expect(sessionOp?.count).toBe(2)
		expect(sessionOp?.value).toBe(3000)
	})

	it("aggregates log stats by severity", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.logStats({
					groupBy: "severity",
					agg: "count",
					serviceName: "test-api",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2)
		const errorGroup = result.find((r) => r.group === "ERROR")
		const infoGroup = result.find((r) => r.group === "INFO")
		expect(errorGroup?.value).toBe(1)
		expect(infoGroup?.value).toBe(1)
	})

	it("documents the stats routes in OpenAPI", () => {
		expect(motelOpenApiSpec.paths["/api/traces/stats"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/logs/stats"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/spans/{spanId}/logs"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/spans/search"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/traces/{traceId}/spans"]).toBeDefined()
	})

	it("lists trace summaries without loading spans", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.listTraceSummaries(null),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(3) // trace-1, trace-2, trace-ai
		// Ordered by start time descending — trace-ai is most recent
		expect(result[0]?.traceId).toBe(parseTraceId("trace-ai"))
		// Summary fields are correct for the original trace
		const trace1 = result.find((r) => r.traceId === "trace-1")
		expect(trace1?.serviceName).toBe("test-api")
		expect(trace1?.rootOperationName).toBe("SessionProcessor.stream")
		expect(trace1?.spanCount).toBe(2)
		expect(trace1?.durationMs).toBe(4000)
	})

	it("lists trace summaries filtered by service", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.listTraceSummaries("test-api"),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(3) // all traces are test-api
	})

	it("searches trace summaries with status filter", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchTraceSummaries({
					serviceName: "test-api",
					status: "error",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2) // trace-2 and trace-ai (ai.generateText has error status)
		expect(result.some((r) => r.traceId === "trace-2")).toBe(true)
	})

	it("searches trace summaries with attribute filters", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchTraceSummaries({
					serviceName: "test-api",
					attributeFilters: { sessionID: "session-1" },
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.traceId).toBe(parseTraceId("trace-1"))
	})

	it("searches trace summaries with operation filter", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchTraceSummaries({
					serviceName: "test-api",
					operation: "tool.call",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.traceId).toBe(parseTraceId("trace-1"))
	})

	it("derives severity text from severityNumber when severityText is absent", async () => {
		const nanos = (ms: number) => String(BigInt(ms) * 1_000_000n)
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestLogs({
					resourceLogs: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "severity-number-test" },
									},
								],
							},
							scopeLogs: [
								{
									logRecords: [
										{
											timeUnixNano: nanos(Date.now()),
											severityNumber: 17,
											body: { stringValue: "number-only error" },
										},
									],
								},
							],
						},
					],
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({ serviceName: "severity-number-test" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.severityText).toBe("ERROR")
	})

	it("filters logs by severity", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({ serviceName: "test-api", severity: "ERROR" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.body).toBe("stream failed")
		expect(result[0]?.severityText).toBe("ERROR")
	})

	it("filters logs by severity case-insensitively", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({ serviceName: "test-api", severity: "error" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.severityText).toBe("ERROR")
	})

	describe("mixed-case stored log severities", () => {
		const serviceName = "severity-case-test"
		const severities = ["Info", "INFO", "info", "Error"]

		beforeAll(async () => {
			await storeRuntime.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.ingestLogs({
						resourceLogs: [
							{
								resource: {
									attributes: [
										{
											key: "service.name",
											value: { stringValue: serviceName },
										},
									],
								},
								scopeLogs: [
									{
										logRecords: severities.map((severityText, index) => ({
											timeUnixNano: String(BigInt(Date.now()) * 1_000_000n),
											severityText,
											body: { stringValue: `severity-case-${index}` },
											attributes: [
												{
													key: "batch",
													value: {
														stringValue: index < 2 ? "included" : "excluded",
													},
												},
											],
										})),
									},
								],
							},
						],
					}),
				).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
			)
		})

		for (const severity of ["INFO", "Info", "info"]) {
			it(`filters ${severity} without changing returned severity text`, async () => {
				const logs = await storeRuntime.runPromise(
					Effect.flatMap(TelemetryStore, (store) =>
						store.searchLogs({ serviceName, severity }),
					),
				)
				expect(logs.map((log) => log.severityText).sort()).toEqual([
					"INFO",
					"Info",
					"info",
				])
			})
		}

		it("groups severity variants in SQL stats", async () => {
			const stats = await storeRuntime.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.logStats({ serviceName, groupBy: "severity", agg: "count" }),
				),
			)
			expect(stats).toEqual([
				{ group: "INFO", value: 3, count: 3 },
				{ group: "ERROR", value: 1, count: 1 },
			])
		})

		it("groups severity variants in attribute-filtered stats", async () => {
			const stats = await storeRuntime.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.logStats({
						serviceName,
						groupBy: "severity",
						agg: "count",
						attributeFilters: { batch: "included" },
					}),
				),
			)
			expect(stats).toEqual([{ group: "INFO", value: 2, count: 2 }])
		})

		it("indexes case-insensitive severity searches", () => {
			const probe = new Database(dbPath, { readonly: true })
			try {
				const plan = probe
					.query<{ detail: string }, [string, number, number]>(`
					EXPLAIN QUERY PLAN SELECT * FROM logs
					WHERE severity_text = ? COLLATE NOCASE AND timestamp_ms >= ?
					ORDER BY timestamp_ms DESC, id DESC LIMIT ?
				`)
					.all("INFO", 0, 80)
				expect(
					plan.some((row) =>
						row.detail.includes(
							"idx_logs_severity_nocase_time (severity_text=?",
						),
					),
				).toBe(true)
			} finally {
				probe.close()
			}
		})

		it("groups severity facets without changing persisted text", async () => {
			const facets = await storeRuntime.runPromise(
				Effect.flatMap(TelemetryStore, (store) =>
					store.listFacets({ serviceName, type: "logs", field: "severity" }),
				),
			)
			expect(facets).toEqual([
				{ value: "INFO", count: 3 },
				{ value: "ERROR", count: 1 },
			])
			const probe = new Database(dbPath, { readonly: true })
			try {
				expect(
					probe
						.query(
							"SELECT severity_text FROM logs WHERE service_name = ? ORDER BY id",
						)
						.all(serviceName),
				).toEqual(severities.map((severity_text) => ({ severity_text })))
			} finally {
				probe.close()
			}
		})
	})

	it("searches log body case-insensitively", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({ serviceName: "test-api", body: "STREAM FAILED" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.body).toBe("stream failed")
	})

	it("searches spans by traceId", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchSpans({ traceId: parseTraceId("trace-1") }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2)
		expect(result.every((s) => s.traceId === "trace-1")).toBe(true)
	})

	it("searches spans with attrContains substring filter", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchSpans({
					serviceName: "test-api",
					attributeContainsFilters: { sessionID: "session" },
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		// Both root spans have sessionID containing "session"
		expect(result.length).toBeGreaterThanOrEqual(2)
	})

	it("searches spans with attrContains case-insensitively", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchSpans({
					serviceName: "test-api",
					attributeContainsFilters: { modelID: "GPT" },
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		// modelID is "gpt-5.4", searching "GPT" should match case-insensitively
		expect(result.length).toBeGreaterThanOrEqual(2)
	})

	it("searches logs with attrContains substring filter", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({
					serviceName: "test-api",
					attributeContainsFilters: { tool: "sea" },
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.body).toBe("tool call started")
	})

	it("combines severity and body filters", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({
					serviceName: "test-api",
					severity: "INFO",
					body: "tool",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.body).toBe("tool call started")
	})

	it("computes facet status without N+1 queries", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.listFacets({
					type: "traces",
					field: "status",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2)
		const errorFacet = result.find((r) => r.value === "error")
		const okFacet = result.find((r) => r.value === "ok")
		expect(errorFacet?.count).toBe(2) // trace-2 and trace-ai
		expect(okFacet?.count).toBe(1)
	})

	it("computes logStats with SQL aggregation", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.logStats({
					groupBy: "service",
					agg: "count",
					serviceName: "test-api",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.group).toBe("test-api")
		expect(result[0]?.value).toBe(2)
	})

	it("computes traceStats count via SQL", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.traceStats({
					groupBy: "status",
					agg: "count",
					serviceName: "test-api",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(2)
		const errorGroup = result.find((r) => r.group === "error")
		const okGroup = result.find((r) => r.group === "ok")
		expect(errorGroup?.count).toBe(2) // trace-2 and trace-ai
		expect(okGroup?.count).toBe(1)
	})

	it("computes traceStats error_rate via SQL", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.traceStats({
					groupBy: "service",
					agg: "error_rate",
					serviceName: "test-api",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.group).toBe("test-api")
		// 2 error traces out of 3 total
		expect(result[0]?.value).toBeCloseTo(2 / 3, 5)
	})

	it("documents the docs routes in OpenAPI", () => {
		expect(motelOpenApiSpec.paths["/api/docs"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/docs/{name}"]).toBeDefined()
	})

	it("parses attr filters consistently for CLI-style args", () => {
		expect(isAttributeFilterToken("attr.sessionID=sess_123")).toBe(true)
		expect(isAttributeFilterToken("sessionID=sess_123")).toBe(false)
		expect(
			attributeFiltersFromArgs(["attr.sessionID=sess_123", "attr.tool=search"]),
		).toEqual({
			sessionID: "sess_123",
			tool: "search",
		})
	})

	it("parses attrContains filters for CLI-style args", () => {
		expect(isAttributeContainsToken("attrContains.ai.prompt=hello world")).toBe(
			true,
		)
		expect(isAttributeContainsToken("attr.key=exact")).toBe(false)
		expect(
			attributeContainsFiltersFromArgs([
				"attrContains.ai.prompt=hello",
				"attr.exact=match",
			]),
		).toEqual({
			"ai.prompt": "hello",
		})
	})

	it("attr filters exclude attrContains tokens", () => {
		const mixed = ["attr.key=exact", "attrContains.key=substring"]
		expect(attributeFiltersFromArgs(mixed)).toEqual({ key: "exact" })
		expect(attributeContainsFiltersFromArgs(mixed)).toEqual({
			key: "substring",
		})
	})

	// AI Call tests

	it("searches AI calls and returns compact summaries", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.searchAiCalls({})).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)

		expect(result).toHaveLength(7) // two AI SDK roots, three tool spans, one GenAI chat
		const streamCall = result.find((c) => c.spanId === "ai-stream-1")
		expect(streamCall).toBeDefined()
		expect(streamCall?.operation).toBe("streamText")
		expect(streamCall?.model).toBe("gpt-5.4")
		expect(streamCall?.provider).toBe("openai.responses")
		expect(streamCall?.sessionId).toBe("ses_test123")
		expect(streamCall?.userId).toBe("kit")
		expect(streamCall?.finishReason).toBe("stop")
		expect(streamCall?.promptPreview).toContain("Tell me a joke")
		expect(streamCall?.responsePreview).toContain("dark mode")
		expect(streamCall?.toolCallCount).toBe(1)
		expect(streamCall?.usage?.inputTokens).toBe(150)
		expect(streamCall?.usage?.outputTokens).toBe(42)
	})

	it("dedupes nested doStream spans from AI summaries", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ sessionId: "ses_test123" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.map((call) => call.spanId)).toEqual([
			parseSpanId("ai-stream-1"),
		])
		expect(result.map((call) => call.spanId)).not.toContain(
			parseSpanId("ai-stream-1-do"),
		)
	})

	it("filters AI calls by model", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ model: "claude-opus-4" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.model).toBe("claude-opus-4")
		expect(result[0]?.status).toBe("error")
	})

	it("filters AI calls by sessionId", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ sessionId: "ses_test123" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.spanId).toBe(parseSpanId("ai-stream-1"))
	})

	it("searches AI calls by text content", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ text: "joke about programming" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.spanId).toBe(parseSpanId("ai-stream-1"))
	})

	it("matches AI calls via words in the response text", async () => {
		// Verifies FTS indexes ai.response.text, not just ai.prompt*. The
		// seeded ai-stream-2 has response "Error: rate limited".
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ text: "rate limited" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(result.map((r) => r.spanId)).toContain(parseSpanId("ai-stream-2"))
	})

	it("matches AI calls case-insensitively and with partial words", async () => {
		// unicode61 tokenizer is case-insensitive by default; prefix `*`
		// handles partial terms like `"PROG"` matching `"programming"`.
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ text: "PROG" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(result.map((r) => r.spanId)).toContain(parseSpanId("ai-stream-1"))
	})

	it("ignores FTS special characters without syntax errors", async () => {
		// FTS5 treats `"`, `*`, `-`, `:` as operators; toFtsQuery must
		// strip them so raw user input never crashes the query.
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ text: `"joke" - about:programming*` }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(result.map((r) => r.spanId)).toContain(parseSpanId("ai-stream-1"))
	})

	it("filters AI calls by operation type", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ operation: "generateText" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.operation).toBe("generateText")
	})

	it("recognizes GenAI execute_tool spans and conversation IDs", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ sessionId: "ses_genai_tool" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toHaveLength(1)
		expect(result[0]?.spanId).toBe(parseSpanId("ai-tool-1"))
		expect(result[0]?.operation).toBe("execute_tool")

		// The trace-scoped path keeps the spans source; it must match too.
		const scoped = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({
					traceId: parseTraceId("trace-ai"),
					sessionId: "ses_genai_tool",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(scoped.map((call) => call.spanId)).toEqual([
			parseSpanId("ai-tool-1"),
		])
	})

	it("includes GenAI chat spans that lack an AI SDK marker", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ sessionId: "ses_genai_chat" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.map((call) => call.spanId)).toEqual([
			parseSpanId("genai-chat"),
		])
		expect(result[0]?.operation).toBe("chat")

		const byOperation = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ operation: "chat" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(byOperation.map((call) => call.spanId)).toEqual([
			parseSpanId("genai-chat"),
		])
	})

	it("maps GenAI fields across summary, detail and stats", async () => {
		const byModel = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ model: "claude-sonnet-4" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(byModel.map((call) => call.spanId)).toEqual([
			parseSpanId("genai-chat"),
		])
		expect(byModel[0]?.provider).toBe("anthropic")
		expect(byModel[0]?.usage?.inputTokens).toBe(120)
		expect(byModel[0]?.usage?.outputTokens).toBe(30)
		expect(byModel[0]?.finishReason).toBe("end_turn")
		expect(byModel[0]?.promptPreview).toContain("Summarize the changelog")
		expect(byModel[0]?.responsePreview).toBe("Three fixes landed.")

		const detail = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("genai-chat")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(detail?.provider).toBe("anthropic")
		expect(detail?.model).toBe("claude-sonnet-4")
		expect(detail?.usage?.inputTokens).toBe(120)

		const bySession = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.aiCallStats({ groupBy: "sessionId", agg: "count" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(bySession.find((row) => row.group === "ses_genai_chat")?.count).toBe(
			1,
		)

		const tokens = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.aiCallStats({ groupBy: "model", agg: "total_input_tokens" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(tokens.find((row) => row.group === "claude-sonnet-4")?.value).toBe(
			120,
		)
	})

	it("detects a GenAI span from a system and model marker alone", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ model: "o4-mini" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.map((call) => call.spanId)).toEqual([
			parseSpanId("genai-system-only"),
		])
		expect(result[0]?.provider).toBe("openai")
	})

	it("excludes a GenAI marker on an AI SDK span from the call list", async () => {
		const list = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ operation: "chat" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(list.map((call) => call.spanId)).not.toContain(
			parseSpanId("dual-span"),
		)

		const detail = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("dual-span")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(detail).toBeNull()
	})

	it("filters GenAI calls by operation and stats by conversation", async () => {
		const calls = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchAiCalls({ operation: "execute_tool" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(calls.map((call) => call.spanId)).toEqual([
			parseSpanId("genai-tool-2"),
			parseSpanId("ai-tool-1"),
		])

		const stats = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.aiCallStats({
					groupBy: "status",
					agg: "count",
					sessionId: "ses_genai_tool",
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(stats).toEqual([{ group: "ok", value: 1, count: 1 }])
	})

	it("gets AI call detail with full payloads", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("ai-stream-1")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).not.toBeNull()
		expect(result?.model).toBe("gpt-5.4")
		expect(result?.promptMessages).toBeDefined()
		expect(result?.responseText).toContain("dark mode")
		expect(result?.toolCalls).toHaveLength(1)
		expect(result?.toolCalls[0]?.name).toBe("bash")
		expect(result?.usage?.inputTokens).toBe(150)
		expect(result?.timing.msToFirstChunk).toBe(500.5)
		expect(result?.timing.msToFinish).toBe(20000)
	})

	it("gets GenAI tool call detail by its renamed span id", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("ai-tool-1")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result?.operation).toBe("execute_tool")
		expect(result?.sessionId).toBe("ses_genai_tool")

		// No ai.toolCall.name on this child: the GenAI tool name is the fallback.
		const chat = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("genai-chat")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(chat?.toolCalls.map((tool) => tool.name)).toEqual(["web-search"])
	})

	it("returns null for non-AI span in getAiCall", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getAiCall(parseSpanId("root-1")),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result).toBeNull()
	})

	it("aggregates AI call stats by model", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.aiCallStats({ groupBy: "model", agg: "count" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.length).toBeGreaterThanOrEqual(2)
		const gpt = result.find((r) => r.group === "gpt-5.4")
		const claude = result.find((r) => r.group === "claude-opus-4")
		expect(gpt?.count).toBeGreaterThanOrEqual(1)
		expect(claude?.count).toBe(1)
	})

	it("aggregates AI call stats by status", async () => {
		const result = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.aiCallStats({ groupBy: "status", agg: "count" }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const okGroup = result.find((r) => r.group === "ok")
		const errorGroup = result.find((r) => r.group === "error")
		expect(okGroup).toBeDefined()
		expect(errorGroup).toBeDefined()
		expect(errorGroup?.count).toBe(1)
	})

	it("documents the AI routes in OpenAPI", () => {
		expect(motelOpenApiSpec.paths["/api/ai/calls"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/ai/calls/{spanId}"]).toBeDefined()
		expect(motelOpenApiSpec.paths["/api/ai/stats"]).toBeDefined()
	})

	it("lists services with recent child-span activity even when the root started earlier", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const oldRootNanos = nowNanos - 2n * 24n * 60n * 60n * 1_000_000_000n
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "active-child-only" },
									},
								],
							},
							scopeSpans: [
								{
									spans: [
										{
											traceId: parseTraceId("trace-active-child"),
											spanId: parseSpanId("old-root"),
											name: "old.root",
											startTimeUnixNano: String(oldRootNanos),
											endTimeUnixNano: String(oldRootNanos + 1_000_000n),
										},
										{
											traceId: parseTraceId("trace-active-child"),
											spanId: parseSpanId("recent-child"),
											parentSpanId: "old-root",
											name: "recent.child",
											startTimeUnixNano: String(nowNanos),
											endTimeUnixNano: String(nowNanos + 1_000_000n),
										},
									],
								},
							],
						},
					],
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const services = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.listServices).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)

		expect(services).toContain("active-child-only")
	})

	it("lists services by recent span or log activity", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const staleNanos = nowNanos - 30n * 60n * 60n * 1_000_000_000n
		const services = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				yield* store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "stale-only" },
									},
								],
							},
							scopeSpans: [
								{
									spans: [
										{
											traceId: parseTraceId("trace-stale-only"),
											spanId: parseSpanId("stale-span"),
											name: "stale.root",
											startTimeUnixNano: String(staleNanos),
											endTimeUnixNano: String(staleNanos + 1_000_000n),
										},
									],
								},
							],
						},
					],
				})
				yield* store.ingestLogs({
					resourceLogs: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "logs-only" },
									},
								],
							},
							scopeLogs: [
								{
									logRecords: [
										{
											timeUnixNano: String(nowNanos),
											body: { stringValue: "logs-only activity" },
										},
									],
								},
							],
						},
					],
				})
				return yield* store.listServices
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(services).toContain("logs-only")
		expect(services).not.toContain("stale-only")
		expect(services).toEqual([...services].sort())
	})

	it("lists services through index seeks instead of scanning the lookback window", () => {
		const probe = new Database(dbPath, { readonly: true })
		try {
			const plan = probe
				.query(`EXPLAIN QUERY PLAN ${listServicesSql()}`)
				.all(0, 0) as Array<{ detail: string }>
			const details = plan.map((row) => row.detail)
			expect(
				details.filter((detail) => /^SCAN (spans|logs|s|l)\b/.test(detail)),
			).toEqual([])
			expect(
				details.some((detail) =>
					detail.includes(
						"USING COVERING INDEX idx_spans_service_time (service_name=? AND start_time_ms>?)",
					),
				),
			).toBe(true)
			expect(
				details.some((detail) =>
					detail.includes(
						"USING COVERING INDEX idx_logs_service_time (service_name=? AND timestamp_ms>?)",
					),
				),
			).toBe(true)
		} finally {
			probe.close()
		}
	})

	it("stores equivalent queryable trace and log data for JSON and protobuf payloads", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const oneSecond = 1_000_000_000n
		const serviceName = "equivalence-service"
		const protobufTraceId = "0123456789abcdef0123456789abcdef"
		const protobufSpanId = "0123456789abcdef"
		const jsonTraceId = "11111111111111111111111111111111"
		const jsonSpanId = "2222222222222222"
		const jsonTraceIdBase64 = Buffer.from(jsonTraceId, "hex").toString("base64")
		const jsonSpanIdBase64 = Buffer.from(jsonSpanId, "hex").toString("base64")
		const sharedParentSpanId = "fedcba9876543210"

		const decodedTrace = decodeProtobufTraces(
			Buffer.from(traceFixture, "base64"),
		)
		const protobufTracePayload: OtlpTraceExportRequest = {
			resourceSpans: decodedTrace.resourceSpans?.map((resourceSpans) => ({
				...resourceSpans,
				resource: {
					...resourceSpans.resource,
					attributes: [
						{
							key: "service.name",
							value: { stringValue: serviceName },
						},
					],
				},
				scopeSpans: resourceSpans.scopeSpans?.map((scopeSpans) => ({
					...scopeSpans,
					spans: scopeSpans.spans?.map((span) => ({
						...span,
						startTimeUnixNano: String(nowNanos),
						endTimeUnixNano: String(nowNanos + 1_500_000_000n),
					})),
				})),
			})),
		}
		const decodedLogs = decodeProtobufLogs(Buffer.from(logsFixture, "base64"))
		const protobufLogsPayload: OtlpLogExportRequest = {
			resourceLogs: decodedLogs.resourceLogs?.map((resourceLogs) => ({
				...resourceLogs,
				resource: {
					...resourceLogs.resource,
					attributes: [
						{
							key: "service.name",
							value: { stringValue: serviceName },
						},
					],
				},
				scopeLogs: resourceLogs.scopeLogs?.map((scopeLogs) => ({
					...scopeLogs,
					logRecords: scopeLogs.logRecords?.map((logRecord) => ({
						...logRecord,
						timeUnixNano: String(nowNanos + 500_000_000n),
						observedTimeUnixNano: String(nowNanos + 600_000_000n),
					})),
				})),
			})),
		}

		const jsonStartNanos = nowNanos + 10n * oneSecond
		const jsonTracePayload: OtlpTraceExportRequest = {
			resourceSpans: [
				{
					resource: {
						attributes: [
							{
								key: "service.name",
								value: { stringValue: serviceName },
							},
						],
					},
					scopeSpans: [
						{
							scope: { name: "proto-scope" },
							spans: [
								{
									traceId: jsonTraceIdBase64,
									spanId: jsonSpanIdBase64,
									parentSpanId: sharedParentSpanId,
									name: "op",
									kind: 2,
									startTimeUnixNano: String(jsonStartNanos),
									endTimeUnixNano: String(jsonStartNanos + 1_500_000_000n),
									attributes: [
										{ key: "http.method", value: { stringValue: "GET" } },
										{ key: "http.status_code", value: { intValue: 200 } },
										{ key: "flag", value: { boolValue: true } },
										{ key: "ratio", value: { doubleValue: 0.5 } },
										{ key: "blob", value: { bytesValue: "aGk=" } },
										{
											key: "list",
											value: {
												arrayValue: {
													values: [{ stringValue: "a" }, { intValue: 2 }],
												},
											},
										},
										{
											key: "map",
											value: {
												kvlistValue: {
													values: [
														{
															key: "k",
															value: { stringValue: "v" },
														},
													],
												},
											},
										},
									],
									status: { code: 2, message: "boom" },
									events: [
										{
											timeUnixNano: String(jsonStartNanos + 250_000_000n),
											name: "event",
											attributes: [
												{
													key: "e",
													value: { stringValue: "v" },
												},
											],
										},
									],
								},
							],
						},
					],
				},
			],
		}
		const jsonLogsPayload: OtlpLogExportRequest = {
			resourceLogs: [
				{
					resource: {
						attributes: [
							{
								key: "service.name",
								value: { stringValue: serviceName },
							},
						],
					},
					scopeLogs: [
						{
							scope: { name: "proto-scope" },
							logRecords: [
								{
									timeUnixNano: String(nowNanos + 500_000_000n),
									observedTimeUnixNano: String(nowNanos + 600_000_000n),
									severityText: "INFO",
									body: { stringValue: "hello" },
									traceId: jsonTraceIdBase64,
									spanId: jsonSpanIdBase64,
									attributes: [{ key: "k", value: { stringValue: "v" } }],
								},
							],
						},
					],
				},
			],
		}

		const ingestPair = (
			trace: OtlpTraceExportRequest,
			logs: OtlpLogExportRequest,
		) =>
			Effect.flatMap(TelemetryStore, (store) =>
				Effect.flatMap(store.ingestTraces(trace), () => store.ingestLogs(logs)),
			)

		await storeRuntime.runPromise(
			Effect.flatMap(ingestPair(jsonTracePayload, jsonLogsPayload), () =>
				ingestPair(protobufTracePayload, protobufLogsPayload),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const traceSummaries = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.listTraceSummaries(null, { limit: 1_000 }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(
			traceSummaries.some(
				(trace) =>
					trace.traceId === jsonTraceId && trace.serviceName === serviceName,
			),
		).toBe(true)
		expect(
			traceSummaries.some(
				(trace) =>
					trace.traceId === protobufTraceId &&
					trace.serviceName === serviceName,
			),
		).toBe(true)

		const storedJsonTrace = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getTrace(parseTraceId(jsonTraceId)),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const storedProtobufTrace = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getTrace(parseTraceId(protobufTraceId)),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const jsonSpan = storedJsonTrace?.spans.find(
			(span) => span.spanId === jsonSpanId,
		)
		const protobufSpan = storedProtobufTrace?.spans.find(
			(span) => span.spanId === protobufSpanId,
		)

		expect(protobufSpan).toBeDefined()
		expect(jsonSpan).toBeDefined()
		expect(protobufSpan?.operationName).toBe("op")
		expect(jsonSpan?.operationName).toBe("op")
		expect(protobufSpan?.durationMs).toBe(1_500)
		expect(jsonSpan?.durationMs).toBe(1_500)
		expect(protobufSpan?.status).toBe("error")
		expect(jsonSpan?.status).toBe("error")
		expect(jsonSpan?.tags).toEqual(protobufSpan?.tags)

		const storedLogs = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.searchLogs({ serviceName }),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const protobufLog = storedLogs.find(
			(log) => log.traceId === protobufTraceId,
		)
		const jsonLog = storedLogs.find((log) => log.traceId === jsonTraceId)

		expect(storedLogs).toHaveLength(2)
		expect(protobufLog?.spanId).toBe(parseSpanId(protobufSpanId))
		expect(jsonLog?.spanId).toBe(parseSpanId(jsonSpanId))
		expect(protobufLog?.severityText).toBe("INFO")
		expect(jsonLog?.severityText).toBe("INFO")
		expect(protobufLog?.body).toBe("hello")
		expect(jsonLog?.body).toBe("hello")
		expect(jsonLog?.attributes).toEqual(protobufLog?.attributes)
	})

	it("reads a lowercase-hex trace by uppercase and base64 forms", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const traceId = "abcdef0123456789abcdef0123456789"
		const spanId = "0123456789abcdef"
		const payload: OtlpTraceExportRequest = {
			resourceSpans: [
				{
					resource: {
						attributes: [
							{ key: "service.name", value: { stringValue: "canon-service" } },
						],
					},
					scopeSpans: [
						{
							scope: { name: "canon-scope" },
							spans: [
								{
									traceId,
									spanId,
									name: "canon-op",
									kind: 2,
									startTimeUnixNano: String(nowNanos),
									endTimeUnixNano: String(nowNanos + 1_000_000_000n),
								},
							],
						},
					],
				},
			],
		}
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestTraces(payload),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const byUppercase = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getTrace(parseTraceId(traceId.toUpperCase())),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const byBase64 = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getTrace(
					parseTraceId(Buffer.from(traceId, "hex").toString("base64")),
				),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(byUppercase?.traceId).toBe(parseTraceId(traceId))
		expect(byBase64?.traceId).toBe(parseTraceId(traceId))
		expect(byUppercase?.spans[0]?.operationName).toBe("canon-op")
		expect(byBase64?.spans[0]?.operationName).toBe("canon-op")
	})

	it("indexes completed trace endings for the age retention pass", () => {
		const probe = new Database(dbPath, { readonly: true })
		try {
			expect(
				probe
					.query(
						`SELECT sql FROM sqlite_master WHERE name = 'idx_trace_summaries_completed_ended_at'`,
					)
					.get(),
			).toEqual({
				sql: "CREATE INDEX idx_trace_summaries_completed_ended_at ON trace_summaries(ended_at_ms) WHERE active_span_count = 0",
			})
		} finally {
			probe.close()
		}
	})

	it("drops the duplicate attribute indexes and serves AI calls through the AI span index", async () => {
		const indexes = (path: string) => {
			const probe = new Database(path, { readonly: true })
			try {
				return (
					probe
						.query(
							`SELECT name FROM sqlite_master WHERE type = 'index' AND name IN ('idx_span_attributes_trace_span', 'idx_log_attributes_log_id', 'idx_spans_ai_time') ORDER BY name`,
						)
						.all() as Array<{ name: string }>
				).map((row) => row.name)
			} finally {
				probe.close()
			}
		}

		expect(indexes(dbPath)).toEqual(["idx_spans_ai_time"])
		const indexSql = new Database(dbPath, { readonly: true })
		try {
			expect(
				indexSql
					.query(
						`SELECT sql FROM sqlite_master WHERE name = 'idx_spans_ai_time'`,
					)
					.get(),
			).toEqual({
				sql: "CREATE INDEX idx_spans_ai_time ON spans(start_time_ms DESC) WHERE operation_name LIKE 'ai.%'",
			})
		} finally {
			indexSql.close()
		}

		// A database that predates the index keeps working through the unindexed source.
		const expected = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) => store.searchAiCalls({})).pipe(
				Effect.provideService(References.MinimumLogLevel, "None"),
			),
		)
		expect(expected.length).toBeGreaterThan(0)

		const legacyPath = join(tempDir, "ai-index-legacy.sqlite")
		const source = new Database(dbPath, { readonly: true })
		try {
			source.exec(`VACUUM INTO '${legacyPath}'`)
		} finally {
			source.close()
		}
		const legacy = new Database(legacyPath)
		try {
			legacy.exec("DROP INDEX idx_spans_ai_time")
			legacy.exec(
				"CREATE INDEX idx_span_attributes_trace_span ON span_attributes(trace_id, span_id)",
			)
			legacy.exec(
				"CREATE INDEX idx_log_attributes_log_id ON log_attributes(log_id)",
			)
		} finally {
			legacy.close()
		}

		const writer = ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly: false,
				runRetention: false,
				databasePath: legacyPath,
			}),
		)
		try {
			await writer.runPromise(Effect.flatMap(TelemetryStore, () => Effect.void))
		} finally {
			await writer.dispose()
		}
		// The writer upgrades the legacy database: duplicates go, the AI index arrives.
		expect(indexes(legacyPath)).toEqual(["idx_spans_ai_time"])

		const strip = new Database(legacyPath)
		try {
			strip.exec("DROP INDEX idx_spans_ai_time")
		} finally {
			strip.close()
		}

		const writerAgain = ManagedRuntime.make(
			makeBunTelemetryStoreLayer({
				readonly: true,
				runRetention: false,
				databasePath: legacyPath,
			}),
		)
		try {
			const actual = await writerAgain.runPromise(
				Effect.flatMap(TelemetryStore, (store) => store.searchAiCalls({})).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)
			expect(actual.map((call) => call.spanId)).toEqual(
				expected.map((call) => call.spanId),
			)
		} finally {
			await writerAgain.dispose()
		}
	})

	it("stores an identical resent export without rewriting its rows", async () => {
		const now = BigInt(Date.now()) * 1_000_000n
		const span = (spanId: string, offset: bigint) => ({
			traceId: parseTraceId("resent-trace"),
			spanId,
			name: `resent.${spanId}`,
			startTimeUnixNano: String(now + offset),
			endTimeUnixNano: String(now + offset + 5_000_000n),
			attributes: [{ key: "resent.key", value: { stringValue: spanId } }],
		})
		const exported = {
			resourceSpans: [
				{
					resource: {
						attributes: [
							{ key: "service.name", value: { stringValue: "resent" } },
						],
					},
					scopeSpans: [
						{ spans: [span("resent-a", 0n), span("resent-b", 1_000_000n)] },
					],
				},
			],
		}
		const rows = () => {
			const probe = new Database(dbPath, { readonly: true })
			try {
				return {
					spans: probe
						.query(
							`SELECT rowid, span_id FROM spans WHERE trace_id = 'resent-trace' ORDER BY span_id`,
						)
						.all(),
					attributes: probe
						.query(
							`SELECT rowid, span_id, key FROM span_attributes WHERE trace_id = 'resent-trace' ORDER BY span_id, key`,
						)
						.all(),
				}
			} finally {
				probe.close()
			}
		}
		const [first, again] = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				const first = yield* store.ingestTraces(exported)
				const before = rows()
				// The exporter timed out waiting for the acknowledgement and sends the same export again.
				const again = yield* store.ingestTraces(exported)
				return [
					{ result: first, rows: before },
					{ result: again, rows: rows() },
				] as const
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(first.result).toEqual({ insertedSpans: 2 })
		expect(again.result).toEqual({ insertedSpans: 2 })
		expect(first.rows.attributes.length).toBeGreaterThan(0)
		// Same rows, not deleted and inserted again.
		expect(again.rows).toEqual(first.rows)
	})

	it("replaces a re-exported span's operation in the search index once", async () => {
		const exportedSpan = (name: string) => ({
			resourceSpans: [
				{
					resource: {
						attributes: [
							{ key: "service.name", value: { stringValue: "reexport" } },
						],
					},
					scopeSpans: [
						{
							scope: { name: "reexport-fixture" },
							spans: [
								{
									traceId: parseTraceId("reexport-trace"),
									spanId: parseSpanId("reexport-span"),
									name,
									kind: 1,
									startTimeUnixNano: String(BigInt(Date.now()) * 1_000_000n),
									endTimeUnixNano: String(BigInt(Date.now() + 1) * 1_000_000n),
								},
							],
						},
					],
				},
			],
		})
		const [first, again, renamed, previous] = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				const findSpans = (operationName: string) =>
					store.searchSpans({
						serviceName: "reexport",
						operation: operationName,
						limit: 10,
					})
				yield* store.ingestTraces(exportedSpan("reexport.first"))
				const first = yield* findSpans("reexport.first")
				// An exporter resends an export the collector stored but did not acknowledge.
				yield* store.ingestTraces(exportedSpan("reexport.first"))
				const again = yield* findSpans("reexport.first")
				yield* store.ingestTraces(exportedSpan("reexport.renamed"))
				return [
					first,
					again,
					yield* findSpans("reexport.renamed"),
					yield* findSpans("reexport.first"),
				] as const
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(first).toHaveLength(1)
		expect(again).toHaveLength(1)
		expect(renamed.map((item) => item.span.operationName)).toEqual([
			"reexport.renamed",
		])
		expect(previous).toHaveLength(0)
	})

	it("keeps the last listing when one export repeats a span", async () => {
		const nanos = String(BigInt(Date.now()) * 1_000_000n)
		const listed = (name: string, value: string) => ({
			traceId: parseTraceId("duplicate-trace"),
			spanId: parseSpanId("duplicate-span"),
			name,
			startTimeUnixNano: nanos,
			endTimeUnixNano: nanos,
			attributes: [{ key: "duplicate.key", value: { stringValue: value } }],
		})
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "duplicate" },
									},
								],
							},
							scopeSpans: [
								{
									spans: [
										listed("duplicate.first", "first"),
										listed("duplicate.last", "last"),
									],
								},
							],
						},
					],
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const [first, last, trace] = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				return [
					yield* store.searchSpans({
						serviceName: "duplicate",
						operation: "duplicate.first",
					}),
					yield* store.searchSpans({
						serviceName: "duplicate",
						operation: "duplicate.last",
					}),
					yield* store.getTrace(parseTraceId("duplicate-trace")),
				] as const
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(first).toHaveLength(0)
		expect(last).toHaveLength(1)
		expect(trace?.spans[0]?.tags["duplicate.key"]).toBe("last")
	})

	it("stores and queries lists without one bound parameter per value", async () => {
		const serviceName = "bulk-bind"
		const now = BigInt(Date.now()) * 1_000_000n
		const trace = (index: number) => ({
			resourceSpans: [
				{
					resource: {
						attributes: [
							{ key: "service.name", value: { stringValue: serviceName } },
						],
					},
					scopeSpans: [
						{
							spans: [
								{
									traceId: `bulk-trace-${index}`,
									spanId: `bulk-span-${index}`,
									name: `bulk.${index}`,
									startTimeUnixNano: String(now + BigInt(index) * 1_000_000n),
									endTimeUnixNano: String(now + BigInt(index + 1) * 1_000_000n),
									attributes: [
										{
											key: "bulk.key",
											value: { stringValue: "bulk-value" },
										},
									],
								},
							],
						},
					],
				},
			],
		})
		await storeRuntime.runPromise(
			Effect.forEach(
				Array.from({ length: 120 }, (_, index) => index),
				(index) =>
					Effect.flatMap(TelemetryStore, (store) =>
						store.ingestTraces(trace(index)),
					),
				{ discard: true },
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		const [traces, stats] = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				return [
					yield* store.searchTraces({ serviceName, limit: 200 }),
					yield* store.traceStats({
						serviceName,
						groupBy: "attr.bulk.key",
						agg: "count",
					}),
				] as const
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(traces).toHaveLength(120)
		expect(stats).toEqual([{ group: "bulk-value", value: 120, count: 120 }])

		const attributeCount = 41
		const wideTraceId = "bulk-wide-trace"
		await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "bulk-wide" },
									},
								],
							},
							scopeSpans: [
								{
									spans: [
										{
											traceId: wideTraceId,
											spanId: parseSpanId("bulk-wide-span"),
											name: "bulk.wide",
											startTimeUnixNano: String(now),
											endTimeUnixNano: String(now + 1_000_000n),
											attributes: Array.from(
												{ length: attributeCount },
												(_, index) => ({
													key: `wide.${index}`,
													value: { stringValue: `value-${index}` },
												}),
											),
										},
									],
								},
							],
						},
					],
				}),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		const wide = await storeRuntime.runPromise(
			Effect.flatMap(TelemetryStore, (store) =>
				store.getTrace(parseTraceId(wideTraceId)),
			).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)
		expect(Object.keys(wide?.spans[0]?.tags ?? {})).toHaveLength(
			attributeCount + 1,
		)
	})

	it("bounds the query worker bootstrap retry", async () => {
		let attempts = 0
		const failingBootstrap = Effect.sync(() => {
			attempts += 1
		}).pipe(Effect.andThen(Effect.fail(new Error("bootstrap failed"))))

		const exit = await Effect.runPromise(
			Effect.gen(function* () {
				const fiber = yield* Effect.forkChild(
					failingBootstrap.pipe(
						Effect.retry(queryWorkerBootstrapSchedule),
						Effect.exit,
					),
				)
				yield* TestClock.adjust("31 seconds")
				return yield* Fiber.join(fiber)
			}).pipe(Effect.provide(TestClock.layer())),
		)

		expect(Exit.isFailure(exit)).toBe(true)
		expect(attempts).toBeGreaterThanOrEqual(600)
		expect(attempts).toBeLessThanOrEqual(603)
	})

	it("counts log services exactly like a plain logs count, including after eviction deletes rows", async () => {
		const now = BigInt(Date.now()) * 1_000_000n
		const result = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				yield* store.ingestLogs({
					resourceLogs: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "facet-logs" },
									},
								],
							},
							scopeLogs: [
								{
									logRecords: [
										{
											traceId: parseTraceId("facet-visible"),
											timeUnixNano: String(now),
											body: { stringValue: "kept-one" },
										},
										{
											traceId: parseTraceId("facet-visible"),
											timeUnixNano: String(now),
											body: { stringValue: "kept-two" },
										},
										{
											traceId: parseTraceId("facet-visible"),
											timeUnixNano: String(now),
											body: { stringValue: "evicting-log" },
										},
									],
								},
							],
						},
					],
				})
				yield* store.ingestLogs({
					resourceLogs: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "facet-gone" },
									},
								],
							},
							scopeLogs: [
								{
									logRecords: [
										{
											traceId: parseTraceId("facet-evicting-trace"),
											timeUnixNano: String(now),
											body: { stringValue: "gone-log" },
										},
									],
								},
							],
						},
					],
				})
				const probe = new Database(dbPath)
				try {
					probe
						.query(
							"DELETE FROM logs WHERE body IN ('evicting-log', 'gone-log')",
						)
						.run()
					const facet = yield* store.listFacets({
						type: "logs",
						field: "service",
						limit: 1000,
					})
					const cutoff = Date.now() - 1440 * 60 * 1000
					const expected = probe
						.query<{ value: string; count: number }, [number]>(`
						SELECT service_name AS value, COUNT(*) AS count
						FROM logs
						WHERE timestamp_ms >= ?
						GROUP BY service_name
						ORDER BY count DESC, value ASC
					`)
						.all(cutoff)
					return { facet, expected }
				} finally {
					probe.close()
				}
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.facet).toEqual(result.expected)
		expect(result.facet).toContainEqual({ value: "facet-logs", count: 2 })
		expect(result.facet.map((row) => row.value)).not.toContain("facet-gone")
	})

	it("plans the log service facet through idx_logs_service_time", () => {
		const probe = new Database(dbPath, { readonly: true })
		try {
			const plan = probe
				.query<{ detail: string }, [number, number]>(`
				EXPLAIN QUERY PLAN SELECT service_name AS value, COUNT(*) AS count
				FROM logs INDEXED BY idx_logs_service_time
				WHERE timestamp_ms >= ?
				GROUP BY service_name
				ORDER BY count DESC, value ASC
				LIMIT ?
			`)
				.all(0, 100)
			expect(
				plan.some((row) => row.detail.includes("idx_logs_service_time")),
			).toBe(true)
		} finally {
			probe.close()
		}
	})

	it("ranks attribute keys over the newest 500 traces in the window", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const span = (index: number, key: string) => ({
			traceId: `facet-sample-${index}`,
			spanId: `facet-sample-span-${index}`,
			name: "facet.sample",
			startTimeUnixNano: String(nowNanos - BigInt(549 - index) * 1_000_000n),
			endTimeUnixNano: String(
				nowNanos - BigInt(549 - index) * 1_000_000n + 1_000n,
			),
			attributes: [{ key, value: { stringValue: `value-${index}` } }],
		})
		const keys = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				yield* store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{
										key: "service.name",
										value: { stringValue: "facet-sample" },
									},
								],
							},
							scopeSpans: [
								{
									spans: [
										...Array.from({ length: 49 }, (_, index) =>
											span(index, "sample.oldest_only"),
										),
										...Array.from({ length: 500 }, (_, index) =>
											span(index + 49, "sample.recent"),
										),
									],
								},
							],
						},
					],
				})
				return yield* store.listFacets({
					type: "traces",
					field: "attribute_keys",
					serviceName: "facet-sample",
					limit: 100,
				})
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(keys).toContainEqual({ value: "sample.recent", count: 500 })
		expect(keys.map((key) => key.value)).not.toContain("sample.oldest_only")
	})

	it("searches spans by minDurationMs and sorts slowest-first", async () => {
		const nowNanos = BigInt(Date.now()) * 1_000_000n
		const ms = 1_000_000n
		const span = (
			spanId: string,
			name: string,
			startAgoMs: bigint,
			durMs: bigint,
		) => ({
			traceId: parseTraceId("spanperftrace000000000000000000a"),
			spanId,
			name,
			kind: 2,
			startTimeUnixNano: String(nowNanos - startAgoMs * ms),
			endTimeUnixNano: String(nowNanos - startAgoMs * ms + durMs * ms),
			attributes: [],
		})
		const result = await storeRuntime.runPromise(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				yield* store.ingestTraces({
					resourceSpans: [
						{
							resource: {
								attributes: [
									{ key: "service.name", value: { stringValue: "spanperf" } },
								],
							},
							scopeSpans: [
								{
									scope: { name: "t" },
									spans: [
										span("spanperfslow0001", "slow-old", 120_000n, 500n),
										span("spanperfslow0002", "slow-mid", 119_000n, 200n),
										...Array.from({ length: 6 }, (_, index) =>
											span(
												`spanperffast000${index}`,
												"fast",
												BigInt(6 - index) * 1_000n,
												10n,
											),
										),
									],
								},
							],
						},
					],
				})
				const sorted = yield* store.searchSpans({
					serviceName: "spanperf",
					sort: "duration_desc",
					limit: 2,
				})
				const slowOnly = yield* store.searchSpans({
					serviceName: "spanperf",
					minDurationMs: 100,
				})
				const combined = yield* store.searchSpans({
					serviceName: "spanperf",
					minDurationMs: 100,
					sort: "duration_desc",
				})
				const newestFirst = yield* store.searchSpans({
					serviceName: "spanperf",
					limit: 2,
				})
				return {
					sorted: sorted.map((s) => s.span.operationName),
					slowOnly: slowOnly.map((s) => s.span.operationName),
					combined: combined.map((s) => s.span.operationName),
					newestFirst: newestFirst.map((s) => s.span.operationName),
				}
			}).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
		)

		expect(result.sorted).toEqual(["slow-old", "slow-mid"])
		expect(result.slowOnly).toEqual(["slow-mid", "slow-old"])
		expect(result.combined).toEqual(["slow-old", "slow-mid"])
		expect(result.newestFirst).toEqual(["fast", "fast"])
	})
})
