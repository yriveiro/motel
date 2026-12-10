import { createHash } from "node:crypto"
import * as os from "node:os"
import * as path from "node:path"
import { type DaemonIdentity, resolveDaemonIdentity } from "./daemon.js"
import { escapeMarkup } from "./markup.js"
import { motelStateDir } from "./registry.js"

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
