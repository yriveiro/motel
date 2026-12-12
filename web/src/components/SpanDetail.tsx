import type { TraceSpanItem } from "@motel/Domain"
import { Fragment } from "react"
import { formatDuration, formatTimestamp, serviceColor } from "../Format"
import { ServiceBadge, SeverityBadge, StatusBadge } from "./Shared"

interface Props {
	span: TraceSpanItem
	logs: ReadonlyArray<{
		id: string
		timestamp: Date
		severityText: string
		body: string
	}>
	onClose: () => void
	onOpenLog?: (logId: string) => void
}

export function SpanDetailPanel({ span, logs, onClose, onOpenLog }: Props) {
	const tags = Object.entries(span.tags)

	return (
		<div className="max-h-[46vh] min-h-64 shrink-0 overflow-auto border-t border-white/5 bg-zinc-900/70 shadow-[0_-24px_80px_rgba(0,0,0,0.35)]">
			{/* Header */}
			<div className="sticky top-0 z-10 flex items-center gap-3 border-b border-white/5 bg-zinc-900/95 px-4 py-2.5 backdrop-blur">
				<p
					className="min-w-0 truncate text-sm font-semibold text-zinc-100"
					title={span.operationName}
				>
					{span.operationName}
				</p>
				<div className="flex flex-wrap items-center gap-2">
					<ServiceBadge
						name={span.serviceName}
						color={serviceColor(span.serviceName)}
					/>
					<StatusBadge status={span.status} isRunning={span.isRunning} />
					<span className="text-sm tabular-nums text-zinc-400">
						{formatDuration(span.durationMs)}
					</span>
					{span.kind && (
						<span className="text-sm text-zinc-500">{span.kind}</span>
					)}
					<span className="text-sm tabular-nums text-zinc-500">
						{logs.length} logs · {span.events.length} events
					</span>
				</div>
				<button
					type="button"
					className="ml-auto shrink-0 rounded border-none bg-transparent px-2 py-1 text-sm text-zinc-500 hover:bg-white/5 hover:text-zinc-300"
					onClick={onClose}
				>
					&times;
				</button>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-3 divide-y divide-white/5 lg:divide-x lg:divide-y-0">
				{/* Overview */}
				<div className="min-w-0 p-4">
					<p className="mb-3 text-sm text-zinc-500">Overview</p>
					<dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
						<dt className="font-medium text-zinc-500">Started</dt>
						<dd className="tabular-nums text-zinc-300">
							{formatTimestamp(span.startTime)}
						</dd>
						{span.scopeName && (
							<>
								<dt className="font-medium text-zinc-500">Scope</dt>
								<dd className="break-all text-zinc-300">{span.scopeName}</dd>
							</>
						)}
						<dt className="font-medium text-zinc-500">Span ID</dt>
						<dd className="break-all text-sm tabular-nums text-zinc-400">
							{span.spanId}
						</dd>
						{span.parentSpanId && (
							<>
								<dt className="font-medium text-zinc-500">Parent</dt>
								<dd className="break-all text-sm tabular-nums text-zinc-400">
									{span.parentSpanId}
								</dd>
							</>
						)}
					</dl>
					{span.warnings.length > 0 && (
						<div className="mt-3">
							<p className="mb-1.5 text-sm text-zinc-500">Warnings</p>
							{span.warnings.map((warning) => (
								<p key={warning} className="mb-1 text-sm text-amber-400">
									{warning}
								</p>
							))}
						</div>
					)}
				</div>

				{/* Attributes */}
				<div className="min-w-0 p-4">
					<p className="mb-3 text-sm text-zinc-500">
						Attributes ({tags.length})
					</p>
					{tags.length > 0 ? (
						<dl className="grid grid-cols-[minmax(6rem,auto)_1fr] gap-x-4 gap-y-1 text-sm">
							{tags.map(([key, value]) => (
								<Fragment key={key}>
									<dt className="max-w-56 truncate text-zinc-500" title={key}>
										{key}
									</dt>
									<dd className="break-all text-zinc-300">{value}</dd>
								</Fragment>
							))}
						</dl>
					) : (
						<p className="text-sm text-zinc-600">No attributes</p>
					)}
				</div>

				{/* Events + logs */}
				<div className="min-w-0 p-4">
					<p className="mb-3 text-sm text-zinc-500">
						Events ({span.events.length})
					</p>
					{span.events.length > 0 && (
						<div className="space-y-2">
							{span.events.map((event) => (
								<div
									key={`${event.timestamp.getTime()}-${event.name}`}
									className="border-b border-white/5 pb-2 last:border-0"
								>
									<p className="text-sm font-medium text-zinc-200">
										{event.name}
									</p>
									<p className="text-sm tabular-nums text-zinc-500">
										{formatTimestamp(event.timestamp)}
									</p>
									{Object.entries(event.attributes).length > 0 && (
										<dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
											{Object.entries(event.attributes).map(([key, value]) => (
												<Fragment key={key}>
													<dt className="text-zinc-500">{key}</dt>
													<dd className="break-all text-zinc-300">{value}</dd>
												</Fragment>
											))}
										</dl>
									)}
								</div>
							))}
						</div>
					)}

					<p className="mb-2 mt-4 text-sm text-zinc-500">
						Logs ({logs.length})
					</p>
					{logs.length > 0 ? (
						<div className="space-y-1">
							{logs.map((log) => (
								<button
									key={log.id}
									type="button"
									className="block w-full rounded border-none bg-transparent px-1 py-1 text-left hover:bg-white/5"
									onClick={() => onOpenLog?.(log.id)}
								>
									<span className="flex items-center gap-2">
										<span className="text-sm tabular-nums text-zinc-500">
											{formatTimestamp(log.timestamp)}
										</span>
										<SeverityBadge severity={log.severityText} />
									</span>
									<span className="mt-0.5 block whitespace-pre-wrap break-words text-sm text-zinc-300">
										{log.body}
									</span>
								</button>
							))}
						</div>
					) : (
						<p className="text-sm text-zinc-600">No correlated logs</p>
					)}
				</div>
			</div>
		</div>
	)
}
