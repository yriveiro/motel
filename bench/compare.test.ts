import { describe, expect, it } from "bun:test"
import type { CompareConfig } from "./compare.ts"
import { compareSamples } from "./compare.ts"

const config: CompareConfig = {
	regressionPct: 15,
	absoluteFloorMs: 20,
	minSamples: 3,
}

const stable = (center: number): readonly number[] => [
	center - 2,
	center - 1,
	center,
	center + 1,
	center + 2,
]

describe("compareSamples", () => {
	it("proves a regression when delta clears both thresholds and MAD intervals separate", () => {
		const result = compareSamples({
			base: stable(100),
			head: stable(140),
			config,
		})
		expect(result.verdict).toBe("regression")
		expect(result.deltaPct).toBeCloseTo(40)
		expect(result.deltaMs).toBeCloseTo(40)
	})

	it("proves an improvement when head is faster with separated MAD intervals", () => {
		const result = compareSamples({
			base: stable(200),
			head: stable(120),
			config,
		})
		expect(result.verdict).toBe("improvement")
		expect(result.deltaPct).toBeCloseTo(-40)
	})

	it("reports unchanged when the percentage clears but the absolute floor does not", () => {
		const result = compareSamples({
			base: [3.4, 3.6, 3.5, 3.7, 3.5],
			head: [4.4, 4.6, 4.5, 4.7, 4.5],
			config: { regressionPct: 15, absoluteFloorMs: 5, minSamples: 3 },
		})
		expect(result.verdict).toBe("unchanged")
	})

	it("reports unchanged for small deltas inside the percentage threshold", () => {
		const result = compareSamples({
			base: stable(100),
			head: stable(103),
			config,
		})
		expect(result.verdict).toBe("unchanged")
	})

	it("reports inconclusive when the delta clears thresholds but MAD intervals overlap", () => {
		const result = compareSamples({
			base: [60, 80, 100, 120, 140],
			head: [85, 105, 125, 145, 165],
			config,
		})
		expect(result.verdict).toBe("inconclusive")
	})

	it("reports inconclusive below the minimum sample count", () => {
		const result = compareSamples({
			base: [100, 101],
			head: [200, 201],
			config,
		})
		expect(result.verdict).toBe("inconclusive")
		expect(result.reason).toContain("insufficient samples")
	})

	it("proves a change with zero MAD when medians differ beyond thresholds", () => {
		const result = compareSamples({
			base: [100, 100, 100],
			head: [130, 130, 130],
			config,
		})
		expect(result.verdict).toBe("regression")
	})
})
