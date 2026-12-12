import { expect, test } from "bun:test"
import { Schema } from "effect"
import { QueryRpcs } from "./services/queryRpcs.ts"

const rpcByTag = (tag: string) => {
	const rpc = QueryRpcs.requests.get(tag)
	if (!rpc) throw new Error(`missing rpc ${tag}`)
	return rpc
}

const allUndefinedSamples: ReadonlyArray<readonly [string, unknown]> = [
	["listRecentTraces", { serviceName: null, options: undefined }],
	[
		"listTraceSummaries",
		{ serviceName: "svc", options: { lookbackMinutes: undefined } },
	],
	[
		"searchTraces",
		{
			input: {
				serviceName: undefined,
				operation: undefined,
				status: undefined,
				minDurationMs: undefined,
				attributeFilters: undefined,
				attributeContainsFilters: undefined,
				aiText: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
				cursorStartedAtMs: undefined,
				cursorTraceId: undefined,
			},
		},
	],
	[
		"searchTraceSummaries",
		{ input: { serviceName: undefined, aiText: undefined } },
	],
	[
		"traceStats",
		{
			input: {
				groupBy: "service",
				agg: "count",
				serviceName: undefined,
				operation: undefined,
				status: undefined,
				minDurationMs: undefined,
				attributeFilters: undefined,
				attributeContainsFilters: undefined,
				aiText: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
				cursorStartedAtMs: undefined,
				cursorTraceId: undefined,
			},
		},
	],
	["getTrace", { traceId: "abc" }],
	["getSpan", { spanId: "def" }],
	["listTraceSpans", { traceId: "abc" }],
	[
		"searchSpans",
		{
			input: {
				serviceName: undefined,
				traceId: undefined,
				operation: undefined,
				parentOperation: undefined,
				status: undefined,
				minDurationMs: undefined,
				sort: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
				attributeFilters: undefined,
				attributeContainsFilters: undefined,
			},
		},
	],
	[
		"searchLogs",
		{
			input: {
				serviceName: undefined,
				severity: undefined,
				traceId: undefined,
				spanId: undefined,
				body: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
				cursorTimestampMs: undefined,
				cursorId: undefined,
				attributeFilters: undefined,
				attributeContainsFilters: undefined,
			},
		},
	],
	[
		"logStats",
		{
			input: {
				groupBy: "service",
				agg: "count",
				serviceName: undefined,
				severity: undefined,
				traceId: undefined,
				spanId: undefined,
				body: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
				cursorTimestampMs: undefined,
				cursorId: undefined,
				attributeFilters: undefined,
				attributeContainsFilters: undefined,
			},
		},
	],
	[
		"listFacets",
		{
			input: {
				type: "traces",
				field: "service.name",
				serviceName: undefined,
				key: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
			},
		},
	],
	["listRecentLogs", { serviceName: "svc" }],
	["listTraceLogs", { traceId: "abc" }],
	[
		"searchAiCalls",
		{
			input: {
				service: undefined,
				traceId: undefined,
				sessionId: undefined,
				functionId: undefined,
				provider: undefined,
				model: undefined,
				operation: undefined,
				status: undefined,
				minDurationMs: undefined,
				text: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
			},
		},
	],
	["getAiCall", { spanId: "def" }],
	[
		"aiCallStats",
		{
			input: {
				groupBy: "provider",
				agg: "count",
				service: undefined,
				traceId: undefined,
				sessionId: undefined,
				functionId: undefined,
				provider: undefined,
				model: undefined,
				operation: undefined,
				status: undefined,
				minDurationMs: undefined,
				text: undefined,
				lookbackMinutes: undefined,
				limit: undefined,
			},
		},
	],
]

test("payload schemas accept explicit undefined for every optional field", () => {
	for (const [tag, sample] of allUndefinedSamples) {
		const schema = rpcByTag(tag).payloadSchema
		expect(() => Schema.decodeUnknownSync(schema)(sample)).not.toThrow()
		const roundTripped = Schema.decodeUnknownSync(schema)(
			Schema.encodeSync(schema)(sample as never),
		)
		expect(roundTripped).toBeDefined()
	}
})

test("payload encode/decode retains defined marker values", () => {
	const spans = rpcByTag("searchSpans").payloadSchema
	const spansDecoded = Schema.decodeUnknownSync(spans)({
		input: { lookbackMinutes: 42 },
	})
	expect(spansDecoded).toEqual({ input: { lookbackMinutes: 42 } })
	const spansRoundTripped = Schema.decodeUnknownSync(spans)(
		Schema.encodeSync(spans)({ input: { lookbackMinutes: 42 } }),
	)
	expect(spansRoundTripped).toEqual({ input: { lookbackMinutes: 42 } })

	const facets = rpcByTag("listFacets").payloadSchema
	const facetsDecoded = Schema.decodeUnknownSync(facets)({
		input: { type: "traces", field: "service.name", key: "k" },
	})
	expect(facetsDecoded).toEqual({
		input: { type: "traces", field: "service.name", key: "k" },
	})
	const facetsRoundTripped = Schema.decodeUnknownSync(facets)(
		Schema.encodeSync(facets)({
			input: { type: "traces", field: "service.name", key: "k" },
		}),
	)
	expect(facetsRoundTripped).toEqual({
		input: { type: "traces", field: "service.name", key: "k" },
	})
})
