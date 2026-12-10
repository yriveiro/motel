import { afterAll, describe, expect, it, mock } from "bun:test"
import * as RealBunWorker from "@effect/platform-bun/BunWorker"
import { Deferred, Effect, Exit, Layer, ManagedRuntime, Queue } from "effect"
import * as RealRpcClient from "effect/rpc/RpcClient"
import { WorkerError, WorkerUnknownError } from "effect/workers/WorkerError"
import { IngestError } from "./ingestRpc.js"
import { QueryError } from "./queryRpc.js"

type Gate = {
	readonly label: string
	readonly generation: number
	readonly outcome: Deferred.Deferred<"ok" | "fail">
}

let clientBuilds = 0
let failure: Error | null = null
let gated = false
let prewarmed: Deferred.Deferred<void> | null = null
const registered = Effect.runSync(Queue.unbounded<Gate>())

const workerError = () =>
	new WorkerError({
		reason: new WorkerUnknownError({ message: "worker died" }),
	})

const respond = <A>(value: A) =>
	failure ? Effect.fail(failure) : Effect.succeed(value)

const fakeClient = (generation: number) => ({
	ingestTraces: (input: { readonly payload: { readonly label?: string } }) =>
		gated
			? Effect.gen(function* () {
					const outcome = yield* Deferred.make<"ok" | "fail">()
					yield* Queue.offer(registered, {
						label: input.payload.label ?? "",
						generation,
						outcome,
					})
					const result = yield* Deferred.await(outcome)
					return result === "ok"
						? { insertedSpans: 1 }
						: yield* Effect.fail(workerError())
				})
			: respond({ insertedSpans: 1 }),
	ingestLogs: () => respond({ insertedLogs: 1 }),
	ping: () =>
		prewarmed === null
			? Effect.void
			: Effect.asVoid(Deferred.succeed(prewarmed, undefined)),
	listServices: () => respond([] as ReadonlyArray<never>),
})

mock.module("effect/rpc/RpcClient", () => ({
	make: () => {
		clientBuilds += 1
		return Effect.succeed(fakeClient(clientBuilds))
	},
	layerProtocolWorker: () => Layer.empty,
}))

mock.module("@effect/platform-bun/BunWorker", () => ({
	layer: () => Layer.empty,
}))

afterAll(() => {
	mock.module("effect/rpc/RpcClient", () => RealRpcClient)
	mock.module("@effect/platform-bun/BunWorker", () => RealBunWorker)
})

const { AsyncIngest, AsyncIngestLive } = await import("./AsyncIngest.js")
const { TelemetryQueryLive } = await import("./TelemetryQuery.js")
const { TelemetryStoreReadonly } = await import("./TelemetryStore.js")

const ingestTraces = Effect.flatMap(AsyncIngest, (ingest) =>
	ingest.ingestTraces({ payload: {} }),
)
const ingestLabeled = (label: string) =>
	Effect.flatMap(AsyncIngest, (ingest) =>
		ingest.ingestTraces({ payload: { label } }),
	)
const listServices = Effect.flatMap(
	TelemetryStoreReadonly,
	(store) => store.listServices,
)

describe("worker client lifetime", () => {
	it("keeps the ingest client after a typed ingest error", async () => {
		clientBuilds = 0
		failure = new IngestError({ message: "bad payload" })
		const runtime = ManagedRuntime.make(AsyncIngestLive)
		try {
			expect(
				await runtime.runPromise(Effect.flip(ingestTraces)),
			).toBeInstanceOf(IngestError)
			expect(
				await runtime.runPromise(Effect.flip(ingestTraces)),
			).toBeInstanceOf(IngestError)
			expect(clientBuilds).toBe(1)
		} finally {
			failure = null
			await runtime.dispose()
		}
	})

	it("recycles the ingest client after a worker failure", async () => {
		clientBuilds = 0
		const runtime = ManagedRuntime.make(AsyncIngestLive)
		try {
			failure = workerError()
			await runtime.runPromise(Effect.flip(ingestTraces))
			failure = null
			expect(await runtime.runPromise(ingestTraces)).toEqual({
				insertedSpans: 1,
			})
			expect(clientBuilds).toBe(2)
		} finally {
			failure = null
			await runtime.dispose()
		}
	})

	it("keeps the newer client when a stale transport failure arrives", async () => {
		clientBuilds = 0
		failure = null
		gated = true
		prewarmed = Effect.runSync(Deferred.make<void>())
		const runtime = ManagedRuntime.make(AsyncIngestLive)
		try {
			await runtime.runPromise(Deferred.await(prewarmed))
			expect(clientBuilds).toBe(1)

			const first = runtime.runPromise(Effect.exit(ingestLabeled("first")))
			const stale = runtime.runPromise(Effect.exit(ingestLabeled("stale")))
			const gateList = await Promise.all([
				runtime.runPromise(Queue.take(registered)),
				runtime.runPromise(Queue.take(registered)),
			])
			const gateFor = (label: string) => {
				const gate = gateList.find((candidate) => candidate.label === label)
				if (!gate) throw new Error(`missing gate for ${label}`)
				return gate
			}
			expect(gateFor("first").generation).toBe(1)
			expect(gateFor("stale").generation).toBe(1)

			await runtime.runPromise(
				Deferred.succeed(gateFor("first").outcome, "fail"),
			)
			expect(Exit.isFailure(await first)).toBe(true)

			const replacement = runtime.runPromise(
				Effect.exit(ingestLabeled("replacement")),
			)
			const replacementGate = await runtime.runPromise(Queue.take(registered))
			expect(replacementGate.generation).toBe(2)
			expect(clientBuilds).toBe(2)

			await runtime.runPromise(
				Deferred.succeed(gateFor("stale").outcome, "fail"),
			)
			expect(Exit.isFailure(await stale)).toBe(true)

			const after = runtime.runPromise(ingestLabeled("after"))
			const afterGate = await runtime.runPromise(Queue.take(registered))
			expect(afterGate.generation).toBe(2)
			expect(clientBuilds).toBe(2)

			await runtime.runPromise(Deferred.succeed(afterGate.outcome, "ok"))
			expect(await after).toEqual({ insertedSpans: 1 })

			await runtime.runPromise(Deferred.succeed(replacementGate.outcome, "ok"))
			expect(Exit.isFailure(await replacement)).toBe(false)
		} finally {
			gated = false
			prewarmed = null
			failure = null
			await runtime.dispose()
		}
	})

	it("keeps the query client after a typed query error", async () => {
		clientBuilds = 0
		failure = new QueryError({ message: "bad query" })
		const runtime = ManagedRuntime.make(TelemetryQueryLive)
		try {
			await runtime.runPromise(Effect.flip(listServices))
			await runtime.runPromise(Effect.flip(listServices))
			expect(clientBuilds).toBe(1)
		} finally {
			failure = null
			await runtime.dispose()
		}
	})

	it("recycles the query client after a worker failure", async () => {
		clientBuilds = 0
		const runtime = ManagedRuntime.make(TelemetryQueryLive)
		try {
			failure = workerError()
			await runtime.runPromise(Effect.flip(listServices))
			failure = null
			expect(await runtime.runPromise(listServices)).toEqual([])
			expect(clientBuilds).toBe(2)
		} finally {
			failure = null
			await runtime.dispose()
		}
	})
})
