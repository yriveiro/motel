import { spawnSync } from "node:child_process"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import type { MetricComparison, VerdictKind } from "./compare.ts"
import { compareSamples } from "./compare.ts"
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
const minSamples = 3
const gitTimeoutMs = 120_000
const benchTimeoutMsDefault = 900_000

type Expectation = "faster" | "slower" | "no-regression"

type Outcome = {
	readonly exitCode: number
	readonly met: boolean
	readonly headline: string
}

const fmt = (value: number, digits = 1) => value.toFixed(digits)
const signed = (value: number, digits = 1) =>
	`${value >= 0 ? "+" : ""}${value.toFixed(digits)}`

const git = (args: readonly string[], cwd: string) =>
	spawnSync("git", [...args], { cwd, encoding: "utf8", timeout: gitTimeoutMs })

const resolveRef = (ref: string): string => {
	const proc = git(["rev-parse", "--verify", `${ref}^{commit}`], repoRoot)
	const sha = proc.stdout?.trim()
	if (proc.status !== 0 || !sha) {
		throw new Error(`Cannot resolve git ref "${ref}" to a commit`)
	}
	return sha
}

const overlayHarness = (worktreeDir: string) => {
	const harnessDir = path.join(repoRoot, "bench")
	if (!fs.existsSync(harnessDir)) return
	const targetDir = path.join(worktreeDir, "bench")
	fs.mkdirSync(targetDir, { recursive: true })
	for (const entry of fs.readdirSync(harnessDir, { withFileTypes: true })) {
		if (entry.isFile() && entry.name.endsWith(".ts")) {
			fs.cpSync(
				path.join(harnessDir, entry.name),
				path.join(targetDir, entry.name),
			)
		}
	}
}

const ensureDeps = (worktreeDir: string) => {
	const target = path.join(worktreeDir, "node_modules")
	if (fs.existsSync(target)) return
	const shared = path.join(repoRoot, "node_modules")
	if (fs.existsSync(shared)) {
		fs.symlinkSync(shared, target, "dir")
		return
	}
	const proc = spawnSync(process.execPath, ["install", "--frozen-lockfile"], {
		cwd: worktreeDir,
		encoding: "utf8",
		timeout: benchTimeoutMsDefault,
	})
	if (proc.status !== 0) {
		throw new Error(
			`bun install failed in ${worktreeDir}\n${proc.stdout ?? ""}\n${proc.stderr ?? ""}`,
		)
	}
}

const expectationFor = (value: string | undefined): Expectation => {
	if (value === undefined) return "no-regression"
	if (value === "faster" || value === "slower" || value === "no-regression") {
		return value
	}
	throw new Error(
		`Unknown --expect "${value}" (want faster, slower, or no-regression)`,
	)
}

type BenchComparison = {
	readonly bench: string
	readonly metric: string
	readonly comparison: MetricComparison
}

const namesWithVerdict = (
	comparisons: readonly BenchComparison[],
	verdict: VerdictKind,
): readonly string[] =>
	comparisons
		.filter((entry) => entry.comparison.verdict === verdict)
		.map((entry) => entry.bench)

const evaluateNoRegression = (
	comparisons: readonly BenchComparison[],
): Outcome => {
	const inconclusive = namesWithVerdict(comparisons, "inconclusive")
	if (inconclusive.length > 0) {
		return {
			exitCode: 2,
			met: false,
			headline: `INCONCLUSIVE: ${inconclusive.join(", ")} cannot be told apart from noise at this sample size. Re-run, or accept the risk with an override.`,
		}
	}
	const regressions = comparisons.filter(
		(entry) => entry.comparison.verdict === "regression",
	)
	if (regressions.length > 0) {
		return {
			exitCode: 1,
			met: false,
			headline: `REGRESSION: ${regressions.map((e) => `${e.bench} ${signed(e.comparison.deltaPct)}%`).join(", ")} beyond threshold with separated MAD intervals.`,
		}
	}
	return { exitCode: 0, met: true, headline: "PASS: no proven regression." }
}

