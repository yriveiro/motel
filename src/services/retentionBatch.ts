export interface TraceSpanCount {
	readonly trace_id: string
	readonly span_count: number
}

export interface TraceAge extends TraceSpanCount {
	readonly started_at_ms: number
}

export interface SizeBatch {
	readonly traceIds: ReadonlyArray<string>
	readonly logCutoffMs: number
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

/**
 * Plans one size pass: the trace batch plus the newest start time in it.
 * Logs newer than that frontier survive while older traces remain. With no
 * trace to anchor the frontier, every log is eligible because nothing older
 * is left to protect.
 */
export const planSizeBatch = (
	rows: ReadonlyArray<TraceAge>,
	spanBudget: number,
): SizeBatch => {
	const traceIds = takeTracesBySpanBudget(rows, spanBudget)
	const taken = new Set(traceIds)
	const takenRows = rows.filter((row) => taken.has(row.trace_id))
	return {
		traceIds,
		logCutoffMs:
			takenRows.length > 0
				? Math.max(...takenRows.map((row) => row.started_at_ms))
				: Number.MAX_SAFE_INTEGER,
	}
}
