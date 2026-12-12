import { Effect, Exit, Option, Scope, SynchronizedRef } from "effect"
import { RpcClientError } from "effect/rpc/RpcClientError"
import { WorkerError } from "effect/workers/WorkerError"

export const isTransportFailure = (
	error: unknown,
): error is RpcClientError | WorkerError =>
	error instanceof RpcClientError || error instanceof WorkerError

export type CachedClient<A> = {
	readonly client: A
	readonly clientScope: Scope.Closeable
}

export const makeClientCache = <A, E, R>(
	build: (clientScope: Scope.Closeable) => Effect.Effect<A, E, R>,
): Effect.Effect<
	{
		readonly get: Effect.Effect<CachedClient<A>, E, R>
		readonly recycle: (entry: CachedClient<A>) => Effect.Effect<void>
	},
	never,
	Scope.Scope
> =>
	Effect.gen(function* () {
		const parentScope = yield* Scope.Scope
		const cache = yield* SynchronizedRef.make(Option.none<CachedClient<A>>())
		const get = SynchronizedRef.modifyEffect(cache, (current) =>
			Option.isSome(current)
				? Effect.succeed([current.value, current] as const)
				: Effect.gen(function* () {
						const clientScope = yield* Scope.fork(parentScope, "sequential")
						const client = yield* build(clientScope).pipe(
							Effect.onError(() =>
								Scope.close(clientScope, Exit.void).pipe(Effect.ignore),
							),
						)
						const entry = { client, clientScope }
						return [entry, Option.some(entry)] as const
					}).pipe(Effect.uninterruptible),
		)
		const recycle = (entry: CachedClient<A>) =>
			SynchronizedRef.modify(cache, (current) =>
				Option.isSome(current) && current.value === entry
					? ([true, Option.none<CachedClient<A>>()] as const)
					: ([false, current] as const),
			).pipe(
				Effect.flatMap((owned) =>
					owned ? Scope.close(entry.clientScope, Exit.void) : Effect.void,
				),
			)
		return { get, recycle }
	})
