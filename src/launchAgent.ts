import { createHash } from "node:crypto"
import { promises as fsp } from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { Effect } from "effect"
import {
	createDaemonManager,
	type DaemonIdentity,
	type DaemonStatus,
	probeIngest,
	resolveDaemonIdentity,
} from "./daemon.js"
import { escapeMarkup } from "./markup.js"
import { MOTEL_SERVICE_ID, MOTEL_VERSION, motelStateDir } from "./registry.js"

export const LAUNCH_AGENT_LABEL = "dev.motel.local-server"

export const RETENTION_ENV_KEYS = [
	"MOTEL_OTEL_RETENTION_HOURS",
	"MOTEL_OTEL_MAX_DB_SIZE_MB",
	"MOTEL_OTEL_RETENTION_TRACE_BATCH",
	"MOTEL_OTEL_RETENTION_LOG_BATCH",
	"MOTEL_OTEL_RETENTION_INTERVAL_SECONDS",
] as const

const RETENTION_KEY_SET = new Set<string>(RETENTION_ENV_KEYS)

const compareKeys = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

export type LaunchAgentSpec = {
	readonly label: string
	readonly domain: string
	readonly target: string
	readonly plistPath: string
	readonly workingDirectory: string
	readonly logPath: string
	readonly identity: DaemonIdentity
	readonly environment: Readonly<Record<string, string>>
	readonly programArguments: readonly string[]
	readonly runAtLoad: true
	readonly keepAlive: true
	readonly processType: "Background"
}

export type LaunchAgentSpecOptions = {
	readonly home?: string
	readonly stateDirectory?: string
	readonly environment?: NodeJS.ProcessEnv
	readonly programArguments?: readonly string[]
}

export type LaunchAgentInspection =
	| { readonly kind: "missing" }
	| { readonly kind: "malformed"; readonly message: string }
	| {
			readonly kind: "valid"
			readonly value: Readonly<Record<string, unknown>>
	  }

export type LaunchAgentComparison =
	| { readonly kind: "equivalent" }
	| { readonly kind: "divergent"; readonly fields: readonly string[] }
	| { readonly kind: "malformed"; readonly message: string }

const positiveInteger = (value: string | undefined): string | null => {
	const trimmed = value?.trim()
	return trimmed && /^[1-9]\d*$/.test(trimmed) ? trimmed : null
}

const retentionEnvironment = (
	environment: NodeJS.ProcessEnv,
): Record<string, string> => {
	const retention: Record<string, string> = {}
	for (const key of RETENTION_ENV_KEYS) {
		const value = positiveInteger(environment[key])
		if (value !== null) retention[key] = value
	}
	return retention
}

const serviceInstanceId = (
	label: string,
	environment: Readonly<Record<string, string>>,
): string =>
	createHash("sha256")
		.update(label)
		.update("\0")
		.update(
			JSON.stringify(
				Object.entries(environment)
					.filter(
						([key]) => key.startsWith("MOTEL_") && !RETENTION_KEY_SET.has(key),
					)
					.sort(([a], [b]) => compareKeys(a, b)),
			),
		)
		.digest("hex")
		.slice(0, 32)

