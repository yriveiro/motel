import { Context, type Effect } from "effect"
import type * as RpcClient from "effect/rpc/RpcClient"
import type { RpcClientError } from "effect/rpc/RpcClientError"
import type { WorkerError } from "effect/workers/WorkerError"
import type { IngestReadiness } from "../telemetry/ingestReadiness.js"
import type { IngestRpcs } from "./ingestRpc.ts"

export type IngestClient = RpcClient.FromGroup<
	typeof IngestRpcs,
	RpcClientError | WorkerError
>

export class AsyncIngest extends Context.Service<
	AsyncIngest,
	IngestClient & { readonly readiness: Effect.Effect<IngestReadiness> }
>()("@motel/AsyncIngest") {}
