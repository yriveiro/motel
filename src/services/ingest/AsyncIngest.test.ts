import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, ManagedRuntime } from "effect"
import { decodeProtobufLogs, decodeProtobufTraces } from "../../otlpProtobuf.js"
import { logsFixture, traceFixture } from "../../otlpProtobufFixtures.js"
import { AsyncIngest, AsyncIngestLive } from "./AsyncIngest.js"

describe("AsyncIngest", () => {
	const tempDir = mkdtempSync(join(tmpdir(), "motel-async-ingest-"))
	const previousDatabasePath = process.env.MOTEL_OTEL_DB_PATH

	beforeAll(() => {
		process.env.MOTEL_OTEL_DB_PATH = join(tempDir, "telemetry.sqlite")
	})

	afterAll(() => {
		if (previousDatabasePath === undefined) {
			delete process.env.MOTEL_OTEL_DB_PATH
		} else {
			process.env.MOTEL_OTEL_DB_PATH = previousDatabasePath
		}
		rmSync(tempDir, { recursive: true, force: true })
	})

	it("ingests protobuf-normalized traces and logs through the worker client", async () => {
		const tracePayload = decodeProtobufTraces(
			Buffer.from(traceFixture, "base64"),
		)
		const logPayload = decodeProtobufLogs(Buffer.from(logsFixture, "base64"))

		const runtime = ManagedRuntime.make(AsyncIngestLive)
		try {
			const result = await runtime.runPromise(
				Effect.flatMap(AsyncIngest, (ingest) =>
					Effect.flatMap(
						ingest.ingestTraces({ payload: tracePayload }),
						(trace) =>
							Effect.map(
								ingest.ingestLogs({ payload: logPayload }),
								(logs) => ({
									trace,
									logs,
								}),
							),
					),
				),
			)

			expect(result).toEqual({
				trace: { insertedSpans: 1 },
				logs: { insertedLogs: 1 },
			})
		} finally {
			await runtime.dispose()
		}
	}, 20_000)
})
