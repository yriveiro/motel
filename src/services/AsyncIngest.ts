/**
 * Main-thread client for the telemetry worker's ingest RPCs.
 *
 * The HTTP handlers for POST /v1/traces and POST /v1/logs call into
 * this service instead of `TelemetryStore.ingestTraces/Logs`. Each
 * method sends a typed message to the worker, awaits the reply, and
 * returns the worker's result as an Effect. While the worker is
 * serialising a big batch into SQLite, the main thread's event loop
 * is FREE to answer /api/* queries — that's the whole point of the
 * offload. Without this, /api/health and friends queued behind long
 * ingests and reported p95 latencies of 3-5 seconds; after, they
 * stay responsive regardless of ingest load.
 *
 * The worker is spawned as a scope'd resource inside the layer. The
 * protocol pool is sized at 1 because SQLite only supports a single
 * writer at a time anyway — running N concurrent workers would just
 * queue them on SQLite's lock. When the outer scope closes (server
 * shutdown), `BunWorker.layer`'s finalizer sends a close message and
 * terminates the worker if it doesn't exit gracefully in 5s.
 */

import * as BunWorker from "@effect/platform-bun/BunWorker"
import { Context, Effect, Layer, Scope } from "effect"
import * as RpcClient from "effect/rpc/RpcClient"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type { WorkerError } from "effect/workers/WorkerError"
import { setIngestReadiness } from "./ingestReadiness.js"
import { IngestRpcs } from "./ingestRpc.ts"
import {
	type CachedClient,
	isTransportFailure,
	makeClientCache,
} from "./rpcClientLifetime.js"

type IngestClient = RpcClient.FromGroup<
	typeof IngestRpcs,
	RpcClientError | WorkerError
>

// RpcClient.make always surfaces RpcClientError in addition to the
// group's declared errors (transport failures, worker crashes, etc.),
// so the service shape has to mirror that. Without the explicit error
// type param, TS treats the declared and observed client types as
// unrelated structural mismatches.
export class AsyncIngest extends Context.Service<AsyncIngest, IngestClient>()(
	"@motel/AsyncIngest",
) {}

// Protocol: RpcClient.layerProtocolWorker manages a worker pool and
// sends structured-clone messages.
const WorkerProtocol = RpcClient.layerProtocolWorker({ size: 1 }).pipe(
	Layer.provide(
		BunWorker.layer(
			() => new Worker(new URL("./telemetryWorker.ts", import.meta.url)),
		),
	),
)

export const AsyncIngestLive = Layer.effect(
	AsyncIngest,
	Effect.gen(function* () {
		yield* Effect.sync(() => setIngestReadiness("starting"))
		const { get: getClient, recycle: recycleClient } = yield* makeClientCache<
			IngestClient,
			RpcClientError | WorkerError,
			never
		>((clientScope) =>
			Effect.gen(function* () {
				const protocolContext = yield* Layer.buildWithScope(
					WorkerProtocol,
					clientScope,
				)
				return yield* RpcClient.make(IngestRpcs).pipe(
					Effect.provide(protocolContext),
					Effect.provideService(Scope.Scope, clientScope),
				)
			}),
		)
		const markReady = Effect.sync(() => setIngestReadiness("ready"))
		const markFailed = Effect.sync(() => setIngestReadiness("failed"))
		const failClient = (entry: CachedClient<IngestClient>) =>
			Effect.andThen(markFailed, recycleClient(entry))
		// Start the sole writer/maintenance worker immediately, but do not make
		// HTTP health wait for SQLite bootstrap.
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
		return {
			ingestTraces: (input, options) =>
				Effect.flatMap(getClient, (entry) =>
					entry.client.ingestTraces(input, options).pipe(
						Effect.tap(() => markReady),
						Effect.tapError((error) =>
							isTransportFailure(error) ? failClient(entry) : markFailed,
						),
					),
				),
			ingestLogs: (input, options) =>
				Effect.flatMap(getClient, (entry) =>
					entry.client.ingestLogs(input, options).pipe(
						Effect.tap(() => markReady),
						Effect.tapError((error) =>
							isTransportFailure(error) ? failClient(entry) : markFailed,
						),
					),
				),
			ping: (input, options) =>
				Effect.flatMap(getClient, (entry) => entry.client.ping(input, options)),
		}
	}),
)
