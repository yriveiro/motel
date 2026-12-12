export type BenchDefinition = {
	readonly name: string
	readonly script: string
	readonly metric: string
	readonly gated: boolean
	readonly regressionPct: number
	readonly absoluteFloorMs: number
	readonly iterations: number
	readonly warmups: number
	readonly extraArgs: readonly string[]
}

export const BENCHES: readonly BenchDefinition[] = [
	{
		name: "ingest-traces",
		script: "bench/ingest-traces.ts",
		metric: "ingest_traces_ms",
		gated: true,
		regressionPct: 15,
		absoluteFloorMs: 20,
		iterations: 5,
		warmups: 1,
		extraArgs: [],
	},
	{
		name: "ingest-logs",
		script: "bench/ingest-logs.ts",
		metric: "ingest_logs_ms",
		gated: true,
		regressionPct: 15,
		absoluteFloorMs: 5,
		iterations: 5,
		warmups: 1,
		extraArgs: [],
	},
	{
		name: "search-spans",
		script: "bench/search-spans.ts",
		metric: "search_spans_ms",
		gated: true,
		regressionPct: 20,
		absoluteFloorMs: 1,
		iterations: 7,
		warmups: 1,
		extraArgs: [],
	},
	{
		name: "motel-cold-start",
		script: "bench/motel-cold-start.ts",
		metric: "motel_cold_start_ms",
		gated: false,
		regressionPct: 20,
		absoluteFloorMs: 25,
		iterations: 5,
		warmups: 1,
		extraArgs: [],
	},
]

export const benchByName = (name: string): BenchDefinition | undefined =>
	BENCHES.find((bench) => bench.name === name)

export const gatedBenches = (): readonly BenchDefinition[] =>
	BENCHES.filter((bench) => bench.gated)

export const selectBenches = (args: {
	readonly named: readonly string[]
	readonly includeAll: boolean
}): readonly BenchDefinition[] => {
	if (args.named.length > 0) {
		return args.named.map((name) => {
			const bench = benchByName(name)
			if (!bench) {
				throw new Error(
					`Unknown bench "${name}". Known: ${BENCHES.map((entry) => entry.name).join(", ")}`,
				)
			}
			return bench
		})
	}
	if (args.includeAll) return BENCHES
	return gatedBenches()
}
