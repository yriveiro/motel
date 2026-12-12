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
import { SqlClient } from "effect/sql/SqlClient"
import { config } from "../../config.js"
import {
	bunTelemetryStoreCapabilities,
	type TelemetryStoreOptions,
} from "./internals.ts"
import {
	makeTelemetryStoreLayer,
	queryWorkerBootstrapSchedule,
	TelemetryStore,
	TelemetryStoreReadonly,
} from "./TelemetryStore.js"

export type { TelemetryStoreOptions } from "./internals.ts"
export type { TelemetryStoreReader } from "./TelemetryStore.ts"
export { queryWorkerBootstrapSchedule, TelemetryStore, TelemetryStoreReadonly }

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
		const current = yield* open.pipe(Effect.retry(queryWorkerBootstrapSchedule))
		yield* Effect.addFinalizer(() => Scope.close(current.scope, Exit.void))
		return TelemetryStoreReadonly.of(current.store)
	}),
)
