import { Effect } from "effect"
import type { DaemonStatus } from "./Daemon.js"
import {
	buildLaunchAgentSpec,
	createLaunchAgentManager,
	type LaunchAgentError,
	type LaunchAgentErrorReason,
	type LaunchAgentManager,
	type LaunchAgentStatus,
	MACOS_ONLY_MESSAGE,
} from "./LaunchAgent.js"

export type ServiceConfiguration =
	| "missing"
	| "equivalent"
	| "divergent"
	| "malformed"

export type ServiceState = "loaded" | "not-loaded" | "unknown"

export type ServiceStatus = {
	readonly label: string
	readonly definitionPath: string
	readonly logPath: string
	readonly configuration: ServiceConfiguration
	readonly configurationDetails: readonly string[]
	readonly state: ServiceState
	readonly pid: number | null
	readonly lastExitStatus: number | null
	readonly running: boolean
	readonly daemon: DaemonStatus
	readonly registryIdentity: "verified" | "unverified" | "missing"
	readonly missingExecutables: readonly string[]
	readonly version: {
		readonly cli: string
		readonly server: string | null
		readonly drift: boolean | null
	}
}

export type ServiceUninstallResult = {
	readonly removed: boolean
	readonly unloaded: boolean
}

export type ServiceErrorReason =
	| "unsupported-platform"
	| "invalid-definition"
	| "command-failed"
	| "timeout"
	| "io"
	| "conflict"
	| "unknown-state"

export class ServiceError extends Error {
	readonly _tag = "ServiceError"
	constructor(
		readonly reason: ServiceErrorReason,
		message: string,
		readonly cause?: unknown,
	) {
		super(message)
	}
}

export type ServiceManager = {
	readonly available: boolean
	readonly status: Effect.Effect<ServiceStatus, ServiceError>
	readonly install: (
		replace: boolean,
	) => Effect.Effect<ServiceStatus, ServiceError>
	readonly uninstall: Effect.Effect<ServiceUninstallResult, ServiceError>
	readonly start: Effect.Effect<ServiceStatus, ServiceError>
	readonly stop: Effect.Effect<ServiceStatus, ServiceError>
	readonly restart: Effect.Effect<ServiceStatus, ServiceError>
}

const serviceReason = (reason: LaunchAgentErrorReason): ServiceErrorReason =>
	reason === "plist-invalid" ? "invalid-definition" : reason

const toServiceError = (error: LaunchAgentError): ServiceError => {
	const reason = serviceReason(error.reason)
	return new ServiceError(reason, error.message, error.cause)
}

const toServiceStatus = (status: LaunchAgentStatus): ServiceStatus => ({
	label: status.label,
	definitionPath: status.plistPath,
	logPath: status.logPath,
	configuration: status.configuration,
	configurationDetails: status.configurationDetails,
	state: status.manager,
	pid: status.jobPid,
	lastExitStatus: status.lastExitStatus,
	running: status.running,
	daemon: status.health,
	registryIdentity: status.registryIdentity,
	missingExecutables: status.missingExecutables,
	version: status.version,
})

const wrapLaunchAgentManager = (
	manager: LaunchAgentManager,
): ServiceManager => ({
	available: manager.available,
	status: Effect.map(manager.status, toServiceStatus).pipe(
		Effect.mapError(toServiceError),
	),
	install: (replace) =>
		Effect.map(manager.install(replace), toServiceStatus).pipe(
			Effect.mapError(toServiceError),
		),
	uninstall: Effect.mapError(manager.uninstall, toServiceError),
	start: Effect.map(manager.start, toServiceStatus).pipe(
		Effect.mapError(toServiceError),
	),
	stop: Effect.map(manager.stop, toServiceStatus).pipe(
		Effect.mapError(toServiceError),
	),
	restart: Effect.map(manager.restart, toServiceStatus).pipe(
		Effect.mapError(toServiceError),
	),
})

export const createUnsupportedServiceManager = (): ServiceManager => {
	const unsupported: Effect.Effect<never, ServiceError> = Effect.fail(
		new ServiceError("unsupported-platform", MACOS_ONLY_MESSAGE),
	)
	return {
		available: false,
		status: unsupported,
		install: () => unsupported,
		uninstall: unsupported,
		start: unsupported,
		stop: unsupported,
		restart: unsupported,
	}
}

export type ServiceManagerFactoryOptions = {
	readonly environment?: NodeJS.ProcessEnv
	readonly manager?: LaunchAgentManager
}

export const createServiceManager = (
	platform: NodeJS.Platform = process.platform,
	options: ServiceManagerFactoryOptions = {},
): ServiceManager => {
	if (platform !== "darwin") return createUnsupportedServiceManager()
	const manager =
		options.manager ??
		createLaunchAgentManager({
			spec: buildLaunchAgentSpec({
				home: options.environment?.HOME?.trim(),
				environment: options.environment,
			}),
		})
	return wrapLaunchAgentManager(manager)
}
