import { describe, expect, test } from "bun:test"
import * as path from "node:path"
import { parsePositiveInt } from "./configLoader.js"

const repoRoot = path.resolve(import.meta.dir, "..")
const configModule = path.join(repoRoot, "src/config.ts")

const baseEnv = {
	HOME: "/tmp/motel-config-pin-home",
	PATH: process.env.PATH ?? "",
}

const readConfig = (overrides: Record<string, string>) => {
	const script = `import { config, explicitServiceName } from ${JSON.stringify(configModule)}; console.log(JSON.stringify({ config, explicitServiceName }))`
	const proc = Bun.spawnSync({
		cmd: [process.execPath, "-e", script],
		cwd: repoRoot,
		env: { ...baseEnv, ...overrides },
	})
	if (proc.exitCode !== 0) {
		throw new Error(`config child failed: ${proc.stderr.toString()}`)
	}
	return JSON.parse(proc.stdout.toString()) as {
		readonly config: {
			readonly otel: {
				readonly enabled: boolean
				readonly serviceName: string
				readonly baseUrl: string
				readonly host: string
				readonly port: number
				readonly queryUrl: string
				readonly exporterUrl: string
				readonly logsExporterUrl: string
				readonly databasePath: string
				readonly traceLookbackMinutes: number
				readonly traceFetchLimit: number
				readonly logFetchLimit: number
				readonly queryCapacity: number
				readonly queryDeadlineMs: number
				readonly retentionHours: number
				readonly maxDbSizeMb: number
				readonly maxSpans: number
				readonly retentionPassBudgetMs: number
				readonly maxBodySizeMb: number
				readonly retentionTraceBatch: number
				readonly retentionSpanBatch: number
				readonly retentionLogBatch: number
				readonly evictionLowWaterPercent: number
				readonly retentionIntervalSeconds: number
			}
		}
		readonly explicitServiceName: string | null
	}
}

describe("config defaults", () => {
	test("derives every default from an empty environment", () => {
		expect(readConfig({})).toEqual({
			config: {
				otel: {
					enabled: false,
					serviceName: "motel-otel-tui",
					baseUrl: "http://127.0.0.1:27686",
					host: "127.0.0.1",
					port: 27686,
					queryUrl: "http://127.0.0.1:27686",
					exporterUrl: "http://127.0.0.1:27686/v1/traces",
					logsExporterUrl: "http://127.0.0.1:27686/v1/logs",
					databasePath:
						"/tmp/motel-config-pin-home/.local/state/motel/telemetry.sqlite",
					traceLookbackMinutes: 1440,
					traceFetchLimit: 100,
					logFetchLimit: 80,
					queryCapacity: 8,
					queryDeadlineMs: 5000,
					retentionHours: 168,
					maxDbSizeMb: 1024,
					maxSpans: 1_000_000,
					retentionPassBudgetMs: 500,
					maxBodySizeMb: 128,
					retentionTraceBatch: 100,
					retentionSpanBatch: 1000,
					retentionLogBatch: 5000,
					evictionLowWaterPercent: 90,
					retentionIntervalSeconds: 10,
				},
			},
			explicitServiceName: null,
		})
	})
})

