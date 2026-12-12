import { fileURLToPath } from "node:url"
import {
	Cause,
	Context,
	Deferred,
	Effect,
	Exit,
	Fiber,
	Layer,
	Ref,
	Scope,
} from "effect"
import { RpcSerialization } from "effect/rpc"
import type * as Rpc from "effect/rpc/Rpc"
import * as RpcClient from "effect/rpc/RpcClient"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type * as RpcGroup from "effect/rpc/RpcGroup"
import type { WorkerError } from "effect/workers/WorkerError"
import { StoreBackend } from "../telemetry/TelemetryStore.ts"
import { makeQueryStdioProtocol, type StdioProc } from "./queryStdioProtocol.ts"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./supervisorErrors.js"

export type SupervisorError =
	| QueryOverloaded
	| QueryDeadlineExceeded
	| QueryUnavailable

type Client<G> = RpcClient.FromGroup<G, RpcClientError | WorkerError>

export type SupervisorClient<G> = Client<G>

type Op<G> = (
	client: Client<G>,
) => Effect.Effect<unknown, StoreBackend | RpcClientError | WorkerError>

export type SupervisorFor<G> = {
	readonly submit: <A>(
		op: (
			client: Client<G>,
		) => Effect.Effect<A, StoreBackend | RpcClientError | WorkerError>,
	) => Effect.Effect<A, StoreBackend | SupervisorError>
}

type Generation<G> = {
	readonly proc: ReturnType<typeof Bun.spawn>
	readonly scope: Scope.Closeable
	readonly ready: Deferred.Deferred<Client<G>, QueryUnavailable>
	client?: Client<G>
	stopping: boolean
	closed: boolean
}

type PendingBase<G> = {
	readonly id: number
	readonly op: Op<G>
	readonly done: Deferred.Deferred<unknown, StoreBackend | SupervisorError>
	deadlineFiber?: Fiber.Fiber<void, never>
}

type Queued<G> = PendingBase<G> & { readonly _tag: "Queued" }

type ActiveFields<G> = PendingBase<G> & {
	generation?: Generation<G>
	cancelError?: SupervisorError
	settled?: boolean
}

type Active<G> = ActiveFields<G> & { readonly _tag: "Active" }
type Abandoned<G> = ActiveFields<G> & { readonly _tag: "Abandoned" }
type Pending<G> = Queued<G> | Active<G> | Abandoned<G>

type State<G> = {
	closed: boolean
	outstanding: Map<number, Pending<G>>
	queued: Array<number>
	activeId: number | undefined
	generation: Generation<G> | undefined
	nextId: number
}