export const buildLaunchAgentSpec = (
	options: LaunchAgentSpecOptions = {},
): LaunchAgentSpec => {
	const home = options.home ?? os.homedir()
	const environment = options.environment ?? process.env
	const workingDirectory = path.resolve(
		options.stateDirectory ??
			motelStateDir({
				...environment,
				HOME: home,
				MOTEL_RUNTIME_DIR: undefined,
			}),
	)
	const identityEnvironment: NodeJS.ProcessEnv = {
		...environment,
		MOTEL_RUNTIME_DIR: workingDirectory,
		MOTEL_OTEL_DB_PATH: path.join(workingDirectory, "telemetry.sqlite"),
		MOTEL_OTEL_HOST: "127.0.0.1",
		MOTEL_OTEL_PORT: "27686",
		MOTEL_OTEL_BASE_URL: "http://127.0.0.1:27686",
		MOTEL_OTEL_QUERY_URL: "http://127.0.0.1:27686",
	}
	const identity = resolveDaemonIdentity({ environment: identityEnvironment })
	const programArguments = options.programArguments ?? [
		path.join(home, ".bun", "bin", "bun"),
		path.join(home, ".bun", "bin", "motel"),
		"server",
	]
	const executableDirectory = programArguments[0]
		? path.dirname(programArguments[0])
		: ""
	const pathPrefix =
		executableDirectory && executableDirectory !== "."
			? `${executableDirectory}:`
			: ""
	const baseEnvironment = {
		HOME: home,
		PATH: `${pathPrefix}/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
		MOTEL_RUNTIME_DIR: identity.runtimeDir,
		MOTEL_OTEL_BASE_URL: identity.baseUrl,
		MOTEL_OTEL_QUERY_URL: identity.baseUrl,
		MOTEL_OTEL_HOST: identity.host,
		MOTEL_OTEL_PORT: String(identity.port),
		MOTEL_OTEL_DB_PATH: identity.databasePath,
		...retentionEnvironment(environment),
	}
	const environmentWithInstance = {
		...baseEnvironment,
		MOTEL_DAEMON_INSTANCE_ID: serviceInstanceId(
			LAUNCH_AGENT_LABEL,
			baseEnvironment,
		),
	}
	const label = LAUNCH_AGENT_LABEL
	const domain = `gui/${process.getuid?.() ?? 0}`
	return {
		label,
		domain,
		target: `${domain}/${label}`,
		plistPath: path.join(home, "Library", "LaunchAgents", `${label}.plist`),
		workingDirectory: identity.runtimeDir,
		logPath: path.join(identity.runtimeDir, "launchd.log"),
		identity,
		environment: environmentWithInstance,
		programArguments,
		runAtLoad: true,
		keepAlive: true,
		processType: "Background",
	}
}

const xmlString = (value: string) => `<string>${escapeMarkup(value)}</string>`

const xmlArray = (values: readonly string[]) =>
	`<array>\n${values.map((value) => `\t\t${xmlString(value)}`).join("\n")}\n\t</array>`

const xmlEnvironment = (environment: Readonly<Record<string, string>>) =>
	`<dict>\n${Object.entries(environment)
		.sort(([a], [b]) => compareKeys(a, b))
		.map(
			([key, value]) =>
				`\t\t<key>${escapeMarkup(key)}</key>\n\t\t${xmlString(value)}`,
		)
		.join("\n")}\n\t</dict>`

export const renderLaunchAgentPlist = (spec: LaunchAgentSpec) =>
	`<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	${xmlString(spec.label)}
	<key>ProgramArguments</key>
	${xmlArray(spec.programArguments)}
	<key>WorkingDirectory</key>
	${xmlString(spec.workingDirectory)}
	<key>EnvironmentVariables</key>
	${xmlEnvironment(spec.environment)}
	<key>RunAtLoad</key>
	<true/>
	<key>KeepAlive</key>
	<true/>
	<key>ProcessType</key>
	${xmlString(spec.processType)}
	<key>StandardOutPath</key>
	${xmlString(spec.logPath)}
	<key>StandardErrorPath</key>
	${xmlString(spec.logPath)}
</dict>
</plist>
`

const asRecord = (value: unknown): Readonly<Record<string, unknown>> | null =>
	typeof value === "object" && value !== null && !Array.isArray(value)
		? (value as Readonly<Record<string, unknown>>)
		: null

export const inspectLaunchAgentJson = (
	source: string,
): LaunchAgentInspection => {
	try {
		const parsed: unknown = JSON.parse(source)
		const value = asRecord(parsed)
		return value === null
			? { kind: "malformed", message: "plist must be a dictionary." }
			: { kind: "valid", value }
	} catch (error) {
		return {
			kind: "malformed",
			message: error instanceof Error ? error.message : String(error),
		}
	}
}

const sameStringArray = (
	actual: unknown,
	expected: readonly string[],
): boolean =>
	Array.isArray(actual) &&
	actual.length === expected.length &&
	actual.every((value, index) => value === expected[index])

const sameStringRecord = (
	actual: unknown,
	expected: Readonly<Record<string, string>>,
): boolean => {
	const record = asRecord(actual)
	if (record === null) return false
	for (const [key, value] of Object.entries(expected)) {
		if (record[key] !== value) return false
	}
	for (const [key, value] of Object.entries(record)) {
		if (key in expected) continue
		if (!RETENTION_KEY_SET.has(key)) return false
		if (positiveInteger(String(value)) === null) return false
	}
	return true
}

const EXPECTED_PLIST_KEYS = new Set([
	"Label",
	"ProgramArguments",
	"WorkingDirectory",
	"EnvironmentVariables",
	"RunAtLoad",
	"KeepAlive",
	"ProcessType",
	"StandardOutPath",
	"StandardErrorPath",
])

export const compareLaunchAgent = (
	inspection: LaunchAgentInspection,
	spec: LaunchAgentSpec,
): LaunchAgentComparison => {
	if (inspection.kind === "missing") {
		return { kind: "divergent", fields: ["plist"] }
	}
	if (inspection.kind === "malformed") return inspection
	const value = inspection.value
	const fields: string[] = []
	if (value.Label !== spec.label) fields.push("Label")
	if (!sameStringArray(value.ProgramArguments, spec.programArguments)) {
		fields.push("ProgramArguments")
	}
	if (value.WorkingDirectory !== spec.workingDirectory) {
		fields.push("WorkingDirectory")
	}
	if (!sameStringRecord(value.EnvironmentVariables, spec.environment)) {
		fields.push("EnvironmentVariables")
	}
	if (value.RunAtLoad !== true) fields.push("RunAtLoad")
	if (value.KeepAlive !== true) fields.push("KeepAlive")
	if (value.ProcessType !== spec.processType) fields.push("ProcessType")
	if (value.StandardOutPath !== spec.logPath) fields.push("StandardOutPath")
	if (value.StandardErrorPath !== spec.logPath) {
		fields.push("StandardErrorPath")
	}
	for (const key of Object.keys(value)) {
		if (!EXPECTED_PLIST_KEYS.has(key)) fields.push(`unexpected:${key}`)
	}
	return fields.length === 0
		? { kind: "equivalent" }
		: { kind: "divergent", fields }
}

export const preserveInstalledRetention = (
	spec: LaunchAgentSpec,
	inspection: LaunchAgentInspection,
): LaunchAgentSpec => {
	if (inspection.kind !== "valid") return spec
	const installed = asRecord(inspection.value.EnvironmentVariables)
	if (installed === null) return spec
	const retention: Record<string, string> = {}
	for (const key of RETENTION_ENV_KEYS) {
		const raw = installed[key]
		const value = typeof raw === "string" ? positiveInteger(raw) : null
		if (value !== null) retention[key] = value
	}
	return Object.keys(retention).length === 0
		? spec
		: { ...spec, environment: { ...spec.environment, ...retention } }
}

export type LaunchAgentErrorReason =
	| "unsupported-platform"
	| "plist-invalid"
	| "command-failed"
	| "timeout"
	| "io"
	| "conflict"
	| "unknown-state"

export class LaunchAgentError extends Error {
	readonly _tag = "LaunchAgentError"
	constructor(
		readonly reason: LaunchAgentErrorReason,
		message: string,
		readonly cause?: unknown,
	) {
		super(message)
	}
}

export type CommandResult = {
	readonly exitCode: number
	readonly stdout: string
	readonly stderr: string
}

export type LaunchAgentOperations = {
	readonly platform: NodeJS.Platform
	readonly exists: (file: string) => Promise<boolean>
	readonly mkdir: (directory: string) => Promise<void>
	readonly writeFile: (file: string, contents: string) => Promise<void>
	readonly rename: (from: string, to: string) => Promise<void>
	readonly unlink: (file: string) => Promise<void>
	readonly run: (
		command: string,
		args: readonly string[],
	) => Promise<CommandResult>
	readonly getDaemonStatus: () => Promise<DaemonStatus>
	readonly stopDaemon: () => Promise<DaemonStatus>
	readonly probeIngest: () => Promise<boolean>
	readonly version: string
}

export type LaunchAgentConfiguration =
	| "missing"
	| "equivalent"
	| "divergent"
	| "malformed"

export type LaunchAgentJob = "loaded" | "not-loaded" | "unknown"

export type LaunchAgentStatus = {
	readonly label: string
	readonly plistPath: string
	readonly logPath: string
	readonly configuration: LaunchAgentConfiguration
	readonly configurationDetails: readonly string[]
	readonly manager: LaunchAgentJob
	readonly jobPid: number | null
	readonly lastExitStatus: number | null
	readonly running: boolean
	readonly health: DaemonStatus
	readonly registryIdentity: "verified" | "unverified" | "missing"
	readonly missingExecutables: readonly string[]
	readonly version: {
		readonly cli: string
		readonly server: string | null
		readonly drift: boolean | null
	}
}

export const MACOS_ONLY_MESSAGE =
	"Motel service management is available only on macOS LaunchAgent hosts."

export type LaunchAgentManager = {
	readonly available: boolean
	readonly status: Effect.Effect<LaunchAgentStatus, LaunchAgentError>
	readonly install: (
		replace: boolean,
	) => Effect.Effect<LaunchAgentStatus, LaunchAgentError>
	readonly uninstall: Effect.Effect<
		{ readonly removed: boolean; readonly unloaded: boolean },
		LaunchAgentError
	>
	readonly start: Effect.Effect<LaunchAgentStatus, LaunchAgentError>
	readonly stop: Effect.Effect<LaunchAgentStatus, LaunchAgentError>
	readonly restart: Effect.Effect<LaunchAgentStatus, LaunchAgentError>
}

export type LaunchAgentManagerOptions = {
	readonly spec?: LaunchAgentSpec
	readonly operations?: Partial<LaunchAgentOperations>
	readonly readinessTimeoutMs?: number
	readonly readinessPollMs?: number
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const errorMessage = (error: unknown) =>
	error instanceof Error ? error.message : String(error)

const required = async (
	operations: LaunchAgentOperations,
	command: string,
	args: readonly string[],
) => {
	const result = await operations.run(command, args)
	if (result.exitCode !== 0) {
		throw new LaunchAgentError(
			"command-failed",
			`${command} ${args.join(" ")} failed: ${
				result.stderr.trim() ||
				result.stdout.trim() ||
				`exit ${result.exitCode}`
			}`,
		)
	}
	return result
}

const bootoutService = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
) => {
	const result = await operations.run("launchctl", ["bootout", spec.target])
	if (result.exitCode === 0) return
	const text = `${result.stdout}\n${result.stderr}`
	if (
		result.exitCode === 113 ||
		/could not find service|service not found|not find service|no such process|esrch/i.test(
			text,
		)
	) {
		return
	}
	throw new LaunchAgentError(
		"command-failed",
		`launchctl bootout ${spec.target} failed: ${
			result.stderr.trim() || result.stdout.trim() || `exit ${result.exitCode}`
		}`,
	)
}

const readInspection = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
): Promise<LaunchAgentInspection> => {
	if (!(await operations.exists(spec.plistPath))) return { kind: "missing" }
	const result = await operations.run("plutil", [
		"-convert",
		"json",
		"-o",
		"-",
		spec.plistPath,
	])
	if (result.exitCode !== 0) {
		return {
			kind: "malformed",
			message:
				result.stderr.trim() ||
				result.stdout.trim() ||
				`plutil exited ${result.exitCode}`,
		}
	}
	return inspectLaunchAgentJson(result.stdout)
}

const readManager = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
): Promise<{
	readonly state: LaunchAgentJob
	readonly pid: number | null
	readonly lastExitStatus: number | null
}> => {
	const result = await operations.run("launchctl", ["print", spec.target])
	const text = `${result.stdout}\n${result.stderr}`
	if (result.exitCode === 0) {
		const pid = Number.parseInt(
			result.stdout.match(/^\s*pid\s*=\s*(\d+)\s*$/m)?.[1] ?? "",
			10,
		)
		const lastExitStatus = Number.parseInt(
			result.stdout.match(/^\s*last exit code\s*=\s*(-?\d+)\s*$/m)?.[1] ?? "",
			10,
		)
		return {
			state: "loaded",
			pid: Number.isFinite(pid) ? pid : null,
			lastExitStatus: Number.isFinite(lastExitStatus) ? lastExitStatus : null,
		}
	}
	if (
		result.exitCode === 113 ||
		/could not find service|service not found|not find service|no such process|esrch/i.test(
			text,
		)
	) {
		return { state: "not-loaded", pid: null, lastExitStatus: null }
	}
	return { state: "unknown", pid: null, lastExitStatus: null }
}

const assertKnownManager = (manager: { readonly state: LaunchAgentJob }) => {
	if (manager.state === "unknown") {
		throw new LaunchAgentError(
			"unknown-state",
			"Refusing to control the Motel LaunchAgent while launchctl state is unknown.",
		)
	}
}

const waitForReady = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
) => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const health = await operations.getDaemonStatus()
		if (
			health.running &&
			health.managed &&
			health.url === spec.identity.baseUrl &&
			health.databasePath === spec.identity.databasePath &&
			(await operations.probeIngest())
		) {
			return
		}
		if (health.service === MOTEL_SERVICE_ID && health.reason) {
			throw new LaunchAgentError("conflict", health.reason)
		}
		if (
			health.running &&
			!health.managed &&
			health.service === MOTEL_SERVICE_ID
		) {
			throw new LaunchAgentError(
				"conflict",
				`Port ${spec.identity.baseUrl} is in use by an unmanaged Motel process.`,
			)
		}
		await sleep(pollMs)
	}
	throw new LaunchAgentError(
		"timeout",
		`Motel LaunchAgent is loaded but the daemon did not become ready within ${timeoutMs}ms. See ${spec.logPath} and ${spec.plistPath}.`,
	)
}

const waitForStopped = async (
	operations: LaunchAgentOperations,
	timeoutMs: number,
	pollMs: number,
) => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		if (!(await operations.getDaemonStatus()).running) return
		await sleep(pollMs)
	}
	throw new LaunchAgentError(
		"timeout",
		`Motel daemon did not stop within ${timeoutMs}ms.`,
	)
}

const waitAndRecover = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
) => {
	try {
		await waitForReady(operations, spec, timeoutMs, pollMs)
	} catch (error) {
		await bootoutService(operations, spec).catch(() => undefined)
		throw error
	}
}

const kickstartAndWait = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
) => {
	await required(operations, "launchctl", ["kickstart", "-k", spec.target])
	await waitAndRecover(operations, spec, timeoutMs, pollMs)
}

const activateAndWait = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
) => {
	await required(operations, "launchctl", [
		"bootstrap",
		spec.domain,
		spec.plistPath,
	])
	await required(operations, "launchctl", ["enable", spec.target])
	await kickstartAndWait(operations, spec, timeoutMs, pollMs)
}

const prepareServiceControl = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	manager: { readonly state: LaunchAgentJob; readonly pid: number | null },
	timeoutMs: number,
	pollMs: number,
) => {
	const health = await operations.getDaemonStatus()
	if (!health.running) {
		if (health.reason) {
			throw new LaunchAgentError("conflict", health.reason)
		}
		if (health.registryPid !== null) {
			throw new LaunchAgentError(
				"conflict",
				`Registry entry exists for pid ${health.registryPid} but the daemon is not healthy.`,
			)
		}
		return
	}
	if (manager.state === "loaded" && manager.pid === health.pid) return
	if (manager.state === "loaded" && manager.pid !== health.pid) {
		throw new LaunchAgentError(
			"conflict",
			`Refusing service control while the Motel LaunchAgent is loaded for a different process (${manager.pid ?? "unknown"}).`,
		)
	}
	if (
		health.service === MOTEL_SERVICE_ID &&
		health.managed &&
		health.url === spec.identity.baseUrl &&
		health.databasePath === spec.identity.databasePath
	) {
		await operations.stopDaemon()
		await waitForStopped(operations, timeoutMs, pollMs)
		return
	}
	throw new LaunchAgentError(
		"conflict",
		`Port ${spec.identity.baseUrl} is in use by ${health.service ?? "another process"} with ${health.databasePath}.`,
	)
}

const writePlistAtomically = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
) => {
	const directory = path.dirname(spec.plistPath)
	const temporary = path.join(
		directory,
		`.${spec.label}.${crypto.randomUUID()}.plist`,
	)
	await operations.mkdir(directory)
	try {
		await operations.writeFile(temporary, renderLaunchAgentPlist(spec))
		const lint = await operations.run("plutil", ["-lint", "-s", temporary])
		if (lint.exitCode !== 0) {
			throw new LaunchAgentError(
				"plist-invalid",
				lint.stderr.trim() ||
					lint.stdout.trim() ||
					"plutil rejected the rendered plist",
			)
		}
		await operations.rename(temporary, spec.plistPath)
	} catch (error) {
		await operations.unlink(temporary).catch(() => undefined)
		throw error
	}
}

const configurationOf = (
	inspection: LaunchAgentInspection,
	comparison: LaunchAgentComparison,
): LaunchAgentConfiguration =>
	inspection.kind === "missing"
		? "missing"
		: comparison.kind === "malformed"
			? "malformed"
			: comparison.kind === "equivalent"
				? "equivalent"
				: "divergent"

const configurationDetailsOf = (
	comparison: LaunchAgentComparison,
): readonly string[] =>
	comparison.kind === "divergent"
		? comparison.fields
		: comparison.kind === "malformed"
			? [comparison.message]
			: []

const missingExecutablesFor = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
): Promise<readonly string[]> => {
	const missing: string[] = []
	for (const executable of spec.programArguments.slice(0, 2)) {
		if (path.isAbsolute(executable) && !(await operations.exists(executable))) {
			missing.push(executable)
		}
	}
	return missing
}

const assertExecutables = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	action: "install" | "start" | "restart",
) => {
	const missing = await missingExecutablesFor(operations, spec)
	if (missing.length > 0) {
		throw new LaunchAgentError(
			"io",
			`Cannot ${action} Motel service: required executable is missing at ${missing.join(", ")}. Install Bun at ~/.bun/bin/bun and run \`bun link\` from the Motel checkout so ~/.bun/bin/motel exists.`,
		)
	}
}

