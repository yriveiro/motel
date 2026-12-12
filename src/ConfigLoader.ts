import * as path from "node:path"
import { Config, ConfigProvider, Effect } from "effect"
import { motelStateDir } from "./StatePaths.js"

const DEFAULT_BASE_URL = "http://127.0.0.1:27686"
const DEFAULT_SERVICE_NAME = "motel-otel-tui"

const parseBoolean = (value: string, defaultValue: boolean) => {
	const normalized = value.trim().toLowerCase()
	if (!normalized) return defaultValue
	return !["0", "false", "no", "off"].includes(normalized)
}

const parseIntOr = <A>(value: string, fallback: A): number | A => {
	const parsed = Number.parseInt(value, 10)
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

export const parsePositiveInt = (
	value: string | undefined,
	defaultValue: number,
) => parseIntOr(value ?? "", defaultValue)

const envValue = <A>(
	name: string,
	transform: (value: string) => A,
	fallback: A,
): Config.Config<A> =>
	Config.String(name).pipe(
		Config.map(transform),
		Config.orElse(() => Config.succeed(fallback)),
	)

const boolean = (name: string, defaultValue: boolean) =>
	envValue(name, (value) => parseBoolean(value, defaultValue), defaultValue)

const positiveInt = (name: string, defaultValue: number) =>
	envValue(name, (value) => parsePositiveInt(value, defaultValue), defaultValue)

const parseOptionalPositiveInt = (value: string) => parseIntOr(value, undefined)

const optionalPositiveInt = (name: string) =>
	envValue(name, parseOptionalPositiveInt, undefined)

const optionalTrimmedString = (name: string) =>
	envValue(name, (value) => value.trim() || undefined, undefined)

const otelConfig = Config.all({
	enabled: boolean("MOTEL_OTEL_ENABLED", false),
	serviceName: optionalTrimmedString("MOTEL_OTEL_SERVICE_NAME"),
	baseUrl: optionalTrimmedString("MOTEL_OTEL_BASE_URL"),
	queryUrl: optionalTrimmedString("MOTEL_OTEL_QUERY_URL"),
	collectorUrl: optionalTrimmedString("MOTEL_OTEL_COLLECTOR_URL"),
	host: optionalTrimmedString("MOTEL_OTEL_HOST"),
	port: optionalPositiveInt("MOTEL_OTEL_PORT"),
	exporterUrl: optionalTrimmedString("MOTEL_OTEL_EXPORTER_URL"),
	logsExporterUrl: optionalTrimmedString("MOTEL_OTEL_LOGS_EXPORTER_URL"),
	databasePath: optionalTrimmedString("MOTEL_OTEL_DB_PATH"),
	traceLookbackMinutes: positiveInt("MOTEL_OTEL_TRACE_LOOKBACK_MINUTES", 1440),
	traceFetchLimit: positiveInt("MOTEL_OTEL_TRACE_LIMIT", 100),
	logFetchLimit: positiveInt("MOTEL_OTEL_LOG_LIMIT", 80),
	queryCapacity: positiveInt("MOTEL_OTEL_QUERY_CAPACITY", 8),
	queryDeadlineMs: positiveInt("MOTEL_OTEL_QUERY_DEADLINE_MS", 5_000),
	retentionHours: positiveInt("MOTEL_OTEL_RETENTION_HOURS", 168),
	maxDbSizeMb: positiveInt("MOTEL_OTEL_MAX_DB_SIZE_MB", 1024),
	maxSpans: positiveInt("MOTEL_OTEL_MAX_SPANS", 1_000_000),
	retentionPassBudgetMs: positiveInt(
		"MOTEL_OTEL_RETENTION_PASS_BUDGET_MS",
		500,
	),
	maxBodySizeMb: positiveInt("MOTEL_OTEL_MAX_BODY_MB", 128),
	retentionTraceBatch: positiveInt("MOTEL_OTEL_RETENTION_TRACE_BATCH", 100),
	retentionSpanBatch: positiveInt("MOTEL_OTEL_RETENTION_SPAN_BATCH", 1000),
	retentionLogBatch: positiveInt("MOTEL_OTEL_RETENTION_LOG_BATCH", 5_000),
	evictionLowWaterPercent: positiveInt(
		"MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT",
		90,
	),
	retentionIntervalSeconds: positiveInt(
		"MOTEL_OTEL_RETENTION_INTERVAL_SECONDS",
		10,
	),
	ingestDiagnosticsChannel: optionalTrimmedString(
		"MOTEL_INGEST_DIAGNOSTICS_CHANNEL",
	),
})

export const resolveUrl = (base: URL, path: string) =>
	new URL(path.startsWith("/") ? path.slice(1) : path, base).toString()

const defaultPort = (protocol: string) => (protocol === "https:" ? 443 : 80)

const serializeBaseUrl = (url: URL): string =>
	`${url.protocol}//${url.host}${url.pathname === "/" ? "" : url.pathname}`

const resolveEndpoint = (raw: {
	readonly baseUrl?: string
	readonly queryUrl?: string
	readonly collectorUrl?: string
	readonly host?: string
	readonly port?: number
}) => {
	const explicitBaseUrl = raw.baseUrl ?? raw.queryUrl ?? raw.collectorUrl
	const url = new URL(explicitBaseUrl ?? DEFAULT_BASE_URL)
	if (raw.host) url.hostname = raw.host
	if (raw.port) url.port = String(raw.port)
	const baseUrl =
		raw.host || raw.port
			? serializeBaseUrl(url)
			: (explicitBaseUrl ?? DEFAULT_BASE_URL)
	const parsedBaseUrl = new URL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`)
	return {
		baseUrl,
		host: raw.host ?? parsedBaseUrl.hostname,
		port:
			raw.port ??
			Number.parseInt(
				parsedBaseUrl.port || String(defaultPort(parsedBaseUrl.protocol)),
				10,
			),
		parsedBaseUrl,
	}
}

export const loadConfig = (environment: NodeJS.ProcessEnv = process.env) => {
	const raw = Effect.runSync(
		otelConfig.parse(ConfigProvider.fromEnvRecord(environment)),
	)
	const endpoint = resolveEndpoint(raw)
	const explicitServiceName = raw.serviceName ?? null
	return {
		otel: {
			enabled: raw.enabled,
			serviceName: explicitServiceName ?? DEFAULT_SERVICE_NAME,
			baseUrl: endpoint.baseUrl,
			host: endpoint.host,
			port: endpoint.port,
			queryUrl: endpoint.baseUrl,
			exporterUrl:
				raw.exporterUrl ?? resolveUrl(endpoint.parsedBaseUrl, "/v1/traces"),
			logsExporterUrl:
				raw.logsExporterUrl ?? resolveUrl(endpoint.parsedBaseUrl, "/v1/logs"),
			databasePath:
				raw.databasePath ??
				path.join(motelStateDir(environment), "telemetry.sqlite"),
			traceLookbackMinutes: raw.traceLookbackMinutes,
			traceFetchLimit: raw.traceFetchLimit,
			logFetchLimit: raw.logFetchLimit,
			queryCapacity: Math.min(raw.queryCapacity, 64),
			queryDeadlineMs: Math.min(raw.queryDeadlineMs, 30_000),
			retentionHours: raw.retentionHours,
			maxDbSizeMb: raw.maxDbSizeMb,
			maxSpans: raw.maxSpans,
			retentionPassBudgetMs: raw.retentionPassBudgetMs,
			maxBodySizeMb: raw.maxBodySizeMb,
			retentionTraceBatch: raw.retentionTraceBatch,
			retentionSpanBatch: raw.retentionSpanBatch,
			retentionLogBatch: raw.retentionLogBatch,
			evictionLowWaterPercent: raw.evictionLowWaterPercent,
			retentionIntervalSeconds: raw.retentionIntervalSeconds,
			ingestDiagnosticsChannel: raw.ingestDiagnosticsChannel,
		},
		explicitServiceName,
	} as const
}
