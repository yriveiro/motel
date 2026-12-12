import { Database } from "bun:sqlite"
import { appendFileSync } from "node:fs"
import { BunRuntime } from "@effect/platform-bun"
import { Effect, Layer, Logger, Sink, Stdio, Stream } from "effect"
import { RpcSerialization } from "effect/rpc"
import * as RpcServer from "effect/rpc/RpcServer"
import { StoreBackend } from "../telemetry/TelemetryStore.ts"
import { QuerySchedulerTestGroup } from "./querySchedulerTestGroup.ts"

const events = process.env.MOTEL_QS_TEST_EVENTS
const append = (line: string) => {
	if (events) appendFileSync(events, `${line}\n`)
}
const token = crypto.randomUUID()
append(`token:${token}`)

const dbPath = process.env.MOTEL_QS_TEST_DB
const db = dbPath ? new Database(dbPath, { readonly: true }) : undefined
const count = (): { n: number } =>
	db
		? (db.query("SELECT count(*) AS n FROM t").get() as { n: number })
		: { n: 0 }

const handlers = QuerySchedulerTestGroup.toLayer({
	slow: () =>
		Effect.sync(() => {
			append("slow")
			if (db) {
				db.exec("BEGIN")
				db.query("SELECT * FROM t").all()
				append("reader-held")
				db.query(
					"WITH RECURSIVE n(x) AS (VALUES(0) UNION ALL SELECT x+1 FROM n WHERE x<1000000000) SELECT sum(x) FROM n",
				).get()
			}
			return count()
		}),
	medium: () =>
		Effect.sync(() => {
			append("medium")
			const end = Date.now() + 200
			while (Date.now() < end) {}
			return count()
		}),
	pid: () =>
		Effect.sync(() => {
			append("pid")
			return { token }
		}),
	boom: () =>
		Effect.sync(() => {
			append("boom")
		}).pipe(
			Effect.flatMap(() =>
				Effect.fail(new StoreBackend({ message: "boom-failure" })),
			),
		),
	short: () =>
		Effect.sync(() => {
			append("short")
			return count()
		}),
	record: ({ name }) =>
		Effect.sync(() => {
			append(name)
			return count()
		}),
	dbPath: () => Effect.succeed({ path: process.env.MOTEL_OTEL_DB_PATH ?? "" }),
	ping: () => Effect.succeed({ ok: true }),
})

const stdioImpl = Stdio.make({
	args: Effect.succeed(process.argv.slice(2)),
	stdout: () =>
		// biome-ignore lint/suspicious/useIterableCallbackReturn: Sink.forEach is Effect's sink combinator, not an iterable callback
		Sink.forEach((chunk: string | Uint8Array) =>
			Effect.sync(() => {
				void process.stdout.write(chunk as never)
			}),
		),
	stderr: () =>
		// biome-ignore lint/suspicious/useIterableCallbackReturn: Sink.forEach is Effect's sink combinator, not an iterable callback
		Sink.forEach((chunk: string | Uint8Array) =>
			Effect.sync(() => {
				void process.stderr.write(chunk as never)
			}),
		),
	stdin: Stream.fromAsyncIterable(
		process.stdin as AsyncIterable<Uint8Array>,
		(e) => e as never,
	),
})
const stdioLayer = Layer.succeed(Stdio.Stdio, stdioImpl)

const WorkerLive = RpcServer.layer(QuerySchedulerTestGroup, {
	concurrency: 1,
}).pipe(
	Layer.provide(handlers),
	Layer.provide(RpcServer.layerProtocolStdio()),
	Layer.provide(Layer.mergeAll(RpcSerialization.layerNdjson, stdioLayer)),
)

const startDelayMs = Number(process.env.MOTEL_QS_TEST_START_DELAY_MS ?? 0)
const startDelayOnce = process.env.MOTEL_QS_TEST_START_DELAY_ONCE
let effectiveDelayMs = startDelayMs
if (startDelayOnce) {
	const { existsSync, writeFileSync } = await import("node:fs")
	if (existsSync(startDelayOnce)) effectiveDelayMs = 0
	else writeFileSync(startDelayOnce, "delayed\n")
}
if (effectiveDelayMs > 0)
	await new Promise((resolve) => setTimeout(resolve, effectiveDelayMs))

Layer.launch(WorkerLive).pipe(
	Effect.provide(Logger.layer([Logger.withConsoleError(Logger.formatSimple)])),
	BunRuntime.runMain,
)