const evaluateFaster = (comparisons: readonly BenchComparison[]): Outcome => {
	const inconclusive = namesWithVerdict(comparisons, "inconclusive")
	if (inconclusive.length > 0) {
		return {
			exitCode: 2,
			met: false,
			headline: `NOT PROVEN (inconclusive): ${inconclusive.join(", ")} — MAD intervals overlap, so "faster" cannot be claimed from this data.`,
		}
	}
	const regressions = comparisons.filter(
		(entry) => entry.comparison.verdict === "regression",
	)
	if (regressions.length > 0) {
		return {
			exitCode: 1,
			met: false,
			headline: `SLOWER: ${regressions.map((e) => `${e.bench} ${signed(e.comparison.deltaPct)}%`).join(", ")} — the opposite of the claim.`,
		}
	}
	if (
		namesWithVerdict(comparisons, "improvement").length === comparisons.length
	) {
		return {
			exitCode: 0,
			met: true,
			headline:
				"PROVEN FASTER: every compared bench improved beyond threshold with separated MAD intervals.",
		}
	}
	const unchanged = namesWithVerdict(comparisons, "unchanged")
	return {
		exitCode: 1,
		met: false,
		headline: `NOT PROVEN: no beyond-threshold improvement on ${unchanged.join(", ") || "some benches"}.`,
	}
}

const evaluateSlower = (comparisons: readonly BenchComparison[]): Outcome => {
	const inconclusive = namesWithVerdict(comparisons, "inconclusive")
	if (inconclusive.length > 0) {
		return {
			exitCode: 2,
			met: false,
			headline: `INCONCLUSIVE: ${inconclusive.join(", ")} cannot be told apart from noise.`,
		}
	}
	const improvements = namesWithVerdict(comparisons, "improvement")
	if (improvements.length > 0) {
		return {
			exitCode: 1,
			met: false,
			headline: `FASTER, NOT SLOWER: ${improvements.join(", ")} improved — the opposite of the claim.`,
		}
	}
	if (
		namesWithVerdict(comparisons, "regression").length === comparisons.length
	) {
		return {
			exitCode: 0,
			met: true,
			headline:
				"PROVEN SLOWER: every compared bench regressed beyond threshold with separated MAD intervals.",
		}
	}
	return {
		exitCode: 1,
		met: false,
		headline: "NOT PROVEN: no beyond-threshold regression on every bench.",
	}
}

const evaluate = (args: {
	readonly comparisons: readonly BenchComparison[]
	readonly expect: Expectation
}): Outcome => {
	switch (args.expect) {
		case "faster":
			return evaluateFaster(args.comparisons)
		case "slower":
			return evaluateSlower(args.comparisons)
		case "no-regression":
			return evaluateNoRegression(args.comparisons)
	}
}

const renderSummary = (args: {
	readonly baseRef: string
	readonly baseSha: string
	readonly headRef: string
	readonly headSha: string
	readonly expect: Expectation
	readonly headline: string
	readonly comparisons: readonly BenchComparison[]
	readonly allowRegression: boolean
	readonly overridden: boolean
}): string => {
	const lines = [
		"## Performance A/B",
		"",
		`- Base: \`${args.baseRef}\` (\`${args.baseSha.slice(0, 7)}\`)`,
		`- Head: \`${args.headRef}\` (\`${args.headSha.slice(0, 7)}\`)`,
		`- Expectation: \`${args.expect}\``,
		`- Override (--allow-regression / perf-regression-allowed): ${args.allowRegression ? "yes" : "no"}`,
		"",
		"| Bench | Base median (MAD) | Head median (MAD) | Delta | Verdict |",
		"| --- | --- | --- | --- | --- |",
	]
	for (const entry of args.comparisons) {
		const c = entry.comparison
		lines.push(
			`| ${entry.bench} | ${fmt(c.baseMedianMs)}ms (±${fmt(c.baseMadMs)}) | ${fmt(c.headMedianMs)}ms (±${fmt(c.headMadMs)}) | ${signed(c.deltaPct)}% (${signed(c.deltaMs)}ms) | ${c.verdict} |`,
		)
	}
	lines.push("", `**${args.headline}**`)
	if (args.overridden) {
		lines.push(
			"",
			"Override applied: this result was allowed to land despite the verdict above. The accepting reviewer owns the regression; record why in the PR.",
		)
	}
	return `${lines.join("\n")}\n`
}

type AbArgs = {
	readonly baseRef: string
	readonly headRef: string
	readonly expect: Expectation
	readonly rounds: number
	readonly iterationsOverride: number | undefined
	readonly warmupsOverride: number | undefined
	readonly regressionPctOverride: number | undefined
	readonly timeoutMs: number
	readonly allowRegression: boolean
	readonly outPath: string | undefined
	readonly summaryOutPath: string | undefined
	readonly benches: readonly BenchDefinition[]
	readonly extra: readonly string[]
}

