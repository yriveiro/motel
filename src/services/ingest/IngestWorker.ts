import { BunRuntime } from "@effect/platform-bun"
import * as BunWorkerRunner from "@effect/platform-bun/BunWorkerRunner"
import { Cause, Effect, Layer } from "effect"
import * as RpcServer from "effect/rpc/RpcServer"
import type {
	OtlpLogExportRequest,
	OtlpTraceExportRequest,
} from "../../Otlp.ts"
import {
	WriterDiagnostics,
	type WriterEvent,
} from "../telemetry/IngestReadiness.js"
import { StoreOverBound, TelemetryStore } from "../telemetry/TelemetryStore.ts"
import { TelemetryStoreWorkerLive } from "../telemetry/TelemetryStoreBun.ts"
import { IngestError, IngestRpcs } from "./IngestRpc.ts"
import { logInvalidRequest } from "./RpcDiagnostics.ts"

const summarizeTracePayload = (payload: OtlpTraceExportRequest) => {
	const resourceSpans = Array.isArray(payload?.resourceSpans)
		? payload.resourceSpans
		: []
	let spanCount = 0
	for (const resource of resourceSpans) {
		for (const scope of resource.scopeSpans ?? []) {
			spanCount += scope.spans?.length ?? 0
		}
	}
	return { resourceSpans: resourceSpans.length, spanCount }
}

const summarizeLogPayload = (payload: OtlpLogExportRequest) => {
	const resourceLogs = Array.isArray(payload?.resourceLogs)
		? payload.resourceLogs
		: []
	let logCount = 0
	for (const resource of resourceLogs) {
		for (const scope of resource.scopeLogs ?? []) {
			logCount += scope.logRecords?.length ?? 0
		}
	}
	return { resourceLogs: resourceLogs.length, logCount }
}

const toIngestError = (cause: unknown) =>
	new IngestError({
		message: String(cause),
		...(cause instanceof StoreOverBound ? { kind: "overBound" as const } : {}),
	})

const channelName = process.env.MOTEL_INGEST_DIAGNOSTICS_CHANNEL
const channel = channelName ? new BroadcastChannel(channelName) : undefined
const publish = (event: WriterEvent) => channel?.postMessage(event)

const IngestHandlers = IngestRpcs.toLayer(
	Effect.gen(function* () {
		const store = yield* TelemetryStore
		publish({ _tag: "ready" })
		return {
			ingestTraces: ({ payload }) =>
				Effect.gen(function* () {
					const tracePayload = payload as OtlpTraceExportRequest
					yield* Effect.logInfo("motel.worker.ingest-traces-entry").pipe(
						Effect.annotateLogs(summarizeTracePayload(tracePayload)),
					)
					return yield* store.ingestTraces(tracePayload).pipe(
						Effect.tapCause((cause) =>
							Effect.logError("motel.worker.ingest-traces-failed").pipe(
								Effect.annotateLogs({
									cause: Cause.pretty(cause),
									...summarizeTracePayload(tracePayload),
								}),
							),
						),
						Effect.tap((result) =>
							Effect.sync(() =>
								publish({
									_tag: "commit",
									records: result.insertedSpans,
									at: Date.now(),
								}),
							),
						),
						Effect.mapError(toIngestError),
					)
				}),
			ingestLogs: ({ payload }) =>
				Effect.gen(function* () {
					const logPayload = payload as OtlpLogExportRequest
					yield* Effect.logInfo("motel.worker.ingest-logs-entry").pipe(
						Effect.annotateLogs(summarizeLogPayload(logPayload)),
					)
					return yield* store.ingestLogs(logPayload).pipe(
						Effect.tapCause((cause) =>
							Effect.logError("motel.worker.ingest-logs-failed").pipe(
								Effect.annotateLogs({
									cause: Cause.pretty(cause),
									...summarizeLogPayload(logPayload),
								}),
							),
						),
						Effect.tap((result) =>
							Effect.sync(() =>
								publish({
									_tag: "commit",
									records: result.insertedLogs,
									at: Date.now(),
								}),
							),
						),
						Effect.mapError(toIngestError),
					)
				}),
			ping: () => store.checkWritable.pipe(Effect.mapError(toIngestError)),
		}
	}),
)

const WorkerLive = RpcServer.layer(IngestRpcs, {
	onInvalidRequest: logInvalidRequest,
}).pipe(
	Layer.provide(IngestHandlers),
	Layer.provide(TelemetryStoreWorkerLive),
	Layer.provide(RpcServer.layerProtocolWorkerRunner),
	Layer.provide(BunWorkerRunner.layer),
)

Layer.launch(WorkerLive).pipe(
	Effect.provideService(WriterDiagnostics, publish),
	Effect.ensuring(Effect.sync(() => channel?.close())),
	BunRuntime.runMain,
)