const buildStatus = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
): Promise<LaunchAgentStatus> => {
	const inspection = await readInspection(operations, spec)
	const comparison = compareLaunchAgent(inspection, spec)
	const manager = await readManager(operations, spec)
	const health = await operations.getDaemonStatus()
	const missingExecutables = await missingExecutablesFor(operations, spec)
	return {
		label: spec.label,
		plistPath: spec.plistPath,
		logPath: spec.logPath,
		configuration: configurationOf(inspection, comparison),
		configurationDetails: configurationDetailsOf(comparison),
		manager: manager.state,
		jobPid: manager.pid,
		lastExitStatus: manager.lastExitStatus,
		running: health.running,
		health,
		registryIdentity:
			health.registryPid === null
				? "missing"
				: health.managed
					? "verified"
					: "unverified",
		missingExecutables,
		version: {
			cli: operations.version,
			server: health.version,
			drift:
				health.version === null ? null : health.version !== operations.version,
		},
	}
}

const installEquivalent = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	manager: { readonly state: LaunchAgentJob; readonly pid: number | null },
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	await prepareServiceControl(operations, spec, manager, timeoutMs, pollMs)
	if (manager.state === "loaded") {
		const health = await operations.getDaemonStatus()
		if (health.running) {
			await waitAndRecover(operations, spec, timeoutMs, pollMs)
		} else {
			await kickstartAndWait(operations, spec, timeoutMs, pollMs)
		}
		return buildStatus(operations, spec)
	}
	await activateAndWait(operations, spec, timeoutMs, pollMs)
	return buildStatus(operations, spec)
}

