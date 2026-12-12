import { describe, expect, test } from "bun:test"
import { loadConfig } from "./ConfigLoader.js"
import {
	buildLaunchAgentSpec,
	compareLaunchAgent,
	inspectLaunchAgentJson,
	LAUNCH_AGENT_LABEL,
	type LaunchAgentSpec,
	type LaunchAgentSpecOptions,
	preserveInstalledRetention,
	RETENTION_ENV_KEYS,
	renderLaunchAgentPlist,
} from "./LaunchAgent.js"

const testSpec = (options: LaunchAgentSpecOptions = {}) =>
	buildLaunchAgentSpec({
		home: "/Users/motel-test",
		environment: {},
		...options,
	})

const plistValue = (spec: LaunchAgentSpec) => ({
	Label: spec.label,
	ProgramArguments: [...spec.programArguments],
	WorkingDirectory: spec.workingDirectory,
	EnvironmentVariables: { ...spec.environment },
	RunAtLoad: true,
	KeepAlive: true,
	ProcessType: spec.processType,
	StandardOutPath: spec.logPath,
	StandardErrorPath: spec.logPath,
})

describe("buildLaunchAgentSpec", () => {
	test("builds the locked per-user contract", () => {
		const spec = testSpec()

		expect(spec.label).toBe(LAUNCH_AGENT_LABEL)
		expect(spec.domain).toMatch(/^gui\/\d+$/)
		expect(spec.target).toBe(`${spec.domain}/${spec.label}`)
		expect(spec.plistPath).toBe(
			"/Users/motel-test/Library/LaunchAgents/dev.motel.local-server.plist",
		)
		expect(spec.workingDirectory).toBe("/Users/motel-test/.local/state/motel")
		expect(spec.logPath).toBe(
			"/Users/motel-test/.local/state/motel/launchd.log",
		)
		expect(spec.programArguments).toEqual([
			"/Users/motel-test/.bun/bin/bun",
			"/Users/motel-test/.bun/bin/motel",
			"server",
		])
		expect(spec.identity).toEqual({
			runtimeDir: "/Users/motel-test/.local/state/motel",
			databasePath: "/Users/motel-test/.local/state/motel/telemetry.sqlite",
			host: "127.0.0.1",
			port: 27686,
			baseUrl: "http://127.0.0.1:27686",
		})
		expect(spec.environment).toMatchObject({
			HOME: "/Users/motel-test",
			MOTEL_RUNTIME_DIR: "/Users/motel-test/.local/state/motel",
			MOTEL_OTEL_BASE_URL: "http://127.0.0.1:27686",
			MOTEL_OTEL_QUERY_URL: "http://127.0.0.1:27686",
			MOTEL_OTEL_HOST: "127.0.0.1",
			MOTEL_OTEL_PORT: "27686",
			MOTEL_OTEL_DB_PATH:
				"/Users/motel-test/.local/state/motel/telemetry.sqlite",
		})
		expect(spec.environment.MOTEL_DAEMON_INSTANCE_ID).toMatch(/^[0-9a-f]{32}$/)
		expect(spec.environment.PATH).toStartWith("/Users/motel-test/.bun/bin:")
		expect(spec.runAtLoad).toBe(true)
		expect(spec.keepAlive).toBe(true)
		expect(spec.processType).toBe("Background")
	})

	test("uses XDG_STATE_HOME and ignores MOTEL_RUNTIME_DIR", () => {
		const spec = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/motel-state",
				MOTEL_RUNTIME_DIR: "/tmp/isolated-runtime",
			},
		})

		expect(spec.workingDirectory).toBe("/tmp/motel-state/motel")
		expect(spec.identity.runtimeDir).toBe("/tmp/motel-state/motel")
		expect(spec.environment.MOTEL_RUNTIME_DIR).toBe("/tmp/motel-state/motel")
	})

	test("lets an explicit state directory win", () => {
		const spec = testSpec({
			stateDirectory: "/tmp/explicit-state",
			environment: { XDG_STATE_HOME: "/tmp/motel-state" },
		})

		expect(spec.workingDirectory).toBe("/tmp/explicit-state")
		expect(spec.identity.databasePath).toBe(
			"/tmp/explicit-state/telemetry.sqlite",
		)
	})

	test("custom program arguments drive PATH", () => {
		const spec = testSpec({
			programArguments: [
				"/opt/motel/bin/bun",
				"/opt/motel/bin/motel",
				"server",
			],
		})

		expect(spec.environment.PATH).toStartWith("/opt/motel/bin:")
		expect(spec.programArguments).toEqual([
			"/opt/motel/bin/bun",
			"/opt/motel/bin/motel",
			"server",
		])
	})

	test("includes only valid retention settings", () => {
		const spec = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/motel-state",
				MOTEL_OTEL_RETENTION_HOURS: "24",
				MOTEL_OTEL_MAX_DB_SIZE_MB: "0",
				MOTEL_OTEL_RETENTION_TRACE_BATCH: "not-a-number",
				MOTEL_OTEL_RETENTION_LOG_BATCH: "5000",
				MOTEL_OTEL_RETENTION_INTERVAL_SECONDS: "10",
			},
		})

		expect(spec.environment.MOTEL_OTEL_RETENTION_HOURS).toBe("24")
		expect(spec.environment.MOTEL_OTEL_RETENTION_LOG_BATCH).toBe("5000")
		expect(spec.environment.MOTEL_OTEL_RETENTION_INTERVAL_SECONDS).toBe("10")
		expect(spec.environment.MOTEL_OTEL_MAX_DB_SIZE_MB).toBeUndefined()
		expect(spec.environment.MOTEL_OTEL_RETENTION_TRACE_BATCH).toBeUndefined()
	})

	test("keeps the instance id stable when only retention changes", () => {
		const first = testSpec({ environment: { XDG_STATE_HOME: "/tmp/state-a" } })
		const same = testSpec({ environment: { XDG_STATE_HOME: "/tmp/state-a" } })
		const withRetention = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/state-a",
				MOTEL_OTEL_RETENTION_HOURS: "24",
			},
		})
		const moved = testSpec({ environment: { XDG_STATE_HOME: "/tmp/state-b" } })

		expect(first.environment.MOTEL_DAEMON_INSTANCE_ID).toBe(
			same.environment.MOTEL_DAEMON_INSTANCE_ID,
		)
		expect(first.environment.MOTEL_DAEMON_INSTANCE_ID).toBe(
			withRetention.environment.MOTEL_DAEMON_INSTANCE_ID,
		)
		expect(first.environment.MOTEL_DAEMON_INSTANCE_ID).not.toBe(
			moved.environment.MOTEL_DAEMON_INSTANCE_ID,
		)
	})

	test("ignores ambient identity overrides", () => {
		const spec = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/motel-state",
				MOTEL_OTEL_HOST: "0.0.0.0",
				MOTEL_OTEL_PORT: "9999",
				MOTEL_OTEL_BASE_URL: "http://localhost:9999",
				MOTEL_OTEL_QUERY_URL: "http://localhost:9998",
				MOTEL_OTEL_DB_PATH: "/tmp/other.sqlite",
			},
		})

		expect(spec.identity).toEqual({
			runtimeDir: "/tmp/motel-state/motel",
			databasePath: "/tmp/motel-state/motel/telemetry.sqlite",
			host: "127.0.0.1",
			port: 27686,
			baseUrl: "http://127.0.0.1:27686",
		})
	})

	test("keeps the working directory off PATH for a bare executable", () => {
		const spec = testSpec({ programArguments: [] })

		expect(spec.environment.PATH).toBe(
			"/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin",
		)
	})
})