const parseAbArgs = (): AbArgs | undefined => {
	const baseRef = parseStringArg("--base")
	if (!baseRef) {
		console.error(
			"Usage: bun run bench:ab --base <ref> [--head <ref>] [--bench <name> ...] [--expect faster|slower|no-regression] [--rounds N] [--iterations N] [--warmups N] [--regression-pct N] [--allow-regression] [--out file.json] [--summary-out file.md]",
		)
		process.exitCode = 2
		return undefined
	}
	return {
		baseRef,
		headRef: parseStringArg("--head") ?? "HEAD",
		expect: expectationFor(parseStringArg("--expect")),
		rounds: parseNumberArg("--rounds", 3),
		iterationsOverride: parseStringArg("--iterations")
			? parseNumberArg("--iterations", 0)
			: undefined,
		warmupsOverride: parseStringArg("--warmups")
			? parseNumberArg("--warmups", 0)
			: undefined,
		regressionPctOverride: parseStringArg("--regression-pct")
			? parseNumberArg("--regression-pct", 0)
			: undefined,
		timeoutMs: parseNumberArg("--timeout-ms", benchTimeoutMsDefault),
		allowRegression: hasFlag("--allow-regression"),
		outPath: parseStringArg("--out"),
		summaryOutPath: parseStringArg("--summary-out"),
		benches: selectBenches({
			named: collectFlagValues("--bench"),
			includeAll: hasFlag("--include-cold-start"),
		}),
		extra: passthroughArgs(),
	}
}

type RefWorktrees = {
	readonly tmpRoot: string
	readonly baseDir: string
	readonly headDir: string
	readonly baseSha: string
	readonly headSha: string
}

const createRefWorktrees = (args: AbArgs): RefWorktrees => {
	const baseSha = resolveRef(args.baseRef)
	const headSha = resolveRef(args.headRef)
	const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "motel-bench-ab-"))
	const baseDir = path.join(tmpRoot, "base")
	const headDir = path.join(tmpRoot, "head")
	for (const [dir, sha, label] of [
		[baseDir, baseSha, "base"],
		[headDir, headSha, "head"],
	] as const) {
		const proc = git(["worktree", "add", "--detach", dir, sha], repoRoot)
		if (proc.status !== 0) {
			throw new Error(
				`git worktree add (${label}) failed\n${proc.stdout ?? ""}\n${proc.stderr ?? ""}`,
			)
		}
		overlayHarness(dir)
		ensureDeps(dir)
	}
	return { tmpRoot, baseDir, headDir, baseSha, headSha }
}

const removeRefWorktrees = (worktrees: RefWorktrees | undefined) => {
	if (!worktrees) return
	for (const dir of [worktrees.baseDir, worktrees.headDir]) {
		git(["worktree", "remove", "--force", dir], repoRoot)
	}
	fs.rmSync(worktrees.tmpRoot, { recursive: true, force: true })
}

type SampleBuckets = Readonly<
	Map<string, { readonly base: number[]; readonly head: number[] }>
>

type Side = "base" | "head"

const runSideOnce = (args: {
	readonly ab: AbArgs
	readonly worktrees: RefWorktrees
	readonly bench: BenchDefinition
	readonly side: Side
	readonly round: number
}): readonly number[] => {
	const { ab, worktrees, bench, side, round } = args
	const dir = side === "base" ? worktrees.baseDir : worktrees.headDir
	const result = runBenchScript({
		cwd: dir,
		scriptPath: path.join(dir, bench.script),
		benchName: bench.name,
		warmups: ab.warmupsOverride ?? bench.warmups,
		iterations: ab.iterationsOverride ?? bench.iterations,
		outJson: path.join(
			worktrees.tmpRoot,
			`${bench.name}-${side}-r${round}.json`,
		),
		extraArgs: [...bench.extraArgs, ...ab.extra],
		timeoutMs: ab.timeoutMs,
	})
	return result.samples
}

