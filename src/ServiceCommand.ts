import { Effect } from "effect"
import { usesLaunchAgentRuntime } from "./ServiceLifecycle.js"
import {
	createServiceManager,
	ServiceError,
	type ServiceManager,
	type ServiceStatus,
	type ServiceUninstallResult,
} from "./ServiceManager.js"

export type ActionableServiceCommand =
	| { readonly kind: "install"; readonly replace: boolean }
	| { readonly kind: "status" }
	| { readonly kind: "uninstall" }

const ISOLATED_RUNTIME_MESSAGE =
	"Refusing to manage the machine-global Motel service from an isolated runtime. Unset MOTEL_RUNTIME_DIR / MOTEL_OTEL_* overrides first."

export type ServiceCommandResult =
	| { readonly kind: "status"; readonly status: ServiceStatus }
	| {
			readonly kind: "uninstall"
			readonly result: ServiceUninstallResult
	  }

export type ServiceCommandOptions = {
	readonly service?: ServiceManager
	readonly runtime?: () => boolean
}

export const runServiceCommand = (
	command: ActionableServiceCommand,
	options: ServiceCommandOptions = {},
): Effect.Effect<ServiceCommandResult, ServiceError> => {
	if (
		command.kind !== "status" &&
		!(options.runtime ?? usesLaunchAgentRuntime)()
	) {
		return Effect.fail(new ServiceError("conflict", ISOLATED_RUNTIME_MESSAGE))
	}
	const service = options.service ?? createServiceManager()
	switch (command.kind) {
		case "install":
			return Effect.map(service.install(command.replace), (status) => ({
				kind: "status",
				status,
			}))
		case "status":
			return Effect.map(service.status, (status) => ({
				kind: "status",
				status,
			}))
		case "uninstall":
			return Effect.map(service.uninstall, (result) => ({
				kind: "uninstall",
				result,
			}))
	}
}