const installReplacement = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	inspection: LaunchAgentInspection,
	manager: { readonly state: LaunchAgentJob; readonly pid: number | null },
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	await prepareServiceControl(operations, spec, manager, timeoutMs, pollMs)
	const replacement =
		inspection.kind === "valid"
			? preserveInstalledRetention(spec, inspection)
			: spec
	if (inspection.kind !== "missing" || manager.state === "loaded") {
		await bootoutService(operations, spec)
		await waitForStopped(operations, timeoutMs, pollMs)
	}
	await writePlistAtomically(operations, replacement)
	await activateAndWait(operations, replacement, timeoutMs, pollMs)
	return buildStatus(operations, replacement)
}

const install = async (
	replace: boolean,
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	await assertExecutables(operations, spec, "install")
	const inspection = await readInspection(operations, spec)
	const comparison = compareLaunchAgent(inspection, spec)
	const manager = await readManager(operations, spec)
	assertKnownManager(manager)

	if (comparison.kind === "equivalent") {
		return installEquivalent(operations, spec, manager, timeoutMs, pollMs)
	}
	if (
		comparison.kind === "divergent" &&
		inspection.kind !== "missing" &&
		!replace
	) {
		throw new LaunchAgentError(
			"plist-invalid",
			`Existing service plist diverges in ${comparison.fields.join(", ")}. Re-run \`motel service install --replace\` to replace it.`,
		)
	}
	if (comparison.kind === "malformed" && !replace) {
		throw new LaunchAgentError(
			"plist-invalid",
			`Existing service plist is malformed: ${comparison.message}. Re-run \`motel service install --replace\` to replace it.`,
		)
	}
	if (manager.state === "loaded" && inspection.kind === "missing" && !replace) {
		throw new LaunchAgentError(
			"plist-invalid",
			"A loaded Motel LaunchAgent has no service definition. Re-run `motel service install --replace` or `motel service uninstall`.",
		)
	}
	return installReplacement(
		operations,
		spec,
		inspection,
		manager,
		timeoutMs,
		pollMs,
	)
}

