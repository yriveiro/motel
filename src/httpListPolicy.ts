import type { LogItem, TraceSummaryItem } from "./domain.js"

type CursorShape =
	| { readonly kind: "trace"; readonly startedAt: number; readonly id: string }
	| { readonly kind: "log"; readonly timestamp: number; readonly id: string }

export const requestUrl = (
	request: { readonly url: string },
	baseUrl: string,
) => new URL(request.url, baseUrl)

export const traceCursorArgs = (cursor: CursorShape | null) =>
	cursor?.kind === "trace"
		? { cursorStartedAtMs: cursor.startedAt, cursorTraceId: cursor.id }
		: {}

export const logCursorArgs = (cursor: CursorShape | null) =>
	cursor?.kind === "log"
		? { cursorTimestampMs: cursor.timestamp, cursorId: cursor.id }
		: {}

const formatLookback = (minutes: number) => {
	if (minutes % 1440 === 0) return `${minutes / 1440}d`
	if (minutes % 60 === 0) return `${minutes / 60}h`
	return `${minutes}m`
}

export const listMeta = (input: {
	readonly limit: number
	readonly lookbackMinutes: number
	readonly returned: number
	readonly truncated: boolean
	readonly nextCursor: CursorShape | null
}) => ({
	limit: input.limit,
	lookback: formatLookback(input.lookbackMinutes),
	returned: input.returned,
	truncated: input.truncated,
	nextCursor: input.nextCursor,
})

export const paginateSummaries = (
	summaries: readonly TraceSummaryItem[],
	options: { readonly limit: number; readonly lookbackMinutes: number },
) => {
	const page = summaries.slice(0, options.limit)
	const last = page.at(-1)
	return {
		data: page,
		meta: listMeta({
			limit: options.limit,
			lookbackMinutes: options.lookbackMinutes,
			returned: page.length,
			truncated: summaries.length > page.length,
			nextCursor: last
				? {
						kind: "trace",
						startedAt: last.startedAt.getTime(),
						id: last.traceId,
					}
				: null,
		}),
	}
}

export const paginateLogs = (
	logs: readonly LogItem[],
	options: { readonly limit: number; readonly lookbackMinutes: number },
) => {
	const page = logs.slice(0, options.limit)
	const last = page.at(-1)
	return {
		data: page,
		meta: listMeta({
			limit: options.limit,
			lookbackMinutes: options.lookbackMinutes,
			returned: page.length,
			truncated: logs.length > page.length,
			nextCursor: last
				? {
						kind: "log",
						timestamp: last.timestamp.getTime(),
						id: last.id,
					}
				: null,
		}),
	}
}