describe("renderLaunchAgentPlist", () => {
	test("renders the locked keys and sorted environment", () => {
		const spec = testSpec()
		const plist = renderLaunchAgentPlist(spec)

		expect(plist).toContain('<?xml version="1.0" encoding="UTF-8"?>')
		expect(plist).toContain("<key>Label</key>")
		expect(plist).toContain("<string>dev.motel.local-server</string>")
		expect(plist).toContain("<key>RunAtLoad</key>\n\t<true/>")
		expect(plist).toContain("<key>KeepAlive</key>\n\t<true/>")
		expect(plist).toContain("<string>Background</string>")
		expect(plist).toContain("<key>StandardOutPath</key>")
		expect(plist).toContain("<key>StandardErrorPath</key>")
		for (const argument of spec.programArguments) {
			expect(plist).toContain(`<string>${argument}</string>`)
		}

		const home = plist.indexOf("<key>HOME</key>")
		const instance = plist.indexOf("<key>MOTEL_DAEMON_INSTANCE_ID</key>")
		const runtime = plist.indexOf("<key>MOTEL_RUNTIME_DIR</key>")
		const pathEntry = plist.indexOf("<key>PATH</key>")
		expect(home).toBeGreaterThan(-1)
		expect(instance).toBeGreaterThan(home)
		expect(runtime).toBeGreaterThan(instance)
		expect(pathEntry).toBeGreaterThan(runtime)
	})

	test("escapes XML in labels and environment values", () => {
		const spec = testSpec()
		const plist = renderLaunchAgentPlist({
			...spec,
			label: "dev.motel<&\"'",
			environment: {
				...spec.environment,
				HOME: 'a&<b"',
			},
		})

		expect(plist).toContain("dev.motel&lt;&amp;&quot;&apos;")
		expect(plist).toContain("a&amp;&lt;b&quot;")
	})

	test("emits balanced plist structures", () => {
		const plist = renderLaunchAgentPlist(testSpec())
		const count = (token: string) => plist.split(token).length - 1

		expect(count("<dict>")).toBe(2)
		expect(count("</dict>")).toBe(2)
		expect(count("<array>")).toBe(1)
		expect(count("</array>")).toBe(1)
		expect(count("<key>")).toBe(count("</key>"))
		expect(count("<true/>")).toBe(2)
	})
})