const prepareInstalledService = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
	action: "start" | "restart",
) => {
	await assertExecutables(operations, spec, action)
	const inspection = await readInspection(operations, spec)
	if (compareLaunchAgent(inspection, spec).kind !== "equivalent") {
		throw new LaunchAgentError(
			"plist-invalid",
			`Cannot ${action} an absent, malformed, or divergent Motel service.`,
		)
	}
	const manager = await readManager(operations, spec)
	assertKnownManager(manager)
	await prepareServiceControl(operations, spec, manager, timeoutMs, pollMs)
	if (manager.state === "not-loaded") {
		await required(operations, "launchctl", [
			"bootstrap",
			spec.domain,
			spec.plistPath,
		])
		await required(operations, "launchctl", ["enable", spec.target])
	}
	return manager
}

const start = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	const manager = await prepareInstalledService(
		operations,
		spec,
		timeoutMs,
		pollMs,
		"start",
	)
	const health = await operations.getDaemonStatus()
	if (manager.state === "not-loaded" || !health.running) {
		await kickstartAndWait(operations, spec, timeoutMs, pollMs)
	} else {
		await waitAndRecover(operations, spec, timeoutMs, pollMs)
	}
	return buildStatus(operations, spec)
}

const stop = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	const inspection = await readInspection(operations, spec)
	if (compareLaunchAgent(inspection, spec).kind !== "equivalent") {
		throw new LaunchAgentError(
			"plist-invalid",
			"Cannot stop an absent, malformed, or divergent Motel service.",
		)
	}
	const manager = await readManager(operations, spec)
	assertKnownManager(manager)
	if (manager.state === "loaded") {
		await bootoutService(operations, spec)
		await waitForStopped(operations, timeoutMs, pollMs)
	}
	return buildStatus(operations, spec)
}