describe("config endpoint resolution", () => {
	test("prefers BASE_URL over QUERY_URL over COLLECTOR_URL", () => {
		const base = readConfig({
			MOTEL_OTEL_BASE_URL: " http://localhost:28003 ",
			MOTEL_OTEL_QUERY_URL: "http://localhost:28004",
			MOTEL_OTEL_COLLECTOR_URL: "http://localhost:28005",
		})
		expect(base.config.otel.baseUrl).toBe("http://localhost:28003")
		expect(base.config.otel.host).toBe("localhost")
		expect(base.config.otel.port).toBe(28003)
		expect(base.config.otel.exporterUrl).toBe(
			"http://localhost:28003/v1/traces",
		)

		const query = readConfig({
			MOTEL_OTEL_QUERY_URL: "http://localhost:28004",
			MOTEL_OTEL_COLLECTOR_URL: "http://localhost:28005",
		})
		expect(query.config.otel.baseUrl).toBe("http://localhost:28004")
		expect(query.config.otel.port).toBe(28004)

		const collector = readConfig({
			MOTEL_OTEL_COLLECTOR_URL: "http://localhost:28005",
		})
		expect(collector.config.otel.baseUrl).toBe("http://localhost:28005")
		expect(collector.config.otel.port).toBe(28005)
	})

	test("host and port override the base URL, and invalid ports fall back", () => {
		const overridden = readConfig({
			MOTEL_OTEL_BASE_URL: "http://localhost:28003",
			MOTEL_OTEL_HOST: " 0.0.0.0 ",
			MOTEL_OTEL_PORT: "28006",
		})
		expect(overridden.config.otel.host).toBe("0.0.0.0")
		expect(overridden.config.otel.port).toBe(28006)
		expect(overridden.config.otel.baseUrl).toBe("http://0.0.0.0:28006")
		expect(overridden.config.otel.queryUrl).toBe("http://0.0.0.0:28006")
		expect(overridden.config.otel.exporterUrl).toBe(
			"http://0.0.0.0:28006/v1/traces",
		)

		const invalid = readConfig({
			MOTEL_OTEL_BASE_URL: "http://localhost:28003",
			MOTEL_OTEL_HOST: " ",
			MOTEL_OTEL_PORT: "not-a-port",
		})
		expect(invalid.config.otel.host).toBe("localhost")
		expect(invalid.config.otel.port).toBe(28003)
	})

	test("port and host alone rebuild the base URL", () => {
		const portOnly = readConfig({ MOTEL_OTEL_PORT: "27999" })
		expect(portOnly.config.otel.baseUrl).toBe("http://127.0.0.1:27999")
		expect(portOnly.config.otel.port).toBe(27999)
		expect(portOnly.config.otel.queryUrl).toBe("http://127.0.0.1:27999")

		const hostOnly = readConfig({ MOTEL_OTEL_HOST: "0.0.0.0" })
		expect(hostOnly.config.otel.baseUrl).toBe("http://0.0.0.0:27686")
		expect(hostOnly.config.otel.host).toBe("0.0.0.0")
		expect(hostOnly.config.otel.port).toBe(27686)
	})

	test("explicit exporter and log URLs win over the derived ones", () => {
		const result = readConfig({
			MOTEL_OTEL_EXPORTER_URL: "http://exporter.local/custom/traces",
			MOTEL_OTEL_LOGS_EXPORTER_URL: "http://exporter.local/custom/logs",
		})
		expect(result.config.otel.exporterUrl).toBe(
			"http://exporter.local/custom/traces",
		)
		expect(result.config.otel.logsExporterUrl).toBe(
			"http://exporter.local/custom/logs",
		)
	})

	test("an explicit database path wins, and blank values fall back", () => {
		const explicit = readConfig({
			MOTEL_OTEL_DB_PATH: " /tmp/motel-custom/telemetry.sqlite ",
		})
		expect(explicit.config.otel.databasePath).toBe(
			"/tmp/motel-custom/telemetry.sqlite",
		)

		const blank = readConfig({
			MOTEL_OTEL_DB_PATH: " ",
			MOTEL_RUNTIME_DIR: " /tmp/motel-runtime ",
		})
		expect(blank.config.otel.databasePath).toBe(
			"/tmp/motel-runtime/telemetry.sqlite",
		)
	})
})