describe("inspectLaunchAgentJson", () => {
	test("accepts a JSON dictionary", () => {
		expect(
			inspectLaunchAgentJson('{"Label":"dev.motel.local-server"}'),
		).toEqual({
			kind: "valid",
			value: { Label: "dev.motel.local-server" },
		})
	})

	test("rejects non-dictionary JSON", () => {
		for (const source of ["null", "[]", "42", '"text"']) {
			expect(inspectLaunchAgentJson(source).kind).toBe("malformed")
		}
	})

	test("rejects malformed JSON", () => {
		expect(inspectLaunchAgentJson("{").kind).toBe("malformed")
	})
})

describe("compareLaunchAgent", () => {
	test("accepts an equivalent plist", () => {
		const spec = testSpec()
		const inspection = inspectLaunchAgentJson(JSON.stringify(plistValue(spec)))

		expect(compareLaunchAgent(inspection, spec)).toEqual({
			kind: "equivalent",
		})
	})

	test("reports divergent fields", () => {
		const spec = testSpec()
		const inspection = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				Label: "other",
				EnvironmentVariables: { ...spec.environment, HOME: "/other" },
				RunAtLoad: false,
			}),
		)

		expect(compareLaunchAgent(inspection, spec)).toEqual({
			kind: "divergent",
			fields: ["Label", "EnvironmentVariables", "RunAtLoad"],
		})
	})

	test("reports each known field when it diverges", () => {
		const spec = testSpec()
		const cases: Array<[string, Record<string, unknown>]> = [
			["Label", { Label: "other" }],
			["ProgramArguments", { ProgramArguments: ["other"] }],
			[
				"ProgramArguments",
				{ ProgramArguments: [...spec.programArguments].reverse() },
			],
			["WorkingDirectory", { WorkingDirectory: "/other" }],
			[
				"EnvironmentVariables",
				{ EnvironmentVariables: { ...spec.environment, HOME: "/other" } },
			],
			["RunAtLoad", { RunAtLoad: false }],
			["KeepAlive", { KeepAlive: false }],
			["ProcessType", { ProcessType: "Standard" }],
			["StandardOutPath", { StandardOutPath: "/other" }],
			["StandardErrorPath", { StandardErrorPath: "/other" }],
		]

		for (const [field, patch] of cases) {
			const inspection = inspectLaunchAgentJson(
				JSON.stringify({ ...plistValue(spec), ...patch }),
			)
			expect(compareLaunchAgent(inspection, spec)).toEqual({
				kind: "divergent",
				fields: [field],
			})
		}
	})

	test("accepts installed retention values absent from the current shell", () => {
		const spec = testSpec()
		const inspection = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_RETENTION_HOURS: "24",
				},
			}),
		)

		expect(compareLaunchAgent(inspection, spec)).toEqual({
			kind: "equivalent",
		})
	})

	test("rejects extra non-retention environment keys and invalid retention values", () => {
		const spec = testSpec()
		const withExtra = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_ENABLED: "true",
				},
			}),
		)
		const withInvalidRetention = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_RETENTION_HOURS: "not-a-number",
				},
			}),
		)

		expect(compareLaunchAgent(withExtra, spec)).toEqual({
			kind: "divergent",
			fields: ["EnvironmentVariables"],
		})
		expect(compareLaunchAgent(withInvalidRetention, spec)).toEqual({
			kind: "divergent",
			fields: ["EnvironmentVariables"],
		})
	})

	test("rejects unexpected top-level plist keys", () => {
		const spec = testSpec()
		const inspection = inspectLaunchAgentJson(
			JSON.stringify({ ...plistValue(spec), Disabled: true }),
		)

		expect(compareLaunchAgent(inspection, spec)).toEqual({
			kind: "divergent",
			fields: ["unexpected:Disabled"],
		})
	})

	test("treats a missing plist as divergent", () => {
		const spec = testSpec()

		expect(compareLaunchAgent({ kind: "missing" }, spec)).toEqual({
			kind: "divergent",
			fields: ["plist"],
		})
	})

	test("passes malformed inspection through", () => {
		const spec = testSpec()

		expect(
			compareLaunchAgent({ kind: "malformed", message: "bad plist" }, spec),
		).toEqual({ kind: "malformed", message: "bad plist" })
	})
})

