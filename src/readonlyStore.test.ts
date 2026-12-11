import { afterAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync, unlinkSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, ManagedRuntime, References } from "effect"
import { config } from "./config.js"
import type { OtlpTraceExportRequest } from "./otlp.js"

type StoreModule = Awaited<typeof import("./services/TelemetryStoreBun.ts")>

const toNanos = (ms: number) => String(BigInt(ms) * 1_000_000n)

const tracePayload = (traceId: string): OtlpTraceExportRequest =>
	JSON.parse(
		`{"resourceSpans":[{"resource":{"attributes":[{"key":"service.name","value":{"stringValue":"reopen-test"}}]},"scopeSpans":[{"scope":{"name":"test"},"spans":[{"traceId":"${traceId}","spanId":"${traceId}-root","name":"root","kind":1,"startTimeUnixNano":"${toNanos(Date.now() - 10)}","endTimeUnixNano":"${toNanos(Date.now())}"}]}]}]}`,
	) as OtlpTraceExportRequest

describe("readonly store", () => {
	const tempDir = mkdtempSync(join(tmpdir(), "motel-reopen-"))
	const otel = config.otel as { databasePath: string }
	const originalPath = otel.databasePath

	afterAll(() => {
		otel.databasePath = originalPath
		rmSync(tempDir, { recursive: true, force: true })
	})

	it("follows the database file when it is replaced", async () => {
		const dbPath = join(tempDir, "telemetry.sqlite")
		otel.databasePath = dbPath
		const mod: StoreModule = await import(
			`./services/TelemetryStoreBun.ts?reopen=${Date.now()}`
		)
		const writerRuntime = () =>
			ManagedRuntime.make(
				mod.makeBunTelemetryStoreLayer({
					readonly: false,
					runRetention: false,
				}),
			)
		const usingWriter = <A, E>(
			runtime: ReturnType<typeof writerRuntime>,
			f: (
				store: StoreModule["TelemetryStore"]["Service"],
			) => Effect.Effect<A, E>,
		) =>
			runtime.runPromise(
				Effect.flatMap(mod.TelemetryStore, f).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)
		const reader = ManagedRuntime.make(mod.TelemetryStoreReadonlyLive)
		const usingReader = <A, E>(
			f: (
				store: StoreModule["TelemetryStoreReadonly"]["Service"],
			) => Effect.Effect<A, E>,
		) =>
			reader.runPromise(
				Effect.flatMap(mod.TelemetryStoreReadonly, f).pipe(
					Effect.provideService(References.MinimumLogLevel, "None"),
				),
			)
		const traceIds = async () =>
			(await usingReader((store) => store.listTraceSummaries(null))).map(
				(trace) => trace.traceId,
			)

		const before = writerRuntime()
		await usingWriter(before, (store) =>
			store.ingestTraces(tracePayload("before-reset")),
		)
		expect(await traceIds()).toEqual(["before-reset"])

		await before.dispose()
		for (const suffix of ["", "-wal", "-shm"]) {
			try {
				unlinkSync(`${dbPath}${suffix}`)
			} catch {
				// not every suffix exists
			}
		}
		const after = writerRuntime()
		await usingWriter(after, (store) =>
			store.ingestTraces(tracePayload("after-reset")),
		)

		expect(await traceIds()).toEqual(["after-reset"])
		expect(
			(await usingReader((store) => store.listTraceSummaries(null))).length,
		).toBe(1)

		await reader.dispose()
		await after.dispose()
	})
})
