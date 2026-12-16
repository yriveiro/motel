import { spawnSync } from "node:child_process"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

export const parseNumberArg = (name: string, fallback: number): number => {
	const index = process.argv.indexOf(name)
	if (index === -1) return fallback
	const value = Number(process.argv[index + 1])
	return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback
}

export const parseStringArg = (name: string): string | undefined => {
	const index = process.argv.indexOf(name)
	if (index === -1) return undefined
	return process.argv[index + 1]
}

export const hasFlag = (name: string): boolean => process.argv.includes(name)

export const collectFlagValues = (name: string): readonly string[] => {
	const values: string[] = []
	for (let index = 0; index < process.argv.length; index++) {
		if (process.argv[index] === name) {
			const value = process.argv[index + 1]
			if (value) values.push(value)
		}
	}
	return values
}

export const passthroughArgs = (): readonly string[] => {
	const separator = process.argv.indexOf("--")
	return separator === -1 ? [] : process.argv.slice(separator + 1)
}

export const mean = (values: readonly number[]) =>
	values.reduce((sum, value) => sum + value, 0) / values.length

export const median = (values: readonly number[]) => {
	const sorted = [...values].sort((a, b) => a - b)
	const middle = Math.floor(sorted.length / 2)
	return sorted.length % 2 === 0
		? (sorted[middle - 1]! + sorted[middle]!) / 2
		: sorted[middle]!
}

export const mad = (values: readonly number[]) => {
	const center = median(values)
	const deviations = values.map((value) => Math.abs(value - center))
	return median(deviations)
}

export type BenchStats = {
	readonly medianMs: number
	readonly meanMs: number
	readonly madMs: number
	readonly bestMs: number
	readonly worstMs: number
	readonly samples: readonly number[]
}

export const summarize = (values: readonly number[]): BenchStats => ({
	bestMs: Math.min(...values),
	worstMs: Math.max(...values),
	medianMs: median(values),
	meanMs: mean(values),
	madMs: mad(values),
	samples: [...values],
})

export const printSummary = (label: string, stats: BenchStats): void => {
	console.log(`${label}:`)
	console.log(`  median ${stats.medianMs.toFixed(1)}ms`)
	console.log(`  mean   ${stats.meanMs.toFixed(1)}ms`)
	console.log(`  best   ${stats.bestMs.toFixed(1)}ms`)
	console.log(`  worst  ${stats.worstMs.toFixed(1)}ms`)
	console.log(`  mad    ${stats.madMs.toFixed(1)}ms`)
}

export type BenchResult = {
	readonly bench: string
	readonly metric: string
	readonly medianMs: number
	readonly madMs: number
	readonly meanMs: number
	readonly bestMs: number
	readonly worstMs: number
	readonly samples: readonly number[]
	readonly metrics: Readonly<Record<string, number>>
	readonly config: Readonly<Record<string, string | number | boolean>>
	readonly commit: string | null
	readonly timestamp: string
	readonly platform: string
	readonly bunVersion: string
}

export const runBenchScript = (args: {
	readonly cwd: string
	readonly scriptPath: string
	readonly benchName: string
	readonly warmups: number
	readonly iterations: number
	readonly outJson: string
	readonly extraArgs: readonly string[]
	readonly timeoutMs: number
}): BenchResult => {
	const proc = spawnSync(
		process.execPath,
		[
			"run",
			args.scriptPath,
			"--warmups",
			String(args.warmups),
			"--iterations",
			String(args.iterations),
			"--out",
			args.outJson,
			...args.extraArgs,
		],
		{
			cwd: args.cwd,
			encoding: "utf8",
			timeout: args.timeoutMs,
			maxBuffer: 64 * 1024 * 1024,
		},
	)
	if (proc.stdout) process.stdout.write(proc.stdout)
	if (proc.stderr) process.stderr.write(proc.stderr)
	if (proc.error) {
		throw new Error(`${args.benchName}: spawn failed: ${proc.error.message}`)
	}
	if (proc.status !== 0) {
		throw new Error(`${args.benchName}: exited ${proc.status ?? "unknown"}`)
	}
	if (!fs.existsSync(args.outJson)) {
		throw new Error(
			`${args.benchName}: did not write a result file (--out unsupported)`,
		)
	}
	return JSON.parse(fs.readFileSync(args.outJson, "utf8")) as BenchResult
}

export const writeJsonFile = (outPath: string, value: unknown): void => {
	fs.mkdirSync(path.dirname(outPath), { recursive: true })
	fs.writeFileSync(outPath, `${JSON.stringify(value, null, 2)}\n`)
}

export const writeBenchResult = (
	result: BenchResult,
	outPath: string | undefined,
): void => {
	if (!outPath) return
	writeJsonFile(outPath, result)
}

export const makeBenchResult = (args: {
	bench: string
	metric: string
	stats: BenchStats
	metrics: Record<string, number>
	config: Record<string, string | number | boolean>
}): BenchResult => {
	let commit: string | null = null
	try {
		const git = spawnSync("git", ["rev-parse", "HEAD"], {
			encoding: "utf8",
		})
		if (git.status === 0) {
			const value = git.stdout.trim()
			commit = value.length > 0 ? value : null
		}
	} catch {
		commit = null
	}
	return {
		bench: args.bench,
		metric: args.metric,
		medianMs: args.stats.medianMs,
		madMs: args.stats.madMs,
		meanMs: args.stats.meanMs,
		bestMs: args.stats.bestMs,
		worstMs: args.stats.worstMs,
		samples: args.stats.samples,
		metrics: args.metrics,
		config: args.config,
		commit,
		timestamp: new Date().toISOString(),
		platform: `${os.platform()}/${os.arch()}`,
		bunVersion: process.versions.bun ?? "unknown",
	}
}
