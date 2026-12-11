import { statSync } from "node:fs"
import { dirname } from "node:path"
import * as BunFileSystem from "@effect/platform-bun/BunFileSystem"
import { SqliteClient } from "@effect/sql-sqlite-bun"
import {
	Context,
	Duration,
	Effect,
	Exit,
	FileSystem,
	Layer,
	Scope,
} from "effect"
import * as Reactivity from "effect/reactivity/Reactivity"
import * as Semaphore from "effect/Semaphore"
import { SqlClient } from "effect/sql/SqlClient"
import { config } from "../config.js"
import {
	bunTelemetryStoreCapabilities,
	listServicesSql,
	makeTelemetryStoreLayer,
	queryWorkerBootstrapSchedule,
	TelemetryStore,
	type TelemetryStoreOptions,
	TelemetryStoreReadonly,
} from "./TelemetryStore.js"

export type {
	TelemetryStoreOptions,
	TelemetryStoreReader,
} from "./TelemetryStore.js"
export {
	listServicesSql,
	queryWorkerBootstrapSchedule,
	TelemetryStore,
	TelemetryStoreReadonly,
}

const makeBunSqliteClient = (opts: TelemetryStoreOptions) =>
	Effect.gen(function* () {
		const fileSystem = yield* FileSystem.FileSystem
		const databasePath = opts.databasePath ?? config.otel.databasePath
		yield* fileSystem.makeDirectory(dirname(databasePath), {
			recursive: true,
		})
		return yield* SqliteClient.make({
			filename: databasePath,
			readonly: opts.readonly,
			disableWAL: true,
			busyTimeout: Duration.seconds(15),
		})
	})

const bunSqliteClientLayer = (opts: TelemetryStoreOptions) =>
	Layer.effect(SqlClient, makeBunSqliteClient(opts)).pipe(
		Layer.provide(BunFileSystem.layer),
		Layer.provide(Reactivity.layer),
	)

export const makeBunTelemetryStoreLayer = (opts: TelemetryStoreOptions) =>
	makeTelemetryStoreLayer({
		...opts,
		capabilities: opts.capabilities ?? bunTelemetryStoreCapabilities,
	}).pipe(Layer.provide(bunSqliteClientLayer(opts)))

/**
 * Default writer runtime used by tests and direct store consumers.
 */
export const TelemetryStoreLive = makeBunTelemetryStoreLayer({
	readonly: false,
	runRetention: true,
})

/**
 * The ingest worker's writer. It is the managed daemon's sole owner of
 * schema migrations, FTS backfill, retention, and page reclamation.
 */
export const TelemetryStoreWorkerLive = TelemetryStoreLive

const fileIdentity = (path: string): string | null => {
	try {
		const stat = statSync(path)
		return `${stat.dev}:${stat.ino}`
	} catch {
		return null
	}
}

/**
 * Read-only instance for query-only processes (currently the TUI and
 * HTTP query handlers). Skips every DDL/DML statement at startup so
 * the connection can be opened while a writer is mid-transaction
 * without racing for the write lock. Provided as TelemetryStoreReadonly
 * — a distinct service identifier so it can coexist with the writer
 * TelemetryStore in the same runtime.
 *
 * Follows the file: once the database at the configured path is replaced
 * (`motel reset`), the next call reopens it. A connection left on the
 * deleted file fails with "disk I/O error" and pins its disk space until
 * the process exits.
 */
export const TelemetryStoreReadonlyLive = Layer.effect(
	TelemetryStoreReadonly,
	Effect.gen(function* () {
		const layer = Layer.effect(TelemetryStoreReadonly, TelemetryStore).pipe(
			Layer.provide(
				makeBunTelemetryStoreLayer({ readonly: true, runRetention: false }),
			),
		)
		const open = Effect.gen(function* () {
			const identity = fileIdentity(config.otel.databasePath)
			const scope = yield* Scope.make()
			const memoMap = yield* Layer.makeMemoMap
			const context = yield* Layer.buildWithMemoMap(layer, memoMap, scope).pipe(
				Effect.onError((cause) => Scope.close(scope, Exit.failCause(cause))),
			)
			return {
				identity,
				scope,
				store: Context.get(context, TelemetryStoreReadonly),
			}
		})

		let current = yield* open
		yield* Effect.addFinalizer(() => Scope.close(current.scope, Exit.void))
		const reopenLock = yield* Semaphore.make(1)

		const isCurrent = () => {
			const identity = fileIdentity(config.otel.databasePath)
			return identity === null || identity === current.identity
		}
		const currentStore = Effect.suspend(() =>
			isCurrent()
				? Effect.succeed(current.store)
				: reopenLock.withPermits(1)(
						Effect.suspend(() => {
							if (isCurrent()) return Effect.succeed(current.store)
							return Effect.gen(function* () {
								const previous = current
								current = yield* open
								yield* Scope.close(previous.scope, Exit.void)
								return current.store
							})
						}),
					),
		)

		type Store = TelemetryStoreReadonly["Service"]
		const delegate = (key: keyof Store): unknown => {
			if (Effect.isEffect(current.store[key])) {
				return Effect.flatMap(
					currentStore,
					(store) => store[key] as Effect.Effect<unknown, unknown>,
				)
			}
			return (...args: ReadonlyArray<unknown>) =>
				Effect.flatMap(currentStore, (store) =>
					(
						store[key] as (
							...args: ReadonlyArray<unknown>
						) => Effect.Effect<unknown, unknown>
					)(...args),
				)
		}
		return TelemetryStoreReadonly.of(
			Object.fromEntries(
				(Object.keys(current.store) as Array<keyof Store>).map((key) => [
					key,
					delegate(key),
				]),
			) as unknown as Store,
		)
	}),
)

/** Query-worker reader that waits for the sole writer to finish schema bootstrap. */
export const TelemetryStoreQueryWorkerLive = Layer.effect(
	TelemetryStoreReadonly,
	Effect.gen(function* () {
		const open = Effect.gen(function* () {
			const scope = yield* Scope.make()
			const memoMap = yield* Layer.makeMemoMap
			const context = yield* Layer.buildWithMemoMap(
				makeBunTelemetryStoreLayer({ readonly: true, runRetention: false }),
				memoMap,
				scope,
			).pipe(
				Effect.onError((cause) => Scope.close(scope, Exit.failCause(cause))),
			)
			return { scope, store: Context.get(context, TelemetryStore) }
		})
		const current = yield* open.pipe(
			Effect.retry(queryWorkerBootstrapSchedule),
		)
		yield* Effect.addFinalizer(() => Scope.close(current.scope, Exit.void))
		return TelemetryStoreReadonly.of(current.store)
	}),
)
