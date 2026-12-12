import { Effect, Layer, Stream } from "effect"
import { RpcSerialization } from "effect/rpc"
import * as RpcClient from "effect/rpc/RpcClient"

export type StdioProc = {
	readonly stdin: {
		readonly write: (data: Uint8Array) => number
		readonly flush: () => Promise<void> | void
	}
	readonly stdout: ReadableStream<Uint8Array>
}

export const makeQueryStdioProtocol = (proc: StdioProc) =>
	Layer.effect(
		RpcClient.Protocol,
		RpcClient.Protocol.make(
			Effect.fnUntraced(function* (writeResponse, clientIds) {
				const serialization = yield* RpcSerialization.RpcSerialization
				const parser = serialization.makeUnsafe({
					onDecodeError: (error) =>
						process.stderr.write(`decode error: ${String(error)}\n`),
				})
				const broadcast = (message: never) => {
					const ids = clientIds.size === 0 ? [0] : Array.from(clientIds)
					return Effect.forEach(ids, (id) => writeResponse(id, message), {
						discard: true,
					})
				}
				yield* Stream.fromAsyncIterable(
					proc.stdout as AsyncIterable<Uint8Array>,
					(e) => e as never,
				).pipe(
					Stream.runForEach((chunk) =>
						Effect.sync(
							() => parser.decode(chunk) as ReadonlyArray<never>,
						).pipe(
							Effect.flatMap((msgs) =>
								Effect.forEach(msgs, (m) => broadcast(m), { discard: true }),
							),
						),
					),
					Effect.forkScoped,
				)
				return {
					send: (_clientId: number, request: unknown) =>
						Effect.promise(async () => {
							const encoded = parser.encode(request as never)
							if (encoded !== undefined) {
								proc.stdin.write(encoded as never)
								await proc.stdin.flush()
							}
						}),
					supportsAck: serialization.supportsControlMessages !== false,
					supportsTransferables: false,
					codecFor: serialization.codecFor,
				}
			}),
		),
	).pipe(Layer.provide(RpcSerialization.layerNdjson))
