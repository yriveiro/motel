import { Cause, Effect, Layer, Schema, Scope } from "effect"
import * as RpcClient from "effect/rpc/RpcClient"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type { WorkerError } from "effect/workers/WorkerError"
import { config } from "../../config.js"
import {
	IngestProgress,
	setIngestProgress,
	setIngestReadiness,
	WriterEvent,
} from "../telemetry/ingestReadiness.js"
import { AsyncIngest, type IngestClient } from "./AsyncIngestTag.ts"
import { buildIngestWorkerProtocol } from "./ingestClient.js"
import { IngestRpcs } from "./ingestRpc.ts"
import {
	type CachedClient,
	isTransportFailure,
	makeClientCache,
} from "./rpcClientLifetime.js"

export { AsyncIngest }

const ingestConnectionHooks = Layer.succeed(
	RpcClient.ConnectionHooks,
	RpcClient.ConnectionHooks.of({
		onConnect: Effect.logInfo("motel.async-ingest.worker-connected"),
		onDisconnect: Effect.logWarning("motel.async-ingest.worker-disconnected"),
	}),
)

const asRecord = (value: unknown) =>
	typeof value === "object" && value !== null
		? (value as Record<string, unknown>)
		: undefined

const summarizeTracePayload = (input: { readonly payload: unknown }) => {
	const resourceSpans = asRecord(input.payload)?.resourceSpans
	const resources = Array.isArray(resourceSpans) ? resourceSpans : []
	let spanCount = 0
	for (const resource of resources) {
		const scopeSpans = asRecord(resource)?.scopeSpans
		if (!Array.isArray(scopeSpans)) continue
		for (const scope of scopeSpans) {
			const spans = asRecord(scope)?.spans
			if (Array.isArray(spans)) spanCount += spans.length
		}
	}
	return { resourceSpans: resources.length, spanCount }
}

const summarizeLogPayload = (input: { readonly payload: unknown }) => {
	const resourceLogs = asRecord(input.payload)?.resourceLogs
	const resources = Array.isArray(resourceLogs) ? resourceLogs : []
	let logCount = 0
	for (const resource of resources) {
		const scopeLogs = asRecord(resource)?.scopeLogs
		if (!Array.isArray(scopeLogs)) continue
		for (const scope of scopeLogs) {
			const logRecords = asRecord(scope)?.logRecords
			if (Array.isArray(logRecords)) logCount += logRecords.length
		}
	}
	return { resourceLogs: resources.length, logCount }
}

export const AsyncIngestLive = Layer.effect(
	AsyncIngest,
	Effect.gen(function* () {
		const progress = new IngestProgress()
		yield* Effect.sync(() => setIngestProgress(progress))
		const channelName =
			config.otel.ingestDiagnosticsChannel ??
			`motel-ingest-${process.pid}-${crypto.randomUUID()}`
		const channel = yield* Effect.acquireRelease(
			Effect.sync(() => new BroadcastChannel(channelName)),
			(broadcast) => Effect.sync(() => broadcast.close()),
		)
		channel.onmessage = ({ data }) => {
			try {
				progress.receive(Schema.decodeUnknownSync(WriterEvent)(data))
			} catch {
				return
			}
		}
		let latestWorker: Worker | undefined
		const spawnWorker = () => {
			const worker = new Worker(new URL("./ingestWorker.ts", import.meta.url), {
				env: {
					...process.env,
					MOTEL_INGEST_DIAGNOSTICS_CHANNEL: channelName,
				},
			})
			latestWorker = worker
			const failIfLatest = () => {
				if (latestWorker === worker) progress.fail()
			}
			worker.addEventListener("error", failIfLatest)
			worker.addEventListener("close", failIfLatest)
			return worker
		}
		const makeClient = (clientScope: Scope.Closeable) => {
			const protocolLayer = Layer.effectContext(
				buildIngestWorkerProtocol(clientScope, spawnWorker),
			).pipe(Layer.provide(ingestConnectionHooks))
			return RpcClient.make(IngestRpcs).pipe(
				Effect.provide(protocolLayer),
				Effect.provideService(Scope.Scope, clientScope),
			)
		}
		const { get: getClient, recycle: recycleClient } = yield* makeClientCache<
			IngestClient,
			RpcClientError | WorkerError,
			never
		>(makeClient)
		const markReady = Effect.sync(() => setIngestReadiness("ready"))
		const markFailed = Effect.sync(() => setIngestReadiness("failed"))
		const failClient = (entry: CachedClient<IngestClient>) =>
			Effect.andThen(markFailed, recycleClient(entry))
		yield* Effect.forkScoped(
			getClient.pipe(
				Effect.flatMap((entry) =>
					entry.client
						.ping(undefined)
						.pipe(Effect.tapError(() => failClient(entry))),
				),
				Effect.tap(() => markReady),
				Effect.tapError(() => markFailed),
				Effect.ignore({
					log: "Unhandled",
					message: "motel.AsyncIngest.prewarm",
				}),
			),
		)
		const track = <A, E, R>(
			bytes: number,
			effect: Effect.Effect<A, E, R>,
		): Effect.Effect<A, E, R> =>
			Effect.acquireUseRelease(
				Effect.sync(() => progress.begin(bytes)),
				() => effect,
				(finish) => Effect.sync(finish),
			)
		return {
			readiness: Effect.sync(() => progress.snapshot()),
			ingestTraces: (input, options) =>
				track(
					input.bytes ?? 0,
					Effect.gen(function* () {
						yield* Effect.logInfo("motel.async-ingest.traces-dispatch").pipe(
							Effect.annotateLogs(summarizeTracePayload(input)),
						)
						const entry = yield* getClient
						return yield* entry.client.ingestTraces(input, options).pipe(
							Effect.tapCause((cause) =>
								Effect.logError("motel.async-ingest.traces-rpc-failed").pipe(
									Effect.annotateLogs({
										cause: Cause.pretty(cause),
										...summarizeTracePayload(input),
									}),
								),
							),
							Effect.tap(() => markReady),
							Effect.tapError((error) =>
								isTransportFailure(error) ? failClient(entry) : markFailed,
							),
						)
					}),
				),
			ingestLogs: (input, options) =>
				track(
					input.bytes ?? 0,
					Effect.gen(function* () {
						yield* Effect.logInfo("motel.async-ingest.logs-dispatch").pipe(
							Effect.annotateLogs(summarizeLogPayload(input)),
						)
						const entry = yield* getClient
						return yield* entry.client.ingestLogs(input, options).pipe(
							Effect.tapCause((cause) =>
								Effect.logError("motel.async-ingest.logs-rpc-failed").pipe(
									Effect.annotateLogs({
										cause: Cause.pretty(cause),
										...summarizeLogPayload(input),
									}),
								),
							),
							Effect.tap(() => markReady),
							Effect.tapError((error) =>
								isTransportFailure(error) ? failClient(entry) : markFailed,
							),
						)
					}),
				),
			ping: (input, options) =>
				Effect.flatMap(getClient, (entry) => entry.client.ping(input, options)),
		}
	}),
)
