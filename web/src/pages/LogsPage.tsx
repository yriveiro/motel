import { useAtomSuspense } from "@effect/atom-react"
import { AsyncResult } from "effect/reactivity"
import { Suspense, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { defaultLookback, MotelClient, queryRetention } from "../api"
import { LogTable } from "../components/LogTable"
import {
	EmptyState,
	ErrorState,
	FilterPill,
	LoadingState,
	PageContainer,
	RefreshButton,
	SearchInput,
} from "../components/Shared"

const SEVERITIES = ["ERROR", "WARN", "INFO", "DEBUG", "TRACE"] as const

type LogsAtom = ReturnType<typeof MotelClient.query<"telemetry", "logs">>

export function LogsPage() {
	const [searchParams, setSearchParams] = useSearchParams()
	const service = searchParams.get("service") || undefined
	const severity = searchParams.get("severity") || undefined
	const [bodySearch, setBodySearch] = useState(searchParams.get("body") || "")

	const logsAtom = MotelClient.query("telemetry", "logs", {
		...queryRetention,
		query: {
			...(service ? { service } : {}),
			...(severity ? { severity } : {}),
			...(bodySearch ? { body: bodySearch } : {}),
			limit: 200,
			lookback: defaultLookback,
		},
	})

	const toggleSeverity = (sev: string) => {
		const p = new URLSearchParams(searchParams)
		severity === sev ? p.delete("severity") : p.set("severity", sev)
		setSearchParams(p)
	}

	const handleSearch = (e: React.FormEvent) => {
		e.preventDefault()
		const p = new URLSearchParams(searchParams)
		bodySearch ? p.set("body", bodySearch) : p.delete("body")
		setSearchParams(p)
	}

	return (
		<div className="flex flex-col h-full">
			{/* Toolbar */}
			<div className="border-b border-white/5 shrink-0">
				<PageContainer className="flex items-center gap-3 py-3">
					<form onSubmit={handleSearch} className="contents">
						<SearchInput
							value={bodySearch}
							onChange={setBodySearch}
							placeholder="Search log body..."
						/>
					</form>
					<div className="flex gap-1">
						{SEVERITIES.map((sev) => (
							<FilterPill
								key={sev}
								active={severity === sev}
								onClick={() => toggleSeverity(sev)}
							>
								{sev}
							</FilterPill>
						))}
					</div>
					<div className="ml-auto">
						<Suspense fallback={null}>
							<RefreshButton atom={logsAtom} />
						</Suspense>
					</div>
				</PageContainer>
			</div>

			{/* Table */}
			<div className="flex-1 overflow-auto">
				<div className="mx-auto max-w-7xl">
					<Suspense fallback={<LoadingState message="Loading logs..." />}>
						<LogsResult atom={logsAtom} />
					</Suspense>
				</div>
			</div>
		</div>
	)
}

function LogsResult({ atom }: { atom: LogsAtom }) {
	const result = useAtomSuspense(atom, { includeFailure: true })

	return AsyncResult.builder(result)
		.onSuccess(({ data: logs }) => {
			if (!logs.length) return <EmptyState title="No logs found" />
			return <LogTable logs={logs} className="h-full" />
		})
		.onFailure(() => <ErrorState message="Failed to load logs" />)
		.exhaustive()
}
