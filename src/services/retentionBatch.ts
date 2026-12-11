export interface TraceSpanCount {
	readonly trace_id: string
	readonly span_count: number
}

/**
 * Picks the oldest traces a size-eviction pass may delete. The batch stops
 * before a trace would push the span count past the budget, so one pass
 * cannot hold the writer lock for an unbounded number of spans. The first
 * trace is always taken whole: a single trace larger than the budget must
 * still be evictable.
 */
export const takeTracesBySpanBudget = (
	rows: ReadonlyArray<TraceSpanCount>,
	spanBudget: number,
): ReadonlyArray<string> => {
	const taken: string[] = []
	let spans = 0
	for (const row of rows) {
		if (taken.length > 0 && spans + row.span_count > spanBudget) break
		taken.push(row.trace_id)
		spans += row.span_count
	}
	return taken
}
