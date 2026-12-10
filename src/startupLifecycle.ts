import { Effect } from "effect"
import {
	createDaemonManager,
	type DaemonManager,
	type DaemonStatus,
} from "./daemon.js"
import {
	createLaunchAgentManager,
	type LaunchAgentManager,
	type LaunchAgentStatus,
} from "./launchAgent.js"
import type { MOTEL_SERVICE_ID } from "./registry.js"
import {
	createMotelLifecycle,
	type MotelLifecycle,
	usesLaunchAgentRuntime,
} from "./serviceLifecycle.js"

export type ConflictingDaemonStatus = DaemonStatus & {
	readonly service: typeof MOTEL_SERVICE_ID
	readonly pid: number
	readonly workdir: string
	readonly reason: string
}

export const readDaemonStatus = (
	lifecycle: MotelLifecycle = createMotelLifecycle(),
): Promise<DaemonStatus> => Effect.runPromise(lifecycle.status)

export const startDaemon = (
	lifecycle: MotelLifecycle = createMotelLifecycle(),
): Promise<DaemonStatus> => Effect.runPromise(lifecycle.start)

const errorMessage = (error: unknown) =>
	error instanceof Error ? error.message : String(error)

const parsePort = (url: string) => {
	try {
		const port = Number(new URL(url).port)
		return Number.isFinite(port) && port > 0 ? port : undefined
	} catch {
		return undefined
	}
}

type StopConflictingOptions = {
	readonly service?: Pick<LaunchAgentManager, "available" | "status" | "stop">
	readonly createManager?: typeof createDaemonManager
	readonly runtime?: () => boolean
}

const inspectService = async (
	service: Pick<LaunchAgentManager, "status">,
): Promise<LaunchAgentStatus> => {
	try {
		return await Effect.runPromise(service.status)
	} catch (error) {
		throw new Error(
			`Refusing detached recovery until Motel LaunchAgent ownership can be inspected: ${errorMessage(error)}`,
		)
	}
}

const serviceOwnership = (
	serviceStatus: LaunchAgentStatus,
	status: ConflictingDaemonStatus,
	runtime: () => boolean,
): "service" | "detached" => {
	if (serviceStatus.manager === "unknown") {
		throw new Error(
			"Refusing detached recovery until Motel LaunchAgent ownership can be inspected reliably.",
		)
	}
	if (
		serviceStatus.configuration === "missing" &&
		serviceStatus.manager === "loaded"
	) {
		throw new Error(
			"Motel has a loaded LaunchAgent job that does not match the expected service definition. Run `motel service uninstall` or repair it with `motel service install --replace`.",
		)
	}
	if (serviceStatus.jobPid === null) {
		if (serviceStatus.configuration !== "missing") {
			throw new Error(
				"Refusing detached recovery while a Motel LaunchAgent definition is present.",
			)
		}
		return "detached"
	}
	if (serviceStatus.jobPid !== status.pid) {
		throw new Error(
			"Refusing detached recovery while the Motel LaunchAgent is loaded for a different process.",
		)
	}
	if (!runtime()) {
		throw new Error(
			"The conflicting daemon is the machine-global Motel LaunchAgent and this process is using an isolated runtime. Run `motel stop` from a normal shell, or run this instance on a different MOTEL_OTEL_PORT.",
		)
	}
	return "service"
}

export const stopConflictingDaemon = async (
	status: ConflictingDaemonStatus,
	options: StopConflictingOptions = {},
): Promise<void> => {
	const service = options.service ?? createLaunchAgentManager()
	if (service.available) {
		const serviceStatus = await inspectService(service)
		if (
			serviceOwnership(
				serviceStatus,
				status,
				options.runtime ?? usesLaunchAgentRuntime,
			) === "service"
		) {
			await Effect.runPromise(service.stop)
			return
		}
	}
	const port = parsePort(status.url)
	const manager: DaemonManager = (options.createManager ?? createDaemonManager)(
		{
			workdir: status.workdir,
			databasePath: status.databasePath,
			port,
		},
	)
	await Effect.runPromise(manager.stop)
}
