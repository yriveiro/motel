import { describe, expect, it } from "bun:test"
import type { LogItem, TraceSummaryItem } from "./domain.js"
import { parseTraceId } from "./domain.js"
import {
	logCursorArgs,
	paginateLogs,
	paginateSummaries,
	traceCursorArgs,
} from "./httpListPolicy.js"

const trace = (traceId: string, startedAt: number): TraceSummaryItem => ({
	traceId: parseTraceId(traceId),
	serviceName: "api",
	rootOperationName: `GET /${traceId}`,
	startedAt: new Date(startedAt),
	isRunning: false,
	durationMs: 2,
	spanCount: 1,
	errorCount: 0,
	warnings: [],
})

describe("HTTP list policy", () => {
	it("emits a structured trace cursor and maps it to store args", () => {
		const page = paginateSummaries(
			[trace("trace-1", 1000), trace("trace-2", 900)],
			{
				limit: 1,
				lookbackMinutes: 60,
			},
		)

		expect(page.meta.truncated).toBe(true)
		expect(page.meta.nextCursor).toEqual({
			kind: "trace",
			startedAt: 1000,
			id: "trace-1",
		})
		expect(traceCursorArgs(page.meta.nextCursor)).toEqual({
			cursorStartedAtMs: 1000,
			cursorTraceId: "trace-1",
		})
	})

	it("formats log page metadata and emits a structured cursor", () => {
		const logs: readonly LogItem[] = [
			{
				id: "12",
				timestamp: new Date(1200),
				serviceName: "api",
				severityText: "INFO",
				body: "ready",
				traceId: null,
				spanId: null,
				scopeName: null,
				attributes: {},
			},
		]

		const page = paginateLogs(logs, { limit: 10, lookbackMinutes: 120 })

		expect(page.meta).toMatchObject({
			limit: 10,
			lookback: "2h",
			returned: 1,
			truncated: false,
		})
		expect(page.meta.nextCursor).toEqual({
			kind: "log",
			timestamp: 1200,
			id: "12",
		})
		expect(logCursorArgs(page.meta.nextCursor)).toEqual({
			cursorTimestampMs: 1200,
			cursorId: "12",
		})
	})

	it("reports an undefined lookback as all for ID-scoped fetches", () => {
		const page = paginateLogs([], { limit: 10, lookbackMinutes: undefined })

		expect(page.meta.lookback).toBe("all")
	})
})
