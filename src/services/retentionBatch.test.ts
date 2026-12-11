import { describe, expect, test } from "bun:test"
import { takeTracesBySpanBudget } from "./retentionBatch.js"

describe("takeTracesBySpanBudget", () => {
	const trace = (index: number, span_count: number) => ({
		trace_id: `trace-${index}`,
		span_count,
	})

	test("stops before a trace would exceed the span budget", () => {
		const taken = takeTracesBySpanBudget(
			[trace(0, 600), trace(1, 600), trace(2, 10)],
			1_000,
		)
		expect(taken).toEqual(["trace-0"])
	})

	test("takes the first trace whole even when it exceeds the budget", () => {
		const taken = takeTracesBySpanBudget([trace(0, 5_000), trace(1, 10)], 1_000)
		expect(taken).toEqual(["trace-0"])
	})

	test("fills several small traces up to the budget", () => {
		const taken = takeTracesBySpanBudget(
			[trace(0, 300), trace(1, 300), trace(2, 300), trace(3, 300)],
			1_000,
		)
		expect(taken).toEqual(["trace-0", "trace-1", "trace-2"])
	})
})
