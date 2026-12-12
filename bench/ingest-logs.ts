import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { Effect, ManagedRuntime, References } from "effect"
import type { OtlpLogExportRequest } from "../src/Otlp.js"
import {
	makeBenchResult,
	parseNumberArg,
	parseStringArg,
	printSummary,
	summarize,
	writeBenchResult,
} from "./lib.ts"

type Sample = {
	readonly elapsedMs: number
	readonly insertedLogs: number
}

const logs = parseNumberArg("--logs", 8000)
const warmups = parseNumberArg("--warmups", 1)
const iterations = parseNumberArg("--iterations", 5)
const outPath = parseStringArg("--out")
const childRun = process.argv.includes("--child")
const childSeed = parseNumberArg("--seed", 0)

const oneMillisecondNanos = 1_000_000n

const makePayload = (seed: number): OtlpLogExportRequest => {
	const startedAtNanos = BigInt(Date.now() + seed * logs * 10) * 1_000_000n
	return {
		resourceLogs: [
			{
				resource: {
					attributes: [
						{ key: "service.name", value: { stringValue: "bench-api" } },
						{
							key: "deployment.environment.name",
							value: { stringValue: "bench" },
						},
						{ key: "host.name", value: { stringValue: "bench-host" } },
					],
				},
				scopeLogs: [
					{
						scope: { name: "bench" },
						logRecords: Array.from({ length: logs }, (_, index) => {
							const traceId = `bench-trace-${seed}-${Math.floor(index / 8)}`
							const spanId = `${traceId}-span-${index % 8}`
							return {
								timeUnixNano: String(
									startedAtNanos + BigInt(index) * oneMillisecondNanos,
								),
								severityText: index % 11 === 0 ? "ERROR" : "INFO",
								traceId,
								spanId,
								body: {
									stringValue:
										index % 9 === 0
											? `log ${index} search target with payload text`
											: `log ${index} regular payload body`,
								},
								attributes: [
									{
										key: "tenant",
										value: { stringValue: `tenant-${index % 10}` },
									},
									{
										key: "tool",
										value: { stringValue: index % 9 === 0 ? "search" : "none" },
									},
									{
										key: "sessionID",
										value: { stringValue: `session-${Math.floor(index / 8)}` },
									},
								],
							}
						}),
					},
				],
			},
		],
	}
}

const loadRuntime = async (dbPath: string) => {
	process.env.MOTEL_OTEL_DB_PATH = dbPath
	process.env.MOTEL_OTEL_RETENTION_HOURS = "24"
	const bunModule = await import(
		"../src/services/telemetry/TelemetryStoreBun.ts"
	)
	const storeModule = await import(
		"../src/services/telemetry/TelemetryStore.ts"
	)
	return {
		storeRuntime: ManagedRuntime.make(bunModule.TelemetryStoreWorkerLive),
		TelemetryStore: storeModule.TelemetryStore,
	}
}

const runOne = async (seed: number): Promise<Sample> => {
	const runtimeDir = fs.mkdtempSync(
		path.join(os.tmpdir(), "motel-bench-ingest-logs-"),
	)
	const dbPath = path.join(runtimeDir, "telemetry.sqlite")

	try {
		const loaded = await loadRuntime(dbPath)
		try {
			const payload = makePayload(seed)
			const startedAt = performance.now()
			const result = await loaded.storeRuntime.runPromise(
				Effect.flatMap(loaded.TelemetryStore, (store) =>
					store.ingestLogs(payload),
				).pipe(Effect.provideService(References.MinimumLogLevel, "None")),
			)
			return {
				elapsedMs: performance.now() - startedAt,
				insertedLogs: result.insertedLogs,
			}
		} finally {
			await loaded.storeRuntime.dispose().catch(() => undefined)
		}
	} finally {
		fs.rmSync(runtimeDir, { recursive: true, force: true })
	}
}

const repoRoot = path.resolve(import.meta.dir, "..")
const childMetricPattern = /^CHILD\s+(\d+(?:\.\d+)?)\s+(\d+)$/m

const runChild = async (seed: number): Promise<Sample> => {
	const proc = Bun.spawn({
		cmd: [
			process.execPath,
			"run",
			path.join(repoRoot, "bench/ingest-logs.ts"),
			"--child",
			"--seed",
			String(seed),
			"--logs",
			String(logs),
		],
		cwd: repoRoot,
		stdout: "pipe",
		stderr: "pipe",
	})

	const [exitCode, stdout, stderr] = await Promise.all([
		proc.exited,
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
	])

	if (exitCode !== 0) {
		throw new Error(
			`Ingest logs child run failed (${exitCode})\nstdout:\n${stdout}\nstderr:\n${stderr}`,
		)
	}

	const match = stdout.match(childMetricPattern)
	if (!match) {
		throw new Error(
			`Could not parse child ingest log metrics.\nstdout:\n${stdout}\nstderr:\n${stderr}`,
		)
	}

	return {
		elapsedMs: Number(match[1]),
		insertedLogs: Number(match[2]),
	}
}

const main = async () => {
	if (childRun) {
		const sample = await runOne(childSeed)
		console.log(`CHILD ${sample.elapsedMs.toFixed(3)} ${sample.insertedLogs}`)
		return
	}

	const totalRuns = warmups + iterations
	const samples: Sample[] = []

	console.log(
		`Benchmarking ingestLogs (${logs} logs, ${warmups} warmup, ${iterations} measured)`,
	)
	for (let index = 0; index < totalRuns; index++) {
		const sample = await runChild(index)
		samples.push(sample)
		const phase = index < warmups ? "warmup" : `run ${index - warmups + 1}`
		console.log(
			`${phase}: ${sample.elapsedMs.toFixed(1)}ms (${sample.insertedLogs} logs)`,
		)
	}

	const measured = samples.slice(warmups)
	const elapsed = summarize(measured.map((sample) => sample.elapsedMs))
	printSummary("ingestLogs", elapsed)
	const insertedLogs = measured[0]?.insertedLogs ?? 0

	console.log("")
	console.log(`METRIC ingest_logs_ms=${elapsed.medianMs.toFixed(3)}`)
	console.log(`METRIC ingest_logs_mad_ms=${elapsed.madMs.toFixed(3)}`)
	console.log(`METRIC ingest_logs_inserted_logs=${insertedLogs}`)
	console.log(`METRIC ingest_logs_seeded_logs=${logs}`)
	writeBenchResult(
		makeBenchResult({
			bench: "ingest-logs",
			metric: "ingest_logs_ms",
			stats: elapsed,
			metrics: {
				ingest_logs_ms: elapsed.medianMs,
				ingest_logs_mad_ms: elapsed.madMs,
				ingest_logs_inserted_logs: insertedLogs,
				ingest_logs_seeded_logs: logs,
			},
			config: {
				logs,
				warmups,
				iterations,
			},
		}),
		outPath,
	)
}

await main()
