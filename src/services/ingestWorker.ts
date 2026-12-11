import * as BunWorker from "@effect/platform-bun/BunWorker"
import { Effect, Latch, Layer, Scope } from "effect"
import * as RpcClient from "effect/rpc/RpcClient"
import { CloseTimeout } from "effect/workers/Worker"

const defaultSpawn = () =>
	new Worker(new URL("./telemetryWorker.ts", import.meta.url))

export const makeHandshakeSpawner = <W extends EventTarget>(spawn: () => W) => {
	let handshake = Latch.makeUnsafe(true)
	const spawnWithHandshake = (): W => {
		const worker = spawn()
		const spawned = Latch.makeUnsafe(false)
		handshake = spawned
		const settle = () => spawned.openUnsafe()
		worker.addEventListener("message", settle, { once: true })
		worker.addEventListener("error", settle, { once: true })
		worker.addEventListener("close", settle, { once: true })
		return worker
	}
	const awaitHandshake = Effect.gen(function* () {
		const timeout = yield* CloseTimeout
		yield* Effect.suspend(() => handshake.await).pipe(
			Effect.timeoutOption(timeout),
		)
	})
	return { spawn: spawnWithHandshake, awaitHandshake }
}

/**
 * The handshake gate must be added to `clientScope` after the protocol
 * layer: Effect runs finalizers in reverse order, so the gate runs before
 * the platform's close finalizer. A close message posted before the worker
 * handshake is dropped.
 */
export const buildIngestWorkerProtocol = (
	clientScope: Scope.Closeable,
	spawn: () => Worker = defaultSpawn,
) =>
	Effect.gen(function* () {
		const handshake = makeHandshakeSpawner(spawn)
		const protocol = RpcClient.layerProtocolWorker({ size: 1 }).pipe(
			Layer.provide(BunWorker.layer(handshake.spawn)),
		)
		const context = yield* Layer.buildWithScope(protocol, clientScope)
		yield* Scope.addFinalizer(clientScope, handshake.awaitHandshake)
		return context
	})
