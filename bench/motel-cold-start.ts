import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { Effect } from "effect"
import { createDaemonManager } from "../src/Daemon.js"
import {
	makeBenchResult,
	parseNumberArg,
	parseStringArg,
	printSummary,
	summarize,
	writeBenchResult,
} from "./lib.ts"

type Sample = {
	readonly totalMs: number
	readonly daemonMs: number
	readonly tuiMs: number
	readonly phases: Readonly<Record<string, number>>
}

const repoRoot = path.resolve(import.meta.dir, "..")
const paintMarkers = ["MOTEL", "TRACES", "TRACE DETAILS"]

const randomPort = () => 32000 + Math.floor(Math.random() * 10000)

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const isAlive = (pid: number) => {
	try {
		process.kill(pid, 0)
		return true
	} catch {
		return false
	}
}

const readText = (filePath: string) => {
	try {
		return fs.readFileSync(filePath, "utf8")
	} catch {
		return ""
	}
}

const phasePattern = /\[motel-startup\]\s+(\S+)\s+([0-9.]+)ms/g

const parseStartupPhases = (text: string) => {
	const phases: Record<string, number> = {}
	for (const match of text.matchAll(phasePattern)) {
		const [, phase, value] = match
		const parsed = Number(value)
		if (phase && Number.isFinite(parsed)) phases[phase] = parsed
	}
	return phases
}

const waitForPaint = async (
	logPath: string,
	pid: number,
	timeoutMs: number,
) => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const content = readText(logPath)
		if (paintMarkers.every((marker) => content.includes(marker))) return
		if (!isAlive(pid)) {
			throw new Error(
				`TUI process ${pid} exited before first paint.\n${content}`,
			)
		}
		await sleep(25)
	}
	throw new Error(
		`Timed out waiting for motel TUI first paint.\n${readText(logPath)}`,
	)
}

const stopProcess = async (proc: Bun.Subprocess) => {
	if (proc.killed || !isAlive(proc.pid)) return
	proc.kill("SIGTERM")
	const exited = await Promise.race([
		proc.exited.then(() => true),
		sleep(1000).then(() => false),
	])
	if (!exited && isAlive(proc.pid)) {
		proc.kill("SIGKILL")
		await proc.exited.catch(() => undefined)
	}
}

const runOne = async (): Promise<Sample> => {
	const runtimeDir = fs.mkdtempSync(
		path.join(os.tmpdir(), "motel-bench-cold-start-"),
	)
	const databasePath = path.join(runtimeDir, "telemetry.sqlite")
	const port = randomPort()
	const logPath = path.join(runtimeDir, "tui.log")
	const manager = createDaemonManager({
		repoRoot,
		workdir: repoRoot,
		runtimeDir,
		databasePath,
		port,
	})

	const env = {
		...process.env,
		TERM: process.env.TERM ?? "xterm-256color",
		MOTEL_BENCH_STARTUP_PHASES: "1",
		MOTEL_OTEL_BASE_URL: `http://127.0.0.1:${port}`,
		MOTEL_OTEL_QUERY_URL: `http://127.0.0.1:${port}`,
		MOTEL_OTEL_EXPORTER_URL: `http://127.0.0.1:${port}/v1/traces`,
		MOTEL_OTEL_LOGS_EXPORTER_URL: `http://127.0.0.1:${port}/v1/logs`,
		MOTEL_OTEL_PORT: String(port),
		MOTEL_OTEL_DB_PATH: databasePath,
		MOTEL_RUNTIME_DIR: runtimeDir,
	}

	const startedAt = performance.now()
	let daemonMs = 0
	let tuiProc: Bun.Subprocess | null = null

	try {
		await Effect.runPromise(manager.ensure)
		daemonMs = performance.now() - startedAt

		tuiProc = Bun.spawn({
			cmd: ["script", "-q", logPath, process.execPath, "run", "src/index.tsx"],
			cwd: repoRoot,
			env,
			stdin: "ignore",
			stdout: "ignore",
			stderr: "ignore",
		})

		await waitForPaint(logPath, tuiProc.pid, 25_000)
		const phases = parseStartupPhases(readText(logPath))

		const totalMs = performance.now() - startedAt
		return {
			totalMs,
			daemonMs,
			tuiMs: totalMs - daemonMs,
			phases,
		}
	} finally {
		if (tuiProc) await stopProcess(tuiProc)
		await Effect.runPromise(manager.stop).catch(() => undefined)
		fs.rmSync(runtimeDir, { recursive: true, force: true })
	}
}

const warmups = parseNumberArg("--warmups", 1)
const iterations = parseNumberArg("--iterations", 5)
const outPath = parseStringArg("--out")

