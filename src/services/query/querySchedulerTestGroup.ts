import { Schema } from "effect"
import * as Rpc from "effect/rpc/Rpc"
import * as RpcGroup from "effect/rpc/RpcGroup"
import { StoreBackend } from "../telemetry/TelemetryStore.ts"

const count = Schema.Struct({ n: Schema.Number })

export const QuerySchedulerTestGroup = RpcGroup.make(
	Rpc.make("slow", { success: count, error: StoreBackend }),
	Rpc.make("medium", { success: count, error: StoreBackend }),
	Rpc.make("pid", {
		success: Schema.Struct({ token: Schema.String }),
		error: StoreBackend,
	}),
	Rpc.make("boom", { success: count, error: StoreBackend }),
	Rpc.make("short", { success: count, error: StoreBackend }),
	Rpc.make("record", {
		payload: { name: Schema.String },
		success: count,
		error: StoreBackend,
	}),
	Rpc.make("dbPath", {
		success: Schema.Struct({ path: Schema.String }),
		error: StoreBackend,
	}),
	Rpc.make("ping", {
		success: Schema.Struct({ ok: Schema.Boolean }),
		error: StoreBackend,
	}),
)
