import { Schema } from "effect"
import * as Rpc from "effect/rpc/Rpc"
import * as RpcGroup from "effect/rpc/RpcGroup"
import { StructuredCloneable } from "./workerSchema.js"

export class QueryError extends Schema.TaggedError<QueryError>()("QueryError", {
	message: Schema.String,
}) {}

export const QueryRpcs = RpcGroup.make(
	Rpc.make("query", {
		payload: { method: Schema.String, args: Schema.Array(StructuredCloneable) },
		success: StructuredCloneable,
		error: QueryError,
	}),
)