const collectSamples = (args: {
	readonly ab: AbArgs
	readonly worktrees: RefWorktrees
}): SampleBuckets => {
	const { ab, worktrees } = args
	const buckets = new Map<string, { base: number[]; head: number[] }>()
	for (const bench of ab.benches) {
		buckets.set(bench.name, { base: [], head: [] })
	}
	for (let round = 0; round < ab.rounds; round++) {
		const order: readonly Side[] =
			round % 2 === 0 ? ["base", "head"] : ["head", "base"]
		for (const bench of ab.benches) {
			const bucket = buckets.get(bench.name)
			if (!bucket) throw new Error(`internal: missing bucket ${bench.name}`)
			for (const side of order) {
				bucket[side].push(...runSideOnce({ ab, worktrees, bench, side, round }))
			}
		}
	}
	return buckets
}

const compareAll = (args: {
	readonly ab: AbArgs
	readonly buckets: SampleBuckets
}): readonly BenchComparison[] => {
	const comparisons: BenchComparison[] = []
	for (const bench of args.ab.benches) {
		const bucket = args.buckets.get(bench.name)
		if (!bucket) continue
		const comparison = compareSamples({
			base: bucket.base,
			head: bucket.head,
			config: {
				regressionPct: args.ab.regressionPctOverride ?? bench.regressionPct,
				absoluteFloorMs: bench.absoluteFloorMs,
				minSamples,
			},
		})
		comparisons.push({ bench: bench.name, metric: bench.metric, comparison })
		console.log(
			`${bench.name}: base ${fmt(comparison.baseMedianMs)}ms ±${fmt(comparison.baseMadMs)}ms (n=${comparison.baseSamples}) -> head ${fmt(comparison.headMedianMs)}ms ±${fmt(comparison.headMadMs)}ms (n=${comparison.headSamples}) | ${signed(comparison.deltaPct)}% (${signed(comparison.deltaMs)}ms) | ${comparison.verdict.toUpperCase()}`,
		)
		console.log(`  ${comparison.reason}`)
	}
	return comparisons
}

const main = () => {
	const ab = parseAbArgs()
	if (!ab) return

	const comparisons: BenchComparison[] = []
	const errors: string[] = []
	let worktrees: RefWorktrees | undefined
	let buckets: SampleBuckets = new Map()

	try {
		worktrees = createRefWorktrees(ab)
		console.log(
			`A/B: base ${ab.baseRef} (${worktrees.baseSha.slice(0, 7)}) vs head ${ab.headRef} (${worktrees.headSha.slice(0, 7)}), expectation=${ab.expect}, rounds=${ab.rounds}`,
		)
		buckets = collectSamples({ ab, worktrees })
		comparisons.push(...compareAll({ ab, buckets }))
	} catch (error) {
		errors.push(error instanceof Error ? error.message : String(error))
	} finally {
		removeRefWorktrees(worktrees)
	}

	const outcome: Outcome =
		errors.length > 0 || comparisons.length === 0
			? {
					exitCode: 2,
					met: false,
					headline:
						errors.length > 0
							? `ERROR: ${errors.join("; ")}`
							: "ERROR: no bench comparisons completed.",
				}
			: evaluate({ comparisons, expect: ab.expect })

	const overridden = ab.allowRegression && outcome.exitCode === 1
	if (overridden) {
		console.warn(
			"OVERRIDE: --allow-regression supplied. The verdict below failed, and this run is being allowed to pass. The accepting reviewer owns this regression.",
		)
	}
	console.log(`\n${outcome.headline}`)

	if (ab.summaryOutPath && comparisons.length > 0 && worktrees) {
		fs.mkdirSync(path.dirname(path.resolve(ab.summaryOutPath)), {
			recursive: true,
		})
		fs.writeFileSync(
			ab.summaryOutPath,
			renderSummary({
				baseRef: ab.baseRef,
				baseSha: worktrees.baseSha,
				headRef: ab.headRef,
				headSha: worktrees.headSha,
				expect: ab.expect,
				headline: outcome.headline,
				comparisons,
				allowRegression: ab.allowRegression,
				overridden,
			}),
		)
	}

	if (ab.outPath) {
		writeJsonFile(ab.outPath, {
			generatedAt: new Date().toISOString(),
			base: { ref: ab.baseRef, sha: worktrees?.baseSha },
			head: { ref: ab.headRef, sha: worktrees?.headSha },
			expect: ab.expect,
			allowRegression: ab.allowRegression,
			overridden,
			errors,
			outcome,
			benches: Object.fromEntries(
				comparisons.map((entry) => [entry.bench, entry]),
			),
		})
	}

	process.exitCode = overridden ? 0 : outcome.exitCode
}

main()
