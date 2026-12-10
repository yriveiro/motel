import { expect, it } from "bun:test"
import { QueryRpcs } from "./queryRpc.js"

const READER_RPCS = [
	"aiCallStats",
	"getAiCall",
	"getSpan",
	"getTrace",
	"listFacets",
	"listRecentLogs",
	"listRecentTraces",
	"listServices",
	"listTraceLogs",
	"listTraceSpans",
	"listTraceSummaries",
	"logStats",
	"searchAiCalls",
	"searchLogs",
	"searchSpans",
	"searchTraceSummaries",
	"searchTraces",
	"traceStats",
]

it("exposes one RPC per reader method", () => {
	expect([...QueryRpcs.requests.keys()].sort()).toEqual(READER_RPCS)
})
