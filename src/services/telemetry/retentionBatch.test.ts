import { describe, expect, test } from "bun:test"
import {
	planSizeBatch,
	takeTracesBySpanBudget,
} from "./retentionBatch.js"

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

describe("planSizeBatch", () => {
	test("anchors the log cutoff at the newest evicted trace", () => {
		const plan = planSizeBatch(
			[
				{ trace_id: "trace-0", span_count: 1, started_at_ms: 100 },
				{ trace_id: "trace-1", span_count: 1, started_at_ms: 200 },
			],
			1_000,
		)
		expect(plan.traceIds).toEqual(["trace-0", "trace-1"])
		expect(plan.logCutoffMs).toBe(200)
	})

	test("lets logs go when no trace is evictable", () => {
		expect(planSizeBatch([], 1_000)).toEqual({
			traceIds: [],
			logCutoffMs: Number.MAX_SAFE_INTEGER,
		})
	})
})
