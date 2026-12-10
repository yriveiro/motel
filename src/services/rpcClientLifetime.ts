import { RpcClientError } from "effect/rpc/RpcClientError"
import { WorkerError } from "effect/workers/WorkerError"

export const isTransportFailure = (
	error: unknown,
): error is RpcClientError | WorkerError =>
	error instanceof RpcClientError || error instanceof WorkerError
