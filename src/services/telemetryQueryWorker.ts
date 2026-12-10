import { BunRuntime } from "@effect/platform-bun"
import * as BunWorkerRunner from "@effect/platform-bun/BunWorkerRunner"
import { Effect, Layer } from "effect"
import * as RpcServer from "effect/rpc/RpcServer"
import { QueryError, QueryRpcs } from "./queryRpc.js"
import { logInvalidRequest } from "./rpcDiagnostics.ts"
import {
	TelemetryStoreQueryWorkerLive,
	TelemetryStoreReadonly,
} from "./TelemetryStore.js"

const toQueryError = (error: unknown) =>
	new QueryError({ message: String(error) })

const QueryHandlers = QueryRpcs.toLayer(
	Effect.gen(function* () {
		const store = yield* TelemetryStoreReadonly
		const handle = <A>(effect: Effect.Effect<A, Error>) =>
			effect.pipe(Effect.mapError(toQueryError))
		return {
			listServices: () => handle(store.listServices),
			listRecentTraces: ({ serviceName, options }) =>
				handle(store.listRecentTraces(serviceName, options)),
			listTraceSummaries: ({ serviceName, options }) =>
				handle(store.listTraceSummaries(serviceName, options)),
			searchTraces: (input) => handle(store.searchTraces(input)),
			searchTraceSummaries: (input) =>
				handle(store.searchTraceSummaries(input)),
			traceStats: (input) => handle(store.traceStats(input)),
			getTrace: (traceId) => handle(store.getTrace(traceId)),
			getSpan: (spanId) => handle(store.getSpan(spanId)),
			listTraceSpans: (traceId) => handle(store.listTraceSpans(traceId)),
			searchSpans: (input) => handle(store.searchSpans(input)),
			searchLogs: (input) => handle(store.searchLogs(input)),
			logStats: (input) => handle(store.logStats(input)),
			listFacets: (input) => handle(store.listFacets(input)),
			listRecentLogs: (serviceName) =>
				handle(store.listRecentLogs(serviceName)),
			listTraceLogs: (traceId) => handle(store.listTraceLogs(traceId)),
			searchAiCalls: (input) => handle(store.searchAiCalls(input)),
			getAiCall: (spanId) => handle(store.getAiCall(spanId)),
			aiCallStats: (input) => handle(store.aiCallStats(input)),
		}
	}),
)

const WorkerLive = RpcServer.layer(QueryRpcs, {
	onInvalidRequest: logInvalidRequest,
}).pipe(
	Layer.provide(QueryHandlers),
	Layer.provide(TelemetryStoreQueryWorkerLive),
	Layer.provide(RpcServer.layerProtocolWorkerRunner),
	Layer.provide(BunWorkerRunner.layer),
)

Layer.launch(WorkerLive).pipe(BunRuntime.runMain)