const summarizePhase = (label: string, samples: readonly Sample[]) => {
	const values = samples
		.map((sample) => sample.phases[label])
		.filter((value): value is number => Number.isFinite(value))
	if (values.length === 0) return null
	const stats = summarize(values)
	printSummary(label, stats)
	return stats
}

const summarizeAndPrint = (label: string, values: readonly number[]) => {
	const stats = summarize(values)
	printSummary(label, stats)
	return stats
}

type Stats = ReturnType<typeof summarize>

const emitResult = (args: {
	readonly total: Stats
	readonly daemon: Stats
	readonly tui: Stats
	readonly renderer: Stats | null
	readonly renderCalled: Stats | null
	readonly appRendered: Stats | null
	readonly appReady: Stats | null
}) => {
	writeBenchResult(
		makeBenchResult({
			bench: "motel-cold-start",
			metric: "motel_cold_start_ms",
			stats: args.total,
			metrics: {
				motel_cold_start_ms: args.total.medianMs,
				motel_cold_start_mad_ms: args.total.madMs,
				motel_daemon_phase_ms: args.daemon.medianMs,
				motel_tui_phase_ms: args.tui.medianMs,
				...(args.renderer
					? { motel_renderer_ready_ms: args.renderer.medianMs }
					: {}),
				...(args.renderCalled
					? { motel_root_render_called_ms: args.renderCalled.medianMs }
					: {}),
				...(args.appRendered
					? { motel_app_render_started_ms: args.appRendered.medianMs }
					: {}),
				...(args.appReady
					? { motel_app_render_ready_ms: args.appReady.medianMs }
					: {}),
			},
			config: { warmups, iterations },
		}),
		outPath,
	)
}

const printMetrics = (args: {
	readonly total: Stats
	readonly daemon: Stats
	readonly tui: Stats
	readonly renderer: Stats | null
	readonly renderCalled: Stats | null
	readonly appRendered: Stats | null
	readonly appReady: Stats | null
}) => {
	console.log("")
	console.log(`METRIC motel_cold_start_ms=${args.total.medianMs.toFixed(3)}`)
	console.log(`METRIC motel_cold_start_mad_ms=${args.total.madMs.toFixed(3)}`)
	console.log(`METRIC motel_daemon_phase_ms=${args.daemon.medianMs.toFixed(3)}`)
	console.log(`METRIC motel_tui_phase_ms=${args.tui.medianMs.toFixed(3)}`)
	if (args.renderer)
		console.log(
			`METRIC motel_renderer_ready_ms=${args.renderer.medianMs.toFixed(3)}`,
		)
	if (args.renderCalled)
		console.log(
			`METRIC motel_root_render_called_ms=${args.renderCalled.medianMs.toFixed(3)}`,
		)
	if (args.appRendered)
		console.log(
			`METRIC motel_app_render_started_ms=${args.appRendered.medianMs.toFixed(3)}`,
		)
	if (args.appReady)
		console.log(
			`METRIC motel_app_render_ready_ms=${args.appReady.medianMs.toFixed(3)}`,
		)
}

const main = async () => {
	const totalRuns = warmups + iterations
	const samples: Sample[] = []

	console.log(
		`Benchmarking motel cold start (${warmups} warmup, ${iterations} measured)`,
	)
	for (let index = 0; index < totalRuns; index++) {
		const sample = await runOne()
		samples.push(sample)
		const phase = index < warmups ? "warmup" : `run ${index - warmups + 1}`
		console.log(
			`${phase}: total ${sample.totalMs.toFixed(1)}ms | daemon ${sample.daemonMs.toFixed(1)}ms | tui ${sample.tuiMs.toFixed(1)}ms`,
		)
	}

	const measured = samples.slice(warmups)
	const total = summarizeAndPrint(
		"total",
		measured.map((sample) => sample.totalMs),
	)
	const daemon = summarizeAndPrint(
		"daemon",
		measured.map((sample) => sample.daemonMs),
	)
	const tui = summarizeAndPrint(
		"tui",
		measured.map((sample) => sample.tuiMs),
	)
	const renderer = summarizePhase("renderer_ready", measured)
	const renderCalled = summarizePhase("root_render_called", measured)
	const appRendered = summarizePhase("app_render_started", measured)
	const appReady = summarizePhase("app_render_ready", measured)

	printMetrics({
		total,
		daemon,
		tui,
		renderer,
		renderCalled,
		appRendered,
		appReady,
	})
	emitResult({
		total,
		daemon,
		tui,
		renderer,
		renderCalled,
		appRendered,
		appReady,
	})
}

await main()
