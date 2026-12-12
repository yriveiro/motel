import { useAtomRefresh, useAtomValue } from "@effect/atom-react"
import type { LogItem, TraceItem } from "@motel/domain"
import { AsyncResult } from "effect/reactivity"
import { memo, useEffect, useMemo, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router-dom"
import { parseTraceId } from "../../../src/domain.js"

import { defaultLookback, MotelClient, queryRetention } from "../api"
import { LogTable } from "../components/LogTable"
import { SpanDetailPanel } from "../components/SpanDetail"
import {
	EmptyState,
	LiveBadge,
	LoadingState,
	PageContainer,
	RefreshButton,
	TabButton,
} from "../components/shared"
import { Waterfall } from "../components/Waterfall"
import { formatDuration, formatTimestamp, serviceColor } from "../format"
import { useLivePolling } from "../useLivePolling"

export function TraceDetailPage() {
	const { traceId: rawTraceId = "" } = useParams<{ traceId: string }>()
	const traceId = parseTraceId(rawTraceId)

	const traceAtom = useMemo(
		() =>
			MotelClient.query("telemetry", "trace", {
				...queryRetention,
				params: { traceId },
			}),
		[traceId],
	)
	const logsAtom = useMemo(
		() =>
			MotelClient.query("telemetry", "traceLogs", {
				...queryRetention,
				params: { traceId },
				query: { limit: 200, lookback: defaultLookback },
			}),
		[traceId],
	)

	const traceResult = useAtomValue(traceAtom)
	const logsResult = useAtomValue(logsAtom)
	const refreshLogs = useAtomRefresh(logsAtom)

	const found = AsyncResult.isSuccess(traceResult)
	const trace = found ? traceResult.value.data : null
	const logs = AsyncResult.isSuccess(logsResult) ? logsResult.value.data : []

	// Poll while the trace is missing or growing. spanCount is the fingerprint:
	// a change means new spans arrived. See useLivePolling for the policy.
	const isLive = useLivePolling({
		atom: traceAtom,
		fingerprint: trace ? trace.spanCount : -1,
		running: trace ? trace.isRunning : false,
		pending: !found,
		onRefresh: refreshLogs,
	})

	if (!traceId) return <EmptyState title="No trace ID" />

	if (!trace) {
		// Not found yet (opened from a permalink before any spans arrived) or still
		// loading. The live poll keeps running, so the trace fills in once spans
		// land instead of showing a terminal error.
		if (AsyncResult.isFailure(traceResult)) {
			return <WaitingForTrace traceId={traceId} isLive={isLive} />
		}
		return <LoadingState message="Loading trace..." />
	}

	return (
		<TraceContent
			trace={trace}
			logs={logs}
			isLive={isLive}
			traceAtom={traceAtom}
			fingerprint={trace.spanCount}
			logsFingerprint={logs.length}
		/>
	)
}

function WaitingForTrace({
	traceId,
	isLive,
}: {
	traceId: string
	isLive: boolean
}) {
	return (
		<div className="flex flex-col h-full">
			<PageContainer className="pt-4 pb-3 border-b border-white/5">
				<Link
					to="/traces"
					className="text-sm text-zinc-500 no-underline hover:text-zinc-300"
				>
					&larr; Traces
				</Link>
				<div className="flex items-center gap-3 mt-1.5">
					<h1
						className="text-base font-semibold text-zinc-100 truncate"
						title={traceId}
					>
						{traceId}
					</h1>
					{isLive && <LiveBadge pulse />}
				</div>
			</PageContainer>
			<EmptyState
				title="Waiting for spans…"
				description="No spans have arrived for this trace yet. This page updates automatically."
			/>
		</div>
	)
}

interface TraceContentProps {
	trace: TraceItem
	logs: ReadonlyArray<LogItem>
	isLive: boolean
	traceAtom: Parameters<typeof RefreshButton>[0]["atom"]
	fingerprint: number
	logsFingerprint: number
}

// Each poll produces a fresh result object, so skip re-rendering the heavy,
// virtualised waterfall when the underlying data is unchanged. Selection and
// tab are internal state, so they still re-render normally.
const TraceContent = memo(
	function TraceContent({ trace, logs, isLive, traceAtom }: TraceContentProps) {
		const [searchParams, setSearchParams] = useSearchParams()
		const spanParam = searchParams.get("span")
		const logParam = searchParams.get("log")
		const tabParam = searchParams.get("tab")

		const [selectedSpanId, setSelectedSpanId] = useState<string | null>(
			spanParam,
		)
		const [activeTab, setActiveTab] = useState<"waterfall" | "logs">(
			tabParam === "logs" || logParam ? "logs" : "waterfall",
		)

		useEffect(() => {
			setSelectedSpanId(spanParam)
		}, [spanParam])
		useEffect(() => {
			setActiveTab(tabParam === "logs" || logParam ? "logs" : "waterfall")
		}, [tabParam, logParam])

		const selectSpan = (spanId: string | null) => {
			setSelectedSpanId(spanId)
			const next = new URLSearchParams(searchParams)
			if (spanId) next.set("span", spanId)
			else next.delete("span")
			next.delete("log")
			if (activeTab === "logs") next.set("tab", "logs")
			else next.delete("tab")
			setSearchParams(next, { replace: true })
		}

		const selectTab = (tab: "waterfall" | "logs") => {
			setActiveTab(tab)
			const next = new URLSearchParams(searchParams)
			if (tab === "logs") next.set("tab", "logs")
			else next.delete("tab")
			if (tab === "waterfall") next.delete("log")
			setSearchParams(next, { replace: true })
		}

		const openLogDetail = (log: LogItem) => {
			if (log.spanId) setSelectedSpanId(log.spanId)
			setActiveTab("logs")
			const next = new URLSearchParams(searchParams)
			next.set("tab", "logs")
			next.set("log", log.id)
			if (log.spanId) next.set("span", log.spanId)
			setSearchParams(next, { replace: true })
		}

		const closeLogDetail = () => {
			const next = new URLSearchParams(searchParams)
			next.delete("log")
			setSearchParams(next, { replace: true })
		}

		const selectedSpan = selectedSpanId
			? (trace.spans.find((span) => span.spanId === selectedSpanId) ?? null)
			: null
		const selectedSpanLogs = selectedSpanId
			? logs.filter((log) => log.spanId === selectedSpanId)
			: []

		return (
			<div className="flex flex-col h-full">
				{/* Header */}
				<PageContainer className="pt-4 pb-3 border-b border-white/5">
					<Link
						to="/traces"
						className="text-sm text-zinc-500 no-underline hover:text-zinc-300"
					>
						&larr; Traces
					</Link>
					<div className="flex items-start gap-4 mt-1.5">
						<div className="min-w-0 flex-1">
							<h1
								className="text-base font-semibold text-zinc-100 text-balance truncate"
								title={trace.rootOperationName}
							>
								{trace.rootOperationName}
							</h1>
							<dl className="flex gap-x-5 gap-y-1 text-sm mt-1 items-center flex-wrap">
								<div className="flex items-center gap-1.5">
									<span
										className="size-1.5 rounded-full"
										style={{
											backgroundColor: serviceColor(trace.serviceName),
										}}
									/>
									<dt className="sr-only">Service</dt>
									<dd className="text-zinc-300">{trace.serviceName}</dd>
								</div>
								<div className="flex items-center gap-1.5">
									<dt className="text-zinc-600">Duration</dt>
									<dd className="text-zinc-300 tabular-nums">
										{formatDuration(trace.durationMs)}
									</dd>
								</div>
								<div className="flex items-center gap-1.5">
									<dt className="text-zinc-600">Spans</dt>
									<dd className="text-zinc-300 tabular-nums">
										{trace.spanCount.toLocaleString()}
									</dd>
								</div>
								{trace.errorCount > 0 && (
									<div className="flex items-center gap-1.5">
										<dt className="text-zinc-600">Errors</dt>
										<dd className="text-red-400 tabular-nums">
											{trace.errorCount}
										</dd>
									</div>
								)}
								<div className="flex items-center gap-1.5">
									<dt className="text-zinc-600">Started</dt>
									<dd className="text-zinc-300 tabular-nums">
										{formatTimestamp(trace.startedAt)}
									</dd>
								</div>
								{isLive && <LiveBadge pulse />}
							</dl>
						</div>
						<RefreshButton atom={traceAtom} />
					</div>
				</PageContainer>

				{/* Tabs */}
				<PageContainer className="flex gap-1 py-2 border-b border-white/5">
					<TabButton
						active={activeTab === "waterfall"}
						onClick={() => selectTab("waterfall")}
					>
						Waterfall
					</TabButton>
					<TabButton
						active={activeTab === "logs"}
						onClick={() => selectTab("logs")}
					>
						Logs ({logs.length})
					</TabButton>
				</PageContainer>

				{/* Body — waterfall with the span inspector below it */}
				<div className="flex flex-1 overflow-hidden w-full min-h-0">
					{activeTab === "waterfall" ? (
						<div className="flex flex-col flex-1 min-w-0 min-h-0">
							<div className="flex flex-col flex-1 min-h-0">
								<Waterfall
									key={trace.startedAt.getTime()}
									spans={trace.spans}
									traceStartMs={trace.startedAt.getTime()}
									traceDurationMs={trace.durationMs}
									selectedSpanId={selectedSpanId}
									onSelectSpan={selectSpan}
									logs={logs}
								/>
							</div>
							{selectedSpan && (
								<SpanDetailPanel
									span={selectedSpan}
									logs={selectedSpanLogs}
									onOpenLog={(logId) => {
										const log = logs.find((item) => item.id === logId)
										if (log) openLogDetail(log)
									}}
									onClose={() => selectSpan(null)}
								/>
							)}
						</div>
					) : (
						<TraceLogsView
							logs={logs}
							selectedLogId={logParam}
							onSelectSpan={selectSpan}
							onOpenLog={openLogDetail}
							onCloseLog={closeLogDetail}
						/>
					)}
				</div>
			</div>
		)
	},
	(prev, next) =>
		prev.fingerprint === next.fingerprint &&
		prev.logsFingerprint === next.logsFingerprint &&
		prev.isLive === next.isLive,
)

function TraceLogsView({
	logs,
	selectedLogId,
	onSelectSpan,
	onOpenLog,
	onCloseLog,
}: {
	logs: ReadonlyArray<LogItem>
	selectedLogId: string | null
	onSelectSpan: (id: string | null) => void
	onOpenLog: (log: LogItem) => void
	onCloseLog: () => void
}) {
	if (logs.length === 0) {
		return (
			<div className="flex-1">
				<EmptyState title="No logs for this trace" />
			</div>
		)
	}

	return (
		<LogTable
			logs={logs}
			traceScoped
			onSelectSpan={onSelectSpan}
			className="flex-1"
			initialExpandedId={logs[0]?.id ?? null}
			expandedId={selectedLogId}
			onExpandedIdChange={(id) => {
				const log = id ? logs.find((item) => item.id === id) : null
				if (log) onOpenLog(log)
				else onCloseLog()
			}}
		/>
	)
}
