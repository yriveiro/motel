import { Effect, Layer } from "effect"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type { WorkerError } from "effect/workers/WorkerError"
import { config } from "../../config.js"
import type {
	StoreBackend,
	TelemetryStoreReader,
} from "../telemetry/TelemetryStore.js"
import { TelemetryStoreReadonly } from "../telemetry/TelemetryStore.js"
import {
	makeQuerySupervisor,
	type SupervisorClient,
} from "./QuerySupervisor.ts"
import { QueryRpcs } from "./queryRpcs.ts"

const supervisor = makeQuerySupervisor({
	group: QueryRpcs,
	workerEntry: new URL("./telemetryQueryWorker.ts", import.meta.url),
	environment: {
		MOTEL_OTEL_DB_PATH: config.otel.databasePath,
	},
	capacity: config.otel.queryCapacity,
	deadlineMs: config.otel.queryDeadlineMs,
	readyCheck: (client) => client.ping(undefined),
})

type QueryClient = SupervisorClient<typeof QueryRpcs>

export const ReadonlyStoreBridgeLive = Layer.effect(
	TelemetryStoreReadonly,
	Effect.gen(function* () {
		const querySupervisor = yield* supervisor.tag
		const run = <A>(
			method: keyof TelemetryStoreReader,
			op: (
				client: QueryClient,
			) => Effect.Effect<A, StoreBackend | RpcClientError | WorkerError>,
		) =>
			querySupervisor
				.submit(op)
				.pipe(Effect.withSpan(`motel/TelemetryStore.${method}`))
		return TelemetryStoreReadonly.of({
			listServices: run("listServices", (client) =>
				client.listServices(undefined),
			),
			listRecentTraces: (serviceName, options) =>
				run("listRecentTraces", (client) =>
					client.listRecentTraces({
						serviceName,
						...(options === undefined ? {} : { options }),
					}),
				),
			listTraceSummaries: (serviceName, options) =>
				run("listTraceSummaries", (client) =>
					client.listTraceSummaries({
						serviceName,
						...(options === undefined ? {} : { options }),
					}),
				),
			searchTraces: (input) =>
				run("searchTraces", (client) => client.searchTraces({ input })),
			searchTraceSummaries: (input) =>
				run("searchTraceSummaries", (client) =>
					client.searchTraceSummaries({ input }),
				),
			traceStats: (input) =>
				run("traceStats", (client) => client.traceStats({ input })),
			getTrace: (traceId) =>
				run("getTrace", (client) => client.getTrace({ traceId })),
			getSpan: (spanId) =>
				run("getSpan", (client) => client.getSpan({ spanId })),
			listTraceSpans: (traceId) =>
				run("listTraceSpans", (client) => client.listTraceSpans({ traceId })),
			searchSpans: (input) =>
				run("searchSpans", (client) => client.searchSpans({ input })),
			searchLogs: (input) =>
				run("searchLogs", (client) => client.searchLogs({ input })),
			logStats: (input) =>
				run("logStats", (client) => client.logStats({ input })),
			listFacets: (input) =>
				run("listFacets", (client) => client.listFacets({ input })),
			listRecentLogs: (serviceName) =>
				run("listRecentLogs", (client) =>
					client.listRecentLogs({ serviceName }),
				),
			listTraceLogs: (traceId) =>
				run("listTraceLogs", (client) => client.listTraceLogs({ traceId })),
			searchAiCalls: (input) =>
				run("searchAiCalls", (client) => client.searchAiCalls({ input })),
			getAiCall: (spanId) =>
				run("getAiCall", (client) => client.getAiCall({ spanId })),
			aiCallStats: (input) =>
				run("aiCallStats", (client) => client.aiCallStats({ input })),
		})
	}),
).pipe(Layer.provide(supervisor.layer))
