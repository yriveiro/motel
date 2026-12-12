import { Effect } from "effect"
import type { InvalidRequest } from "effect/rpc/RpcServer"

export const logInvalidRequest = (invalid: InvalidRequest) =>
	Effect.logWarning("motel.worker.invalid-rpc-request").pipe(
		Effect.annotateLogs({
			reason: invalid.reason,
			message: invalid.message,
			clientId: invalid.clientId,
		}),
	)
