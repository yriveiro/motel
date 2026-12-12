import { BunRuntime } from "@effect/platform-bun"
import { Effect, Layer, Logger, Sink, Stdio, Stream } from "effect"
import { RpcSerialization } from "effect/rpc"
import * as RpcServer from "effect/rpc/RpcServer"
import {
	StoreBackend,
	type TelemetryReaderError,
	TelemetryStoreReadonly,
} from "../telemetry/TelemetryStore.js"
import { TelemetryStoreQueryWorkerLive } from "../telemetry/TelemetryStoreBun.ts"
import { QueryRpcs } from "./queryRpcs.ts"

const handlers = QueryRpcs.toLayer(
	Effect.gen(function* () {
		const store = yield* TelemetryStoreReadonly
		const backend = <A>(effect: Effect.Effect<A, TelemetryReaderError>) =>
			effect.pipe(
				Effect.mapError((error) =>
					error instanceof StoreBackend
						? error
						: new StoreBackend({ message: error.message }),
				),
			)
		return {
			listServices: () => backend(store.listServices),
			listRecentTraces: ({ serviceName, options }) =>
				backend(store.listRecentTraces(serviceName, options)),
			listTraceSummaries: ({ serviceName, options }) =>
				backend(store.listTraceSummaries(serviceName, options)),
			searchTraces: ({ input }) => backend(store.searchTraces(input)),
			searchTraceSummaries: ({ input }) =>
				backend(store.searchTraceSummaries(input)),
			traceStats: ({ input }) => backend(store.traceStats(input)),
			getTrace: ({ traceId }) => backend(store.getTrace(traceId)),
			getSpan: ({ spanId }) => backend(store.getSpan(spanId)),
			listTraceSpans: ({ traceId }) => backend(store.listTraceSpans(traceId)),
			searchSpans: ({ input }) => backend(store.searchSpans(input)),
			searchLogs: ({ input }) => backend(store.searchLogs(input)),
			logStats: ({ input }) => backend(store.logStats(input)),
			listFacets: ({ input }) => backend(store.listFacets(input)),
			listRecentLogs: ({ serviceName }) =>
				backend(store.listRecentLogs(serviceName)),
			listTraceLogs: ({ traceId }) => backend(store.listTraceLogs(traceId)),
			searchAiCalls: ({ input }) => backend(store.searchAiCalls(input)),
			getAiCall: ({ spanId }) => backend(store.getAiCall(spanId)),
			aiCallStats: ({ input }) => backend(store.aiCallStats(input)),
			ping: () => Effect.succeed({ ok: true }),
		}
	}),
)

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

const WorkerLive = RpcServer.layer(QueryRpcs, { concurrency: 1 }).pipe(
	Layer.provide(handlers),
	Layer.provide(TelemetryStoreQueryWorkerLive),
	Layer.provide(RpcServer.layerProtocolStdio()),
	Layer.provide(Layer.mergeAll(RpcSerialization.layerNdjson, stdioLayer)),
)

Layer.launch(WorkerLive).pipe(
	Effect.provide(Logger.layer([Logger.withConsoleError(Logger.formatSimple)])),
	BunRuntime.runMain,
)