describe("preserveInstalledRetention", () => {
	test("copies installed retention values into a replacement spec", () => {
		const spec = testSpec()
		const installed = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_RETENTION_HOURS: "24",
					MOTEL_OTEL_MAX_DB_SIZE_MB: "512",
				},
			}),
		)
		const merged = preserveInstalledRetention(spec, installed)

		expect(merged.environment.MOTEL_OTEL_RETENTION_HOURS).toBe("24")
		expect(merged.environment.MOTEL_OTEL_MAX_DB_SIZE_MB).toBe("512")
		expect(merged.environment.MOTEL_DAEMON_INSTANCE_ID).toBe(
			spec.environment.MOTEL_DAEMON_INSTANCE_ID,
		)
	})

	test("installed retention wins over the new shell value", () => {
		const spec = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/motel-state",
				MOTEL_OTEL_RETENTION_HOURS: "48",
			},
		})
		const installed = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_RETENTION_HOURS: "24",
				},
			}),
		)
		const merged = preserveInstalledRetention(spec, installed)

		expect(merged.environment.MOTEL_OTEL_RETENTION_HOURS).toBe("24")
	})

	test("ignores invalid installed retention values", () => {
		const spec = testSpec({
			environment: {
				XDG_STATE_HOME: "/tmp/motel-state",
				MOTEL_OTEL_RETENTION_HOURS: "48",
			},
		})
		const installed = inspectLaunchAgentJson(
			JSON.stringify({
				...plistValue(spec),
				EnvironmentVariables: {
					...spec.environment,
					MOTEL_OTEL_RETENTION_HOURS: "nope",
				},
			}),
		)
		const merged = preserveInstalledRetention(spec, installed)

		expect(merged.environment.MOTEL_OTEL_RETENTION_HOURS).toBe("48")
	})

	test("leaves the spec unchanged for missing or malformed inspection", () => {
		const spec = testSpec()

		expect(preserveInstalledRetention(spec, { kind: "missing" })).toBe(spec)
		expect(
			preserveInstalledRetention(spec, {
				kind: "malformed",
				message: "bad",
			}),
		).toBe(spec)
	})
})

describe("retention environment list", () => {
	const configFields = {
		MOTEL_OTEL_RETENTION_HOURS: "retentionHours",
		MOTEL_OTEL_MAX_DB_SIZE_MB: "maxDbSizeMb",
		MOTEL_OTEL_MAX_SPANS: "maxSpans",
		MOTEL_OTEL_RETENTION_PASS_BUDGET_MS: "retentionPassBudgetMs",
		MOTEL_OTEL_RETENTION_TRACE_BATCH: "retentionTraceBatch",
		MOTEL_OTEL_RETENTION_LOG_BATCH: "retentionLogBatch",
		MOTEL_OTEL_RETENTION_INTERVAL_SECONDS: "retentionIntervalSeconds",
	} as const

	test("stays aligned with the config parser", () => {
		for (const key of RETENTION_ENV_KEYS) {
			const field = configFields[key]
			expect(loadConfig({ [key]: "7" }).otel[field]).toBe(7)
		}
	})
})
