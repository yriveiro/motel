import { Effect } from "effect"
import {
	createLaunchAgentManager,
	LaunchAgentError,
	type LaunchAgentManager,
	type LaunchAgentStatus,
} from "./launchAgent.js"
import { usesLaunchAgentRuntime } from "./serviceLifecycle.js"

export type ActionableServiceCommand =
	| { readonly kind: "install"; readonly replace: boolean }
	| { readonly kind: "status" }
	| { readonly kind: "uninstall" }

export type ServiceCommand =
	| ActionableServiceCommand
	| { readonly kind: "help" }
	| { readonly kind: "invalid"; readonly message: string }

export const serviceUsage = `Usage:
  motel service install [--replace]
  motel service status
  motel service uninstall`

const ISOLATED_RUNTIME_MESSAGE =
	"Refusing to manage the machine-global Motel service from an isolated runtime. Unset MOTEL_RUNTIME_DIR / MOTEL_OTEL_* overrides first."

export const parseServiceCommand = (
	args: readonly string[],
): ServiceCommand => {
	const [command, ...rest] = args
	if (
		command === undefined ||
		command === "help" ||
		command === "--help" ||
		command === "-h"
	) {
		return { kind: "help" }
	}
	if (rest.includes("--help") || rest.includes("-h")) {
		return { kind: "help" }
	}
	switch (command) {
		case "install": {
			const unknown = rest.filter((argument) => argument !== "--replace")
			if (unknown.length > 0) {
				const argument = unknown[0] ?? ""
				return {
					kind: "invalid",
					message: argument.startsWith("-")
						? `Unknown option: ${argument}`
						: `Unexpected argument: ${argument}`,
				}
			}
			return { kind: "install", replace: rest.includes("--replace") }
		}
		case "status":
		case "uninstall":
			if (rest.length > 0) {
				return {
					kind: "invalid",
					message: `motel service ${command} takes no arguments.`,
				}
			}
			return { kind: command }
		default:
			return {
				kind: "invalid",
				message: `Unknown service command: ${command}`,
			}
	}
}

export type ServiceCommandResult =
	| { readonly kind: "status"; readonly status: LaunchAgentStatus }
	| {
			readonly kind: "uninstall"
			readonly result: {
				readonly removed: boolean
				readonly unloaded: boolean
			}
	  }

export type ServiceCommandOptions = {
	readonly service?: LaunchAgentManager
	readonly runtime?: () => boolean
}

export const runServiceCommand = (
	command: ActionableServiceCommand,
	options: ServiceCommandOptions = {},
): Effect.Effect<ServiceCommandResult, LaunchAgentError> => {
	if (
		command.kind !== "status" &&
		!(options.runtime ?? usesLaunchAgentRuntime)()
	) {
		return Effect.fail(
			new LaunchAgentError("conflict", ISOLATED_RUNTIME_MESSAGE),
		)
	}
	const service = options.service ?? createLaunchAgentManager()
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
