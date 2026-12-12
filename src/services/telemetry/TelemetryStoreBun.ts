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
import { config } from "../../Config.js"
import {
	bunTelemetryStoreCapabilities,
	type TelemetryStoreOptions,
} from "./Internals.ts"
import {
	makeTelemetryStoreLayer,
	queryWorkerBootstrapSchedule,
	TelemetryStore,
	TelemetryStoreReadonly,
} from "./TelemetryStore.js"

export type { TelemetryStoreOptions } from "./Internals.ts"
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

export const TelemetryStoreLive = makeBunTelemetryStoreLayer({
	readonly: false,
	runRetention: true,
})

export const TelemetryStoreWorkerLive = TelemetryStoreLive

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
