export type TraceTab = "waterfall" | "logs"

export const tabFromSearchParams = (params: URLSearchParams): TraceTab =>
	params.get("tab") === "logs" || params.get("log") ? "logs" : "waterfall"

export const selectSpanParams = (
	params: URLSearchParams,
	spanId: string | null,
	activeTab: TraceTab,
): URLSearchParams => {
	const next = new URLSearchParams(params)
	if (spanId) next.set("span", spanId)
	else next.delete("span")
	next.delete("log")
	if (activeTab === "logs") next.set("tab", "logs")
	else next.delete("tab")
	return next
}
