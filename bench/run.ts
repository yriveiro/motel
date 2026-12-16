import { spawnSync } from "node:child_process"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import type { BenchResult } from "./lib.ts"
import {
	collectFlagValues,
	hasFlag,
	parseNumberArg,
	parseStringArg,
	passthroughArgs,
	runBenchScript,
	writeJsonFile,
} from "./lib.ts"
import type { BenchDefinition } from "./registry.ts"
import { selectBenches } from "./registry.ts"

const repoRoot = path.resolve(import.meta.dir, "..")

type BaselineFile = {
	readonly benches?: Readonly<Record<string, BenchResult>>
}

const loadBaseline = (
	baselinePath: string | undefined,
): Readonly<Record<string, BenchResult>> => {
	if (!baselinePath) return {}
	const parsed = JSON.parse(
		fs.readFileSync(baselinePath, "utf8"),
	) as BaselineFile
	return parsed.benches ?? {}
}

const runBenchInRepo = (args: {
	readonly bench: BenchDefinition
	readonly warmups: number
	readonly iterations: number
	readonly timeoutMs: number
	readonly extra: readonly string[]
	readonly outJson: string
}): BenchResult => {
	const { bench } = args
	console.log(
		`\n== ${bench.name} (${args.warmups} warmup, ${args.iterations} measured) ==`,
	)
	return runBenchScript({
		cwd: repoRoot,
		scriptPath: path.join(repoRoot, bench.script),
		benchName: bench.name,
		warmups: args.warmups,
		iterations: args.iterations,
		outJson: args.outJson,
		extraArgs: [...bench.extraArgs, ...args.extra],
		timeoutMs: args.timeoutMs,
	})
}

const resolveHeadCommit = (): string | null => {
	const proc = spawnSync("git", ["rev-parse", "HEAD"], {
		cwd: repoRoot,
		encoding: "utf8",
	})
	return proc.status === 0 ? proc.stdout.trim() : null
}

type RunArgs = {
	readonly iterationsOverride: number | undefined
	readonly warmupsOverride: number | undefined
	readonly timeoutMs: number
	readonly outPath: string | undefined
	readonly writeBaselinePath: string | undefined
	readonly baseline: Readonly<Record<string, BenchResult>>
	readonly extra: readonly string[]
	readonly benches: readonly BenchDefinition[]
}

const parseRunArgs = (): RunArgs => ({
	iterationsOverride: parseStringArg("--iterations")
		? parseNumberArg("--iterations", 0)
		: undefined,
	warmupsOverride: parseStringArg("--warmups")
		? parseNumberArg("--warmups", 0)
		: undefined,
	timeoutMs: parseNumberArg("--timeout-ms", 900_000),
	outPath: parseStringArg("--out"),
	writeBaselinePath: parseStringArg("--write-baseline"),
	baseline: loadBaseline(parseStringArg("--baseline")),
	extra: passthroughArgs(),
	benches: selectBenches({
		named: collectFlagValues("--bench"),
		includeAll: hasFlag("--include-cold-start"),
	}),
})

const baselineNoteFor = (args: {
	readonly baseline: Readonly<Record<string, BenchResult>>
	readonly benchName: string
	readonly medianMs: number
}): string => {
	const baselineResult = args.baseline[args.benchName]
	if (!baselineResult) return ""
	const pct =
		((args.medianMs - baselineResult.medianMs) / baselineResult.medianMs) * 100
	return ` | vs baseline ${pct.toFixed(1)}% (report only)`
}

const runAllBenches = (
	args: RunArgs,
): {
	readonly results: Record<string, BenchResult>
	readonly failures: readonly string[]
} => {
	const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-bench-run-"))
	const results: Record<string, BenchResult> = {}
	const failures: string[] = []
	try {
		for (const bench of args.benches) {
			try {
				const result = runBenchInRepo({
					bench,
					warmups: args.warmupsOverride ?? bench.warmups,
					iterations: args.iterationsOverride ?? bench.iterations,
					timeoutMs: args.timeoutMs,
					extra: args.extra,
					outJson: path.join(tmpDir, `${bench.name}.json`),
				})
				results[bench.name] = result
				const note = baselineNoteFor({
					baseline: args.baseline,
					benchName: bench.name,
					medianMs: result.medianMs,
				})
				console.log(
					`${bench.name}: median ${result.medianMs.toFixed(1)}ms mad ${result.madMs.toFixed(1)}ms n=${result.samples.length}${note}`,
				)
			} catch (error) {
				failures.push(error instanceof Error ? error.message : String(error))
			}
		}
	} finally {
		fs.rmSync(tmpDir, { recursive: true, force: true })
	}
	return { results, failures }
}

const main = () => {
	const args = parseRunArgs()
	const { results, failures } = runAllBenches(args)

	const aggregate = {
		generatedAt: new Date().toISOString(),
		commit: resolveHeadCommit(),
		platform: `${os.platform()}/${os.arch()}`,
		bunVersion: process.versions.bun ?? "unknown",
		benches: results,
	}

	for (const target of [args.outPath, args.writeBaselinePath]) {
		if (!target) continue
		writeJsonFile(target, aggregate)
		console.log(`\nWrote ${target}`)
	}

	if (failures.length > 0) {
		console.error(
			`\nBench failures:\n${failures.map((f) => `- ${f}`).join("\n")}`,
		)
		process.exitCode = 1
	}
}

main()