const buildSupervisor = <G extends RpcGroup.Any>(opts: {
	group: G
	workerEntry: URL
	environment?: Record<string, string>
	capacity: number
	deadlineMs: number
	readyCheck: (client: Client<G>) => Effect.Effect<unknown, unknown, never>
}) =>
	Effect.gen(function* () {
		const supervisorScope = yield* Scope.Scope
		const stateRef = yield* Ref.make<State<G>>({
			closed: false,
			outstanding: new Map(),
			queued: [],
			activeId: undefined,
			generation: undefined,
			nextId: 0,
		})

		const withEntry = (
			s: State<G>,
			id: number,
			entry: Pending<G>,
		): State<G> => {
			const outstanding = new Map(s.outstanding)
			outstanding.set(id, entry)
			return { ...s, outstanding }
		}

		const stopGeneration = (gen: Generation<G>) =>
			Effect.gen(function* () {
				yield* Effect.sync(() => {
					if (gen.stopping) return
					gen.stopping = true
					gen.closed = true
					try {
						gen.proc.kill("SIGKILL")
					} catch {}
				})
				yield* Effect.promise(() =>
					gen.proc.exited.then(
						() => undefined,
						() => undefined,
					),
				)
				yield* Effect.forkDetach(
					Scope.close(gen.scope, Exit.void).pipe(Effect.ignore),
				)
			})

		const raceExit = <A, E, R>(
			gen: Generation<G>,
			effect: Effect.Effect<A, E, R>,
		) =>
			Effect.tryPromise({
				try: () =>
					Promise.race([
						Effect.runPromise(effect as Effect.Effect<A, E, never>),
						gen.proc.exited.then(() => {
							throw new QueryUnavailable({
								message: "Query process exited",
							})
						}),
					]) as Promise<A>,
				catch: (error) => error as E | QueryUnavailable,
			})

		const clearGeneration = (gen: Generation<G>) =>
			Ref.update(stateRef, (s) =>
				s.generation === gen ? { ...s, generation: undefined } : s,
			)

		const ensureGenerationEffect = Effect.gen(function* () {
			const current = (yield* Ref.get(stateRef)).generation
			if (current && !current.closed && !current.stopping) return current
			const proc = yield* Effect.sync(() =>
				Bun.spawn([process.execPath, fileURLToPath(opts.workerEntry)], {
					stdin: "pipe",
					stdout: "pipe",
					stderr: "inherit",
					env: { ...process.env, ...opts.environment },
				}),
			)
			const genScope = yield* Scope.fork(supervisorScope, "sequential")
			const ready = yield* Deferred.make<Client<G>, QueryUnavailable>()
			const gen: Generation<G> = {
				proc,
				scope: genScope,
				ready,
				stopping: false,
				closed: false,
			}
			yield* Ref.update(stateRef, (s) => ({ ...s, generation: gen }))
			const buildExit = yield* Effect.exit(
				Effect.gen(function* () {
					const context = yield* Layer.buildWithScope(
						makeQueryStdioProtocol(proc as unknown as StdioProc),
						genScope,
					)
					const clientRaw = yield* RpcClient.make(
						opts.group as unknown as RpcGroup.RpcGroup<Rpc.Any>,
					).pipe(
						Effect.provide(context),
						Effect.provide(RpcSerialization.layerNdjson),
						Effect.provideService(Scope.Scope, genScope),
					)
					const client = clientRaw as unknown as Client<G>
					gen.client = client
					yield* raceExit(gen, opts.readyCheck(client))
					return client
				}),
			)
			if (Exit.isSuccess(buildExit)) {
				yield* Deferred.succeed(gen.ready, buildExit.value)
			} else {
				gen.closed = true
				yield* Deferred.fail(
					gen.ready,
					new QueryUnavailable({
						message: String(Cause.squash(buildExit.cause)),
					}),
				)
				yield* stopGeneration(gen)
			}
			return gen
		})

		type SettleDecision =
			| {
					readonly done: Deferred.Deferred<
						unknown,
						StoreBackend | SupervisorError
					>
					readonly exit: Exit.Exit<unknown, StoreBackend | SupervisorError>
			  }
			| undefined

		const settleEntry = (
			id: number,
			defaultExit: Exit.Exit<unknown, StoreBackend | SupervisorError>,
		) =>
			Effect.gen(function* () {
				const decision: SettleDecision = yield* Ref.modify(
					stateRef,
					(s): readonly [SettleDecision, State<G>] => {
						const entry = s.outstanding.get(id)
						if (!entry) return [undefined, s]
						const settle = (
							exit: Exit.Exit<unknown, StoreBackend | SupervisorError>,
						): readonly [SettleDecision, State<G>] =>
							entry._tag === "Queued"
								? [{ done: entry.done, exit }, s]
								: [
										{ done: entry.done, exit },
										withEntry(s, id, { ...entry, settled: true }),
									]
						if (entry._tag !== "Queued" && entry.cancelError)
							return settle(Exit.fail(entry.cancelError))
						if (entry._tag === "Abandoned") return [undefined, s]
						return settle(defaultExit)
					},
				)
				if (decision) yield* Deferred.done(decision.done, decision.exit)
			})

		const tryDispatch: Effect.Effect<void, never, never> = Effect.gen(
			function* () {
				const dispatchedId: number | undefined = yield* Ref.modify(
					stateRef,
					(s): readonly [number | undefined, State<G>] => {
						if (s.closed || s.activeId !== undefined) return [undefined, s]
						const id = s.queued[0]
						if (id === undefined) return [undefined, s]
						const entry = s.outstanding.get(id)
						if (entry?._tag !== "Queued")
							return [undefined, { ...s, queued: s.queued.slice(1) }]
						const active: Active<G> = { ...entry, _tag: "Active" }
						const outstanding = new Map(s.outstanding)
						outstanding.set(id, active)
						return [
							id,
							{
								...s,
								outstanding,
								queued: s.queued.slice(1),
								activeId: id,
							},
						]
					},
				)
				if (dispatchedId === undefined) return
				yield* Effect.forkIn(
					runEntry(dispatchedId) as Effect.Effect<void, never, never>,
					supervisorScope,
				)
			},
		)

		const runEntry = (id: number): Effect.Effect<void, never, never> =>
			Effect.uninterruptibleMask((restore) =>
				Effect.gen(function* () {
					const inner = Effect.gen(function* () {
						const gen = yield* ensureGenerationEffect
						yield* Ref.update(stateRef, (s) => {
							const entry = s.outstanding.get(id)
							if (!entry || entry._tag === "Queued") return s
							return withEntry(s, id, { ...entry, generation: gen })
						})
						const readyExit = yield* Effect.exit(Deferred.await(gen.ready))
						if (Exit.isFailure(readyExit)) {
							yield* clearGeneration(gen)
							yield* stopGeneration(gen)
							yield* settleEntry(
								id,
								Exit.fail(
									new QueryUnavailable({
										message: "Query process exited or failed ready check",
									}),
								),
							)
							return
						}
						const entrySnap = (yield* Ref.get(stateRef)).outstanding.get(id)
						if (!entrySnap || entrySnap._tag === "Queued") return
						if (entrySnap.cancelError) {
							yield* stopGeneration(gen)
							yield* settleEntry(id, Exit.fail(entrySnap.cancelError))
							return
						}
						if (entrySnap._tag === "Abandoned") return
						const client = gen.client as Client<G>
						const opExit = yield* Effect.exit(
							restore(raceExit(gen, entrySnap.op(client))),
						)
						if (Exit.isSuccess(opExit)) {
							yield* settleEntry(id, Exit.succeed(opExit.value))
							return
						}
						const squashed = Cause.squash(opExit.cause)
						if (squashed instanceof StoreBackend) {
							yield* settleEntry(id, Exit.fail(squashed))
							return
						}
						yield* clearGeneration(gen)
						yield* stopGeneration(gen)
						yield* settleEntry(
							id,
							Exit.fail(new QueryUnavailable({ message: String(squashed) })),
						)
					})
					const innerExit = yield* Effect.exit(inner)
					if (Exit.isFailure(innerExit)) {
						yield* settleEntry(
							id,
							Exit.fail(
								new QueryUnavailable({
									message: String(Cause.squash(innerExit.cause)),
								}),
							),
						)
					}
					const cleanup: { deadlineFiber?: Fiber.Fiber<void, never> } =
						yield* Ref.modify(
							stateRef,
							(
								s,
							): readonly [
								{ deadlineFiber?: Fiber.Fiber<void, never> },
								State<G>,
							] => {
								const entry = s.outstanding.get(id)
								const outstanding = new Map(s.outstanding)
								outstanding.delete(id)
								return [
									{ deadlineFiber: entry?.deadlineFiber },
									{
										...s,
										outstanding,
										activeId: s.activeId === id ? undefined : s.activeId,
									},
								]
							},
						)
					if (cleanup.deadlineFiber)
						yield* Fiber.interrupt(cleanup.deadlineFiber)
					yield* tryDispatch
				}),
			)

		const onDeadline = (id: number) =>
			Effect.gen(function* () {
				type Decision =
					| {
							readonly _tag: "QueuedCancel"
							readonly done: Deferred.Deferred<
								unknown,
								StoreBackend | SupervisorError
							>
							readonly error: QueryDeadlineExceeded
					  }
					| {
							readonly _tag: "ActiveCancel"
							readonly done: Deferred.Deferred<
								unknown,
								StoreBackend | SupervisorError
							>
							readonly error: QueryDeadlineExceeded
							readonly generation: Generation<G> | undefined
					  }
					| { readonly _tag: "None" }
				const decision: Decision = yield* Ref.modify(
					stateRef,
					(s): readonly [Decision, State<G>] => {
						const entry = s.outstanding.get(id)
						if (!entry) return [{ _tag: "None" }, s]
						const error = new QueryDeadlineExceeded({
							message: `Query exceeded its ${opts.deadlineMs} ms budget`,
						})
						if (entry._tag === "Queued") {
							const outstanding = new Map(s.outstanding)
							outstanding.delete(id)
							return [
								{ _tag: "QueuedCancel", done: entry.done, error },
								{
									...s,
									outstanding,
									queued: s.queued.filter((q) => q !== id),
								},
							]
						}
						if (entry.cancelError || entry.settled) return [{ _tag: "None" }, s]
						const generation = entry.generation ?? s.generation
						const outstanding = new Map(s.outstanding)
						outstanding.set(id, { ...entry, cancelError: error })
						return [
							{ _tag: "ActiveCancel", done: entry.done, error, generation },
							{
								...s,
								outstanding,
								generation:
									s.generation === generation ? undefined : s.generation,
							},
						]
					},
				)
				if (decision._tag === "QueuedCancel") {
					yield* Deferred.done(decision.done, Exit.fail(decision.error))
				} else if (decision._tag === "ActiveCancel") {
					if (decision.generation) yield* stopGeneration(decision.generation)
					yield* Deferred.done(decision.done, Exit.fail(decision.error))
				}
			})

		const onCallerInterrupt = (id: number) =>
			Effect.uninterruptible(
				Effect.gen(function* () {
					type Decision =
						| {
								readonly _tag: "Queued"
								readonly done: Deferred.Deferred<
									unknown,
									StoreBackend | SupervisorError
								>
								readonly deadlineFiber?: Fiber.Fiber<void, never>
						  }
						| { readonly _tag: "Abandoned" }
						| { readonly _tag: "None" }
					const decision: Decision = yield* Ref.modify(
						stateRef,
						(s): readonly [Decision, State<G>] => {
							const entry = s.outstanding.get(id)
							if (!entry) return [{ _tag: "None" }, s]
							if (entry._tag === "Queued") {
								const outstanding = new Map(s.outstanding)
								outstanding.delete(id)
								return [
									{
										_tag: "Queued",
										done: entry.done,
										deadlineFiber: entry.deadlineFiber,
									},
									{
										...s,
										outstanding,
										queued: s.queued.filter((q) => q !== id),
									},
								]
							}
							if (entry._tag === "Active") {
								const outstanding = new Map(s.outstanding)
								outstanding.set(id, { ...entry, _tag: "Abandoned" })
								return [{ _tag: "Abandoned" }, { ...s, outstanding }]
							}
							return [{ _tag: "None" }, s]
						},
					)
					if (decision._tag === "Queued") {
						if (decision.deadlineFiber)
							yield* Fiber.interrupt(decision.deadlineFiber)
						yield* Deferred.done(
							decision.done,
							Exit.fail(
								new QueryUnavailable({
									message: "Query cancelled by caller",
								}),
							),
						)
					}
				}),
			)

		const closeSupervisor = Effect.uninterruptible(
			Effect.gen(function* () {
				type Decision = {
					readonly queuedSettles: Array<{
						done: Deferred.Deferred<unknown, StoreBackend | SupervisorError>
						exit: Exit.Exit<unknown, StoreBackend | SupervisorError>
					}>
					readonly activeSettles: Array<{
						done: Deferred.Deferred<unknown, StoreBackend | SupervisorError>
						exit: Exit.Exit<unknown, StoreBackend | SupervisorError>
					}>
					readonly generations: Array<Generation<G>>
				}
				const decision: Decision = yield* Ref.modify(
					stateRef,
					(s): readonly [Decision, State<G>] => {
						const closing = new QueryUnavailable({
							message: "Query supervisor is closing",
						})
						const outstanding = new Map(s.outstanding)
						const queuedSettles: Decision["queuedSettles"] = []
						const activeSettles: Decision["activeSettles"] = []
						const generations = new Set<Generation<G>>()
						for (const entry of s.outstanding.values()) {
							if (entry._tag === "Queued") {
								outstanding.delete(entry.id)
								queuedSettles.push({
									done: entry.done,
									exit: Exit.fail(closing),
								})
							} else {
								if (!entry.cancelError)
									outstanding.set(entry.id, {
										...entry,
										cancelError: closing,
									})
								activeSettles.push({
									done: entry.done,
									exit: Exit.fail(closing),
								})
								const gen = entry.generation ?? s.generation
								if (gen) generations.add(gen)
							}
						}
						if (s.generation) generations.add(s.generation)
						return [
							{
								queuedSettles,
								activeSettles,
								generations: Array.from(generations),
							},
							{
								...s,
								closed: true,
								outstanding,
								queued: s.queued.filter((qid) => outstanding.has(qid)),
								generation: undefined,
							},
						]
					},
				)
				for (const settle of decision.queuedSettles)
					yield* Deferred.done(settle.done, settle.exit)
				for (const gen of decision.generations) yield* stopGeneration(gen)
				for (const settle of decision.activeSettles)
					yield* Deferred.done(settle.done, settle.exit)
			}),
		)

		yield* Effect.addFinalizer(() => closeSupervisor)

		const submit = <A>(
			op: (
				client: Client<G>,
			) => Effect.Effect<A, StoreBackend | RpcClientError | WorkerError>,
		): Effect.Effect<A, StoreBackend | SupervisorError> =>
			Effect.uninterruptibleMask((restore) =>
				Effect.gen(function* () {
					const done = yield* Deferred.make<
						unknown,
						StoreBackend | SupervisorError
					>()
					type Admission =
						| { readonly _tag: "Closed" }
						| { readonly _tag: "Overloaded" }
						| { readonly _tag: "Admitted"; readonly id: number }
					const admission: Admission = yield* Ref.modify(
						stateRef,
						(s): readonly [Admission, State<G>] => {
							if (s.closed) return [{ _tag: "Closed" }, s]
							if (s.outstanding.size >= opts.capacity)
								return [{ _tag: "Overloaded" }, s]
							const id = s.nextId + 1
							const entry: Queued<G> = {
								_tag: "Queued",
								id,
								op: op as Op<G>,
								done,
							}
							const outstanding = new Map(s.outstanding)
							outstanding.set(id, entry)
							return [
								{ _tag: "Admitted", id },
								{
									...s,
									outstanding,
									queued: [...s.queued, id],
									nextId: id,
								},
							]
						},
					)
					if (admission._tag === "Closed")
						return yield* Effect.fail(
							new QueryUnavailable({
								message: "Query supervisor is closed",
							}),
						)
					if (admission._tag === "Overloaded")
						return yield* Effect.fail(
							new QueryOverloaded({
								message: "Readonly query capacity is exhausted; retry later",
							}),
						)
					const id = admission.id
					const deadlineFiber = yield* Effect.forkIn(
						Effect.sleep(opts.deadlineMs).pipe(Effect.andThen(onDeadline(id))),
						supervisorScope,
					)
					yield* Ref.update(stateRef, (s) => {
						const entry = s.outstanding.get(id)
						if (!entry) return s
						return withEntry(s, id, { ...entry, deadlineFiber })
					})
					yield* tryDispatch
					const value = yield* restore(
						Deferred.await(done).pipe(
							Effect.onInterrupt(() => onCallerInterrupt(id)),
						),
					)
					return value as A
				}),
			)

		return { submit } satisfies SupervisorFor<G>
	})

export const makeQuerySupervisor = <G extends RpcGroup.Any>(opts: {
	group: G
	workerEntry: URL
	environment?: Record<string, string>
	capacity: number
	deadlineMs: number
	readyCheck: (client: Client<G>) => Effect.Effect<unknown, unknown, never>
}) => {
	const tag = Context.Service<SupervisorFor<G>>("@motel/QuerySupervisor")
	const layer = Layer.effect(tag, buildSupervisor(opts))
	return { tag, layer }
}
