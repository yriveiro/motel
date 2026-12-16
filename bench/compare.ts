import { mad, median } from "./lib.ts"

export type CompareConfig = {
	readonly regressionPct: number
	readonly absoluteFloorMs: number
	readonly minSamples: number
}

export type VerdictKind =
	| "regression"
	| "improvement"
	| "unchanged"
	| "inconclusive"

export type MetricComparison = {
	readonly verdict: VerdictKind
	readonly baseMedianMs: number
	readonly headMedianMs: number
	readonly baseMadMs: number
	readonly headMadMs: number
	readonly deltaMs: number
	readonly deltaPct: number
	readonly baseSamples: number
	readonly headSamples: number
	readonly reason: string
}

const fmt = (value: number) => value.toFixed(1)

type CommonFields = Omit<MetricComparison, "verdict" | "reason">

const provenComparison = (args: {
	readonly common: CommonFields
	readonly config: CompareConfig
}): MetricComparison | null => {
	const { common, config } = args
	const thresholdNote = `clears ${fmt(config.regressionPct)}% / ${fmt(config.absoluteFloorMs)}ms floor`
	if (
		common.deltaMs > 0 &&
		common.headMedianMs - common.headMadMs >
			common.baseMedianMs + common.baseMadMs
	) {
		return {
			...common,
			verdict: "regression",
			reason: `head median ${fmt(common.headMedianMs)}ms ± ${fmt(common.headMadMs)}ms sits above base ${fmt(common.baseMedianMs)}ms ± ${fmt(common.baseMadMs)}ms with no MAD overlap; delta ${fmt(common.deltaPct)}% ${thresholdNote}`,
		}
	}
	if (
		common.deltaMs < 0 &&
		common.headMedianMs + common.headMadMs <
			common.baseMedianMs - common.baseMadMs
	) {
		return {
			...common,
			verdict: "improvement",
			reason: `head median ${fmt(common.headMedianMs)}ms ± ${fmt(common.headMadMs)}ms sits below base ${fmt(common.baseMedianMs)}ms ± ${fmt(common.baseMadMs)}ms with no MAD overlap; delta ${fmt(common.deltaPct)}% ${thresholdNote}`,
		}
	}
	return null
}

const centerOf = (values: readonly number[]) =>
	values.length > 0 ? median(values) : 0

const spreadOf = (values: readonly number[]) =>
	values.length > 0 ? mad(values) : 0

const deltaPctFor = (baseMedianMs: number, deltaMs: number): number => {
	if (baseMedianMs !== 0) return (deltaMs / baseMedianMs) * 100
	return deltaMs === 0 ? 0 : Number.POSITIVE_INFINITY
}

const commonFieldsFor = (args: {
	readonly base: readonly number[]
	readonly head: readonly number[]
}): CommonFields => {
	const baseMedianMs = centerOf(args.base)
	const headMedianMs = centerOf(args.head)
	const deltaMs = headMedianMs - baseMedianMs
	return {
		baseMedianMs,
		headMedianMs,
		baseMadMs: spreadOf(args.base),
		headMadMs: spreadOf(args.head),
		deltaMs,
		deltaPct: deltaPctFor(baseMedianMs, deltaMs),
		baseSamples: args.base.length,
		headSamples: args.head.length,
	}
}

export const compareSamples = (args: {
	readonly base: readonly number[]
	readonly head: readonly number[]
	readonly config: CompareConfig
}): MetricComparison => {
	const { base, head, config } = args
	const common = commonFieldsFor({ base, head })
	const {
		baseMedianMs,
		baseMadMs,
		headMedianMs,
		headMadMs,
		deltaMs,
		deltaPct,
	} = common

	if (base.length < config.minSamples || head.length < config.minSamples) {
		return {
			...common,
			verdict: "inconclusive",
			reason: `insufficient samples (base n=${base.length}, head n=${head.length}, need >= ${config.minSamples} per side)`,
		}
	}

	if (
		Math.abs(deltaPct) <= config.regressionPct ||
		Math.abs(deltaMs) <= config.absoluteFloorMs
	) {
		return {
			...common,
			verdict: "unchanged",
			reason: `delta ${deltaPct >= 0 ? "+" : ""}${fmt(deltaPct)}% (${deltaMs >= 0 ? "+" : ""}${fmt(deltaMs)}ms) does not clear both thresholds (${fmt(config.regressionPct)}% and ${fmt(config.absoluteFloorMs)}ms floor)`,
		}
	}

	const proven = provenComparison({ common, config })
	if (proven) return proven

	return {
		...common,
		verdict: "inconclusive",
		reason: `delta ${fmt(deltaPct)}% (${fmt(deltaMs)}ms) clears thresholds but MAD intervals overlap (base ${fmt(baseMedianMs)}ms ± ${fmt(baseMadMs)}ms, head ${fmt(headMedianMs)}ms ± ${fmt(headMadMs)}ms); noise too high at this sample size`,
	}
}