const restart = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
	timeoutMs: number,
	pollMs: number,
): Promise<LaunchAgentStatus> => {
	await prepareInstalledService(operations, spec, timeoutMs, pollMs, "restart")
	await kickstartAndWait(operations, spec, timeoutMs, pollMs)
	return buildStatus(operations, spec)
}

const uninstall = async (
	operations: LaunchAgentOperations,
	spec: LaunchAgentSpec,
): Promise<{ readonly removed: boolean; readonly unloaded: boolean }> => {
	const manager = await readManager(operations, spec)
	assertKnownManager(manager)
	const installed = await operations.exists(spec.plistPath)
	if (!installed && manager.state !== "loaded") {
		return { removed: false, unloaded: false }
	}
	if (manager.state === "loaded") {
		await bootoutService(operations, spec)
	}
	if (installed) {
		await operations.unlink(spec.plistPath)
	}
	return { removed: installed, unloaded: manager.state === "loaded" }
}

export const defaultLaunchAgentOperations = (
	spec: LaunchAgentSpec,
): LaunchAgentOperations => {
	const daemon = createDaemonManager({
		runtimeDir: spec.identity.runtimeDir,
		databasePath: spec.identity.databasePath,
		host: spec.identity.host,
		port: spec.identity.port,
		statusTimeoutMs: 3_000,
	})
	return {
		platform: process.platform,
		exists: async (file) =>
			fsp.access(file).then(
				() => true,
				() => false,
			),
		mkdir: (directory) =>
			fsp.mkdir(directory, { recursive: true }).then(() => undefined),
		writeFile: (file, contents) => fsp.writeFile(file, contents, "utf8"),
		rename: fsp.rename,
		unlink: (file) => fsp.rm(file, { force: true }),
		run: async (command, args) => {
			try {
				const process = Bun.spawn({
					cmd: [command, ...args],
					stdout: "pipe",
					stderr: "pipe",
				})
				const [exitCode, stdout, stderr] = await Promise.all([
					process.exited,
					new Response(process.stdout).text(),
					new Response(process.stderr).text(),
				])
				return { exitCode, stdout, stderr }
			} catch (error) {
				return { exitCode: 127, stdout: "", stderr: errorMessage(error) }
			}
		},
		getDaemonStatus: () => Effect.runPromise(daemon.getStatus),
		stopDaemon: () => Effect.runPromise(daemon.stop),
		probeIngest: () => probeIngest(spec.identity.baseUrl),
		version: MOTEL_VERSION,
	}
}

