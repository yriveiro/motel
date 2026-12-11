import * as path from "node:path"
import { Effect } from "effect"
import {
	createDaemonManager,
	type DaemonError,
	type DaemonIdentityOptions,
	type DaemonManager,
	type DaemonStatus,
	resolveDaemonIdentity,
} from "./daemon.js"
import {
	buildLaunchAgentSpec,
	createLaunchAgentManager,
	LaunchAgentError,
	type LaunchAgentManager,
	type LaunchAgentStatus,
} from "./launchAgent.js"

export type MotelLifecycleError = DaemonError | LaunchAgentError

export type MotelLifecycle = {
	readonly start: Effect.Effect<DaemonStatus, MotelLifecycleError>
	readonly status: Effect.Effect<DaemonStatus, MotelLifecycleError>
	readonly stop: Effect.Effect<DaemonStatus, MotelLifecycleError>
	readonly restart: Effect.Effect<DaemonStatus, MotelLifecycleError>
}

export type ServiceLifecycleOptions = DaemonIdentityOptions & {
	readonly service?: Pick<
		LaunchAgentManager,
		"available" | "status" | "start" | "stop" | "restart"
	>
	readonly daemon?: Pick<DaemonManager, "getStatus" | "ensure" | "stop">
}

const normalizeUrl = (url: string) => url.replace(/\/+$/, "")

const originOf = (url: string): string | null => {
	try {
		const parsed = new URL(url)
		return `${parsed.protocol}//${parsed.host}`
	} catch {
		return null
	}
}

export const usesLaunchAgentRuntime = (
	options: DaemonIdentityOptions = {},
): boolean => {
	const identity = resolveDaemonIdentity(options)
	const environment = options.environment ?? process.env
	const home = options.environment?.HOME?.trim()
	const spec = buildLaunchAgentSpec({
		home,
		environment: options.environment,
	})
	const target = spec.identity
	const baseUrl = environment.MOTEL_OTEL_BASE_URL?.trim()
	const queryUrl = environment.MOTEL_OTEL_QUERY_URL?.trim()
	const effectiveBaseUrl = baseUrl || queryUrl || identity.baseUrl
	const effectiveQueryUrl = queryUrl || baseUrl || identity.baseUrl
	const targetQueryUrl = spec.environment.MOTEL_OTEL_QUERY_URL
	return (
		path.resolve(identity.runtimeDir) === path.resolve(target.runtimeDir) &&
		path.resolve(identity.databasePath) === path.resolve(target.databasePath) &&
		normalizeUrl(identity.baseUrl) === normalizeUrl(target.baseUrl) &&
		identity.host === target.host &&
		identity.port === target.port &&
		originOf(effectiveBaseUrl) === originOf(target.baseUrl) &&
		originOf(effectiveQueryUrl) === originOf(targetQueryUrl ?? target.baseUrl)
	)
}

const projectStatus = (status: LaunchAgentStatus): DaemonStatus => ({
	...status.health,
	logPath: status.logPath,
})

const unknownState = () =>
	new LaunchAgentError(
		"unknown-state",
		"Unable to determine Motel LaunchAgent state from launchctl. Refusing to mutate the service until `motel service status` can inspect it reliably.",
	)

const orphanState = () =>
	new LaunchAgentError(
		"conflict",
		"Motel has a loaded LaunchAgent job that does not match the expected service definition. Run `motel service uninstall` or repair it with `motel service install --replace`.",
	)

const installReplace = (status: LaunchAgentStatus) =>
	new LaunchAgentError(
		"plist-invalid",
		status.configuration === "divergent"
			? `Existing service plist diverges in ${status.configurationDetails.join(", ")}. Re-run \`motel service install --replace\` to replace it.`
			: `Existing service plist is malformed: ${status.configurationDetails.join(", ")}. Re-run \`motel service install --replace\` to replace it.`,
	)

const assertMutable = (status: LaunchAgentStatus) =>
	status.manager === "unknown" ? Effect.fail(unknownState()) : Effect.void

const failIfInvalid = (status: LaunchAgentStatus) =>
	status.configuration === "divergent" || status.configuration === "malformed"
		? Effect.fail(installReplace(status))
		: Effect.void

const failIfOrphan = (status: LaunchAgentStatus) =>
	status.configuration === "missing" && status.manager === "loaded"
		? Effect.fail(orphanState())
		: Effect.void

const withMutableService = <A>(
	status: LaunchAgentStatus,
	run: (status: LaunchAgentStatus) => Effect.Effect<A, MotelLifecycleError>,
): Effect.Effect<A, MotelLifecycleError> =>
	Effect.flatMap(assertMutable(status), () =>
		Effect.flatMap(failIfInvalid(status), () =>
			Effect.flatMap(failIfOrphan(status), () => run(status)),
		),
	)

export const createMotelLifecycle = (
	options: ServiceLifecycleOptions = {},
): MotelLifecycle => {
	const identity = resolveDaemonIdentity(options)
	const daemon =
		options.daemon ??
		createDaemonManager({
			runtimeDir: identity.runtimeDir,
			databasePath: identity.databasePath,
			host: identity.host,
			port: identity.port,
		})
	const service =
		options.service ??
		createLaunchAgentManager({
			spec: buildLaunchAgentSpec({
				home: options.environment?.HOME?.trim(),
				environment: options.environment,
			}),
		})
	const serviceEnabled = service.available && usesLaunchAgentRuntime(options)
	const ensureDaemon: Effect.Effect<DaemonStatus, MotelLifecycleError> =
		daemon.ensure
	const stopDaemon: Effect.Effect<DaemonStatus, MotelLifecycleError> =
		daemon.stop
	const readDaemon: Effect.Effect<DaemonStatus, MotelLifecycleError> =
		daemon.getStatus
	if (!serviceEnabled) {
		return {
			start: ensureDaemon,
			status: readDaemon,
			stop: stopDaemon,
			restart: Effect.andThen(stopDaemon, ensureDaemon),
		}
	}
	const start = Effect.flatMap(service.status, (status) =>
		withMutableService(status, (current) =>
			current.configuration === "missing"
				? ensureDaemon
				: Effect.map(service.start, projectStatus),
		),
	)
	const stop = Effect.flatMap(service.status, (status) =>
		withMutableService(status, (current) =>
			current.configuration === "equivalent" && current.manager === "loaded"
				? Effect.map(service.stop, projectStatus)
				: stopDaemon,
		),
	)
	const restart = Effect.flatMap(service.status, (status) =>
		withMutableService(status, (current) =>
			current.configuration === "equivalent"
				? Effect.map(
						current.manager === "loaded" ? service.restart : service.start,
						projectStatus,
					)
				: Effect.andThen(stopDaemon, ensureDaemon),
		),
	)
	return {
		start,
		status: Effect.map(service.status, projectStatus),
		stop,
		restart,
	}
}
