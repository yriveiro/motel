import { fileURLToPath } from "node:url"
import { Effect, Exit, Layer, Scope } from "effect"
import { RpcSerialization } from "effect/rpc"
import type * as Rpc from "effect/rpc/Rpc"
import * as RpcClient from "effect/rpc/RpcClient"
import { RpcClientError } from "effect/rpc/RpcClientError"
import type * as RpcGroup from "effect/rpc/RpcGroup"
import { WorkerError } from "effect/workers/WorkerError"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./queryRpc.js"
import { makeQueryStdioProtocol, type StdioProc } from "./queryStdioProtocol.ts"
import type { StoreBackend } from "./TelemetryStore.ts"

type Client<Group> = RpcClient.FromGroup<Group, RpcClientError | WorkerError>

type Pending<Group> = {
	readonly op: (
		client: Client<Group>,
	) => Effect.Effect<unknown, StoreBackend | RpcClientError | WorkerError>
	readonly resolve: (value: unknown) => void
	readonly reject: (error: Error) => void
	readonly signal: AbortSignal
	timer?: ReturnType<typeof setTimeout>
	onAbort?: () => void
	cancelled?: Error
	abandoned?: boolean
	generation?: Generation<Group>
}

const isTransportFailure = (
	error: unknown,
): error is RpcClientError | WorkerError =>
	error instanceof RpcClientError || error instanceof WorkerError

class Generation<Group> {
	readonly ready: Promise<Client<Group>>
	closed = false
	private stopping?: Promise<void>
	private readonly proc: ReturnType<typeof Bun.spawn>
	private scope?: Scope.Closeable

	constructor(
		group: Group,
		workerEntry: URL,
		environment: Record<string, string> | undefined,
		private readonly readyCheck: (client: Client<Group>) => Promise<unknown>,
	) {
		const proc = Bun.spawn([process.execPath, fileURLToPath(workerEntry)], {
			stdin: "pipe",
			stdout: "pipe",
			stderr: "inherit",
			env: { ...process.env, ...environment },
		})
		this.proc = proc
		const ready = (async (): Promise<Client<Group>> => {
			try {
				const scope = await Effect.runPromise(Scope.make())
				this.scope = scope
				const context = await Effect.runPromise(
					Layer.buildWithScope(
						makeQueryStdioProtocol(proc as unknown as StdioProc),
						scope,
					),
				)
				const client = (await Effect.runPromise(
					RpcClient.make(group as RpcGroup.RpcGroup<Rpc.Any>).pipe(
						Effect.provide(context),
						Effect.provide(RpcSerialization.layerNdjson),
						Effect.provideService(Scope.Scope, scope),
					),
				)) as unknown as Client<Group>
				await this.raceExit(this.readyCheck(client))
				return client
			} catch (error) {
				this.closed = true
				void this.stop().catch(() => {})
				throw error instanceof QueryUnavailable
					? error
					: new QueryUnavailable({ message: String(error) })
			}
		})()
		this.ready = ready
		void this.ready.catch(() => {})
	}

	private raceExit<A>(promise: Promise<A>): Promise<A> {
		return Promise.race([
			promise,
			this.proc.exited.then(() => {
				throw new QueryUnavailable({ message: "Query process exited" })
			}),
		])
	}

	call<A>(
		effect: Effect.Effect<A, StoreBackend | RpcClientError | WorkerError>,
	): Promise<A> {
		return this.raceExit(Effect.runPromise(effect))
	}

	stop(): Promise<void> {
		if (!this.stopping) {
			this.stopping = (async () => {
				this.closed = true
				try {
					this.proc.kill("SIGKILL")
				} catch {}
				try {
					await this.proc.exited
				} catch {}
				if (this.scope) {
					void Effect.runPromise(Scope.close(this.scope, Exit.void)).catch(
						() => {},
					)
				}
			})()
		}
		return this.stopping
	}
}

export class QueryScheduler<Group> {
	private readonly queued: Pending<Group>[] = []
	private readonly outstanding = new Set<Pending<Group>>()
	private active?: Pending<Group>
	private generation?: Generation<Group>
	private closed = false