export const createLaunchAgentManager = (
	options: LaunchAgentManagerOptions = {},
): LaunchAgentManager => {
	const spec = options.spec ?? buildLaunchAgentSpec()
	const operations = {
		...defaultLaunchAgentOperations(spec),
		...options.operations,
	}
	const timeoutMs = options.readinessTimeoutMs ?? 30_000
	const pollMs = options.readinessPollMs ?? 100
	const available = operations.platform === "darwin"
	const macOnly = <A>(effect: Effect.Effect<A, LaunchAgentError>) =>
		available
			? effect
			: Effect.fail(
					new LaunchAgentError("unsupported-platform", MACOS_ONLY_MESSAGE),
				)
	const run = <A>(effect: () => Promise<A>) =>
		Effect.tryPromise({
			try: effect,
			catch: (error) =>
				error instanceof LaunchAgentError
					? error
					: new LaunchAgentError("command-failed", errorMessage(error), error),
		})
	return {
		available,
		status: macOnly(run(() => buildStatus(operations, spec))),
		install: (replace) =>
			macOnly(run(() => install(replace, operations, spec, timeoutMs, pollMs))),
		uninstall: macOnly(run(() => uninstall(operations, spec))),
		start: macOnly(run(() => start(operations, spec, timeoutMs, pollMs))),
		stop: macOnly(run(() => stop(operations, spec, timeoutMs, pollMs))),
		restart: macOnly(run(() => restart(operations, spec, timeoutMs, pollMs))),
	}
}
