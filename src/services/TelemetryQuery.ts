import * as BunWorker from "@effect/platform-bun/BunWorker"
import { Effect, Layer, Scope } from "effect"
import * as RpcClient from "effect/rpc/RpcClient"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type { WorkerError } from "effect/workers/WorkerError"
import { QueryRpcs } from "./queryRpc.js"
import { isTransportFailure, makeClientCache } from "./rpcClientLifetime.js"
import { TelemetryStoreReadonly } from "./TelemetryStore.js"

type QueryClient = RpcClient.FromGroup<
	typeof QueryRpcs,
	RpcClientError | WorkerError
>

const WorkerProtocol = RpcClient.layerProtocolWorker({ size: 1 }).pipe(
	Layer.provide(
		BunWorker.layer(
			() => new Worker(new URL("./telemetryQueryWorker.ts", import.meta.url)),
		),
	),
)

export const TelemetryQueryLive = Layer.effect(
	TelemetryStoreReadonly,
	Effect.gen(function* () {
		const { get: getClient, recycle } = yield* makeClientCache<
			QueryClient,
			RpcClientError | WorkerError,
			never
		>((clientScope) =>
			Effect.gen(function* () {
				const protocolContext = yield* Layer.buildWithScope(
					WorkerProtocol,
					clientScope,
				)
				return yield* RpcClient.make(QueryRpcs).pipe(
					Effect.provide(protocolContext),
					Effect.provideService(Scope.Scope, clientScope),
				)
			}),
		)
		const run = <A, E>(call: (client: QueryClient) => Effect.Effect<A, E>) =>
			Effect.flatMap(getClient, (entry) =>
				call(entry.client).pipe(
					Effect.tapError((error) =>
						isTransportFailure(error) ? recycle(entry) : Effect.void,
					),
				),
			).pipe(
				Effect.mapError((error) =>
					error instanceof Error ? error : new Error(String(error)),
				),
			)
		return TelemetryStoreReadonly.of({
			listServices: run((client) => client.listServices()),
			listRecentTraces: (serviceName, options) =>
				run((client) => client.listRecentTraces({ serviceName, options })),
			listTraceSummaries: (serviceName, options) =>
				run((client) => client.listTraceSummaries({ serviceName, options })),
			searchTraces: (input) => run((client) => client.searchTraces(input)),
			searchTraceSummaries: (input) =>
				run((client) => client.searchTraceSummaries(input)),
			traceStats: (input) => run((client) => client.traceStats(input)),
			getTrace: (traceId) => run((client) => client.getTrace(traceId)),
			getSpan: (spanId) => run((client) => client.getSpan(spanId)),
			listTraceSpans: (traceId) =>
				run((client) => client.listTraceSpans(traceId)),
			searchSpans: (input) => run((client) => client.searchSpans(input)),
			searchLogs: (input) => run((client) => client.searchLogs(input)),
			logStats: (input) => run((client) => client.logStats(input)),
			listFacets: (input) => run((client) => client.listFacets(input)),
			listRecentLogs: (serviceName) =>
				run((client) => client.listRecentLogs(serviceName)),
			listTraceLogs: (traceId) =>
				run((client) => client.listTraceLogs(traceId)),
			searchAiCalls: (input) => run((client) => client.searchAiCalls(input)),
			getAiCall: (spanId) => run((client) => client.getAiCall(spanId)),
			aiCallStats: (input) => run((client) => client.aiCallStats(input)),
		})
	}),
)