	constructor(
		private readonly options: {
			group: Group
			workerEntry: URL
			environment?: Record<string, string>
			capacity: number
			deadlineMs: number
			readyCheck: (client: Client<Group>) => Promise<unknown>
		},
	) {}

	execute<A>(
		op: (
			client: Client<Group>,
		) => Effect.Effect<A, StoreBackend | RpcClientError | WorkerError>,
		signal: AbortSignal,
	): Promise<A> {
		if (this.closed)
			return Promise.reject(
				new QueryUnavailable({ message: "Query scheduler is closed" }),
			)
		if (signal.aborted)
			return Promise.reject(
				new QueryUnavailable({ message: "Query cancelled before admission" }),
			)
		if (this.outstanding.size >= this.options.capacity)
			return Promise.reject(
				new QueryOverloaded({
					message: "Readonly query capacity is exhausted; retry later",
				}),
			)
		return new Promise<A>((resolve, reject) => {
			const entry: Pending<Group> = {
				op: op as Pending<Group>["op"],
				resolve: resolve as (value: unknown) => void,
				reject,
				signal,
			}
			entry.onAbort = () =>
				this.cancel(
					entry,
					new QueryUnavailable({ message: "Query cancelled by caller" }),
				)
			entry.timer = setTimeout(
				() =>
					this.cancel(
						entry,
						new QueryDeadlineExceeded({
							message: `Query exceeded its ${this.options.deadlineMs} ms budget`,
						}),
					),
				this.options.deadlineMs,
			)
			signal.addEventListener("abort", entry.onAbort, { once: true })
			this.outstanding.add(entry)
			this.queued.push(entry)
			this.pump()
		})
	}

	private finish(entry: Pending<Group>) {
		clearTimeout(entry.timer)
		if (entry.onAbort) entry.signal.removeEventListener("abort", entry.onAbort)
		this.outstanding.delete(entry)
	}

	private cancel(entry: Pending<Group>, error: Error) {
		if (!this.outstanding.has(entry) || entry.cancelled) return
		if (
			this.active === entry &&
			!(error instanceof QueryDeadlineExceeded) &&
			!this.closed
		) {
			if (entry.abandoned) return
			entry.abandoned = true
			entry.reject(error)
			return
		}
		entry.cancelled = error
		if (this.active === entry) {
			void entry.generation?.stop()
		} else {
			const index = this.queued.indexOf(entry)
			if (index !== -1) this.queued.splice(index, 1)
			this.finish(entry)
			entry.reject(error)
		}
	}

	private pump() {
		if (this.active || this.closed) return
		const entry = this.queued.shift()
		if (!entry) return
		this.active = entry
		void this.run(entry)
	}

	private async run(entry: Pending<Group>) {
		try {
			const generation =
				this.generation && !this.generation.closed
					? this.generation
					: new Generation(
							this.options.group,
							this.options.workerEntry,
							this.options.environment,
							this.options.readyCheck,
						)
			this.generation = generation
			entry.generation = generation
			const client = await generation.ready
			if (entry.cancelled) throw entry.cancelled
			if (entry.abandoned) return
			let value: unknown
			try {
				value = await generation.call(entry.op(client))
			} catch (error) {
				if (isTransportFailure(error) || error instanceof QueryUnavailable) {
					if (this.generation === generation) this.generation = undefined
					await generation.stop()
					throw error instanceof QueryUnavailable
						? error
						: new QueryUnavailable({ message: String(error) })
				}
				throw error
			}
			if (entry.cancelled) throw entry.cancelled
			entry.resolve(value)
		} catch (error) {
			if (entry.cancelled) await entry.generation?.stop()
			entry.reject(
				entry.cancelled ??
					(error instanceof Error
						? error
						: new QueryUnavailable({ message: String(error) })),
			)
		} finally {
			this.finish(entry)
			this.active = undefined
			this.pump()
		}
	}

	async close() {
		this.closed = true
		for (const entry of [...this.outstanding])
			this.cancel(
				entry,
				new QueryUnavailable({ message: "Query scheduler is closing" }),
			)
		await this.generation?.stop()
	}
}