describe("config numeric fallbacks", () => {
	test("accepts positive integers and falls back on zero, negative, and junk", () => {
		const result = readConfig({
			MOTEL_OTEL_TRACE_LOOKBACK_MINUTES: "10abc",
			MOTEL_OTEL_TRACE_LIMIT: " 42 ",
			MOTEL_OTEL_LOG_LIMIT: "0",
			MOTEL_OTEL_RETENTION_HOURS: "-5",
			MOTEL_OTEL_MAX_DB_SIZE_MB: "abc",
			MOTEL_OTEL_MAX_SPANS: "2500",
			MOTEL_OTEL_RETENTION_PASS_BUDGET_MS: "0",
			MOTEL_OTEL_MAX_BODY_MB: "1e3",
			MOTEL_OTEL_RETENTION_TRACE_BATCH: "200",
			MOTEL_OTEL_RETENTION_SPAN_BATCH: "4000",
			MOTEL_OTEL_RETENTION_LOG_BATCH: "2500",
			MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT: "80",
			MOTEL_OTEL_RETENTION_INTERVAL_SECONDS: "30",
		})
		expect(result.config.otel.traceLookbackMinutes).toBe(10)
		expect(result.config.otel.traceFetchLimit).toBe(42)
		expect(result.config.otel.logFetchLimit).toBe(80)
		expect(result.config.otel.retentionHours).toBe(168)
		expect(result.config.otel.maxDbSizeMb).toBe(1024)
		expect(result.config.otel.maxSpans).toBe(2500)
		expect(result.config.otel.retentionPassBudgetMs).toBe(500)
		expect(result.config.otel.maxBodySizeMb).toBe(1)
		expect(result.config.otel.retentionTraceBatch).toBe(200)
		expect(result.config.otel.retentionSpanBatch).toBe(4000)
		expect(result.config.otel.retentionLogBatch).toBe(2500)
		expect(result.config.otel.evictionLowWaterPercent).toBe(80)
		expect(result.config.otel.retentionIntervalSeconds).toBe(30)
	})
})

describe("config booleans", () => {
	test("treats only 0/false/no/off as false and anything else as true", () => {
		for (const value of ["0", "false", "FALSE", "no", "off", "Off"]) {
			expect(
				readConfig({ MOTEL_OTEL_ENABLED: value }).config.otel.enabled,
			).toBe(false)
		}
		for (const value of ["1", "true", "TRUE", "yes", "on", "maybe"]) {
			expect(
				readConfig({ MOTEL_OTEL_ENABLED: value }).config.otel.enabled,
			).toBe(true)
		}
		const blank = readConfig({ MOTEL_OTEL_ENABLED: " " })
		expect(blank.config.otel.enabled).toBe(false)
	})
})

describe("explicit service name", () => {
	test("trims a requested service and keeps a blank value unset", () => {
		const requested = readConfig({ MOTEL_OTEL_SERVICE_NAME: " my-service " })
		expect(requested.explicitServiceName).toBe("my-service")
		expect(requested.config.otel.serviceName).toBe("my-service")

		const blank = readConfig({ MOTEL_OTEL_SERVICE_NAME: " " })
		expect(blank.explicitServiceName).toBe(null)
		expect(blank.config.otel.serviceName).toBe("motel-otel-tui")
	})
})

describe("exported parsing helpers", () => {
	test("parsePositiveInt keeps the parseInt fallback contract", () => {
		expect(parsePositiveInt("10abc", 7)).toBe(10)
		expect(parsePositiveInt(" 42 ", 7)).toBe(42)
		expect(parsePositiveInt("0", 7)).toBe(7)
		expect(parsePositiveInt("-1", 7)).toBe(7)
		expect(parsePositiveInt(undefined, 7)).toBe(7)
	})

	test("resolveOtelUrl joins paths under the parsed base URL", () => {
		const proc = Bun.spawnSync({
			cmd: [
				process.execPath,
				"-e",
				`import { resolveOtelUrl } from ${JSON.stringify(configModule)}; console.log(resolveOtelUrl("/v1/traces"))`,
			],
			cwd: repoRoot,
			env: baseEnv,
		})
		expect(proc.stdout.toString().trim()).toBe(
			"http://127.0.0.1:27686/v1/traces",
		)
	})
})
