import * as BunFileSystem from "@effect/platform-bun/BunFileSystem"
import { Context, Effect, Layer, Schedule, Schema, Scope } from "effect"
import * as Reactivity from "effect/reactivity/Reactivity"
import type {
	AiCallDetail,
	AiCallSummary,
	FacetItem,
	LogItem,
	SpanId,
	SpanItem,
	StatsItem,
	TraceId,
	TraceItem,
	TraceSpanEvent,
	TraceSpanItem,
	TraceSummaryItem,
} from "../domain.js"
import type { OtlpLogExportRequest, OtlpTraceExportRequest } from "../otlp.js"
import { START_TIMEOUT_MS } from "../timeouts.js"
import { StoreBackend, StoreOverBound } from "./telemetry/errors.ts"
import {
	makeStoreInternalsLayer,
	StoreInternals,
} from "./telemetry/internals.ts"

export { StoreBackend, StoreOverBound } from "./telemetry/errors.ts"

import type {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./query/queryRpc.js"
import { aiCallStats, getAiCall, searchAiCalls } from "./telemetry/aiCalls.ts"
import { ingestLogs, ingestTraces } from "./telemetry/ingest.ts"
import {
	getSpan,
	getTrace,
	listFacets,
	listRecentLogs,
	listRecentTraces,
	listServices,
	listTraceLogs,
	listTraceSpans,
	listTraceSummaries,
	logStats,
	searchLogs,
	searchSpans,
	searchTraceSummaries,
	searchTraces,
	traceStats,
} from "./telemetry/readers.ts"
import {
	cleanupExpired,
	holdSizeBound,
	makeRoom,
	startRetentionLoops,
} from "./telemetry/retention.ts"
import type {
	AiCallSearch,
	AiCallStatsSearch,
	FacetSearch,
	LogSearch,
	LogStatsSearch,
	SpanSearch,
	TraceListOptions,
	TraceSearch,
	TraceStatsSearch,
} from "./telemetry/rowTypes.ts"
import { backfillAttrFts } from "./telemetry/searchIndex.ts"

// Read-only surface of the telemetry store. Pulled out so a readonly
// SQLite connection (TUI / HTTP query handlers) can be expressed as a
// distinct service identifier from the writer, without re-declaring
// every query in a wrapper layer. The writer's value still satisfies
// this shape — TelemetryStoreLive can provide both identifiers from
// one underlying object if needed.
export interface TelemetryStoreReader {
	readonly listServices: Effect.Effect<readonly string[], TelemetryReaderError>
	readonly listRecentTraces: (
		serviceName: string | null,
		options?: TraceListOptions,
	) => Effect.Effect<readonly TraceItem[], TelemetryReaderError>
	readonly listTraceSummaries: (
		serviceName: string | null,
		options?: TraceListOptions,
	) => Effect.Effect<readonly TraceSummaryItem[], TelemetryReaderError>
	readonly searchTraces: (
		input: TraceSearch,
	) => Effect.Effect<readonly TraceItem[], TelemetryReaderError>
	readonly searchTraceSummaries: (
		input: TraceSearch,
	) => Effect.Effect<readonly TraceSummaryItem[], TelemetryReaderError>
	readonly traceStats: (
		input: TraceStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
	readonly getTrace: (
		traceId: TraceId,
	) => Effect.Effect<TraceItem | null, TelemetryReaderError>
	readonly getSpan: (
		spanId: SpanId,
	) => Effect.Effect<SpanItem | null, TelemetryReaderError>
	readonly listTraceSpans: (
		traceId: TraceId,
	) => Effect.Effect<readonly SpanItem[], TelemetryReaderError>
	readonly searchSpans: (
		input: SpanSearch,
	) => Effect.Effect<readonly SpanItem[], TelemetryReaderError>
	readonly searchLogs: (
		input: LogSearch,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly logStats: (
		input: LogStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
	readonly listFacets: (
		input: FacetSearch,
	) => Effect.Effect<readonly FacetItem[], TelemetryReaderError>
	readonly listRecentLogs: (
		serviceName: string,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly listTraceLogs: (
		traceId: TraceId,
	) => Effect.Effect<readonly LogItem[], TelemetryReaderError>
	readonly searchAiCalls: (
		input: AiCallSearch,
	) => Effect.Effect<readonly AiCallSummary[], TelemetryReaderError>
	readonly getAiCall: (
		spanId: SpanId,
	) => Effect.Effect<AiCallDetail | null, TelemetryReaderError>
	readonly aiCallStats: (
		input: AiCallStatsSearch,
	) => Effect.Effect<readonly StatsItem[], TelemetryReaderError>
}

export class TelemetryStoreReadonly extends Context.Service<
	TelemetryStoreReadonly,
	TelemetryStoreReader
>()("motel/TelemetryStoreReadonly") {}

export class TelemetryStore extends Context.Service<
	TelemetryStore,
	TelemetryStoreReader & {
		readonly ingestTraces: (
			payload: OtlpTraceExportRequest,
		) => Effect.Effect<
			{ readonly insertedSpans: number },
			StoreOverBound | StoreBackend
		>
		readonly ingestLogs: (
			payload: OtlpLogExportRequest,
		) => Effect.Effect<
			{ readonly insertedLogs: number },
			StoreOverBound | StoreBackend
		>
		readonly runRetentionNow: Effect.Effect<void, Error>
		readonly makeRoom: Effect.Effect<StoreRoom, Error>
		readonly holdSizeBound: Effect.Effect<void, Error>
		readonly checkWritable: Effect.Effect<void, Error>
	}
>()("motel/TelemetryStore") {}

export interface StoreRoom {
	readonly usedBytes: number
	readonly maxBytes: number
	readonly hasRoom: boolean
}

/** An export refused because a maintenance pass could not free enough space. */
export type TelemetryReaderError =
	| StoreBackend
	| QueryOverloaded
	| QueryDeadlineExceeded
	| QueryUnavailable

/**
 * How this TelemetryStore instance behaves:
 *
 * - `readonly` — opens the SQLite connection read-only and skips every
 *   DDL/DML initialisation. Use this from the TUI (and anywhere else
 *   that only queries); it avoids the "database is locked" race that
 *   happens when a TUI process races a daemon's writer for the schema
 *   pragmas on startup. Writes through the service interface become
 *   runtime errors — but readers don't call them.
 *
 * - `runRetention` — fork the background cleanup loop (age + size cap
 *   eviction, WAL checkpoint). Only one process should own this at a
 *   time. The ingest worker owns it; the HTTP thread and TUI skip it.
 */
export interface TelemetryStoreOptions {
	readonly readonly: boolean
	readonly runRetention: boolean
	readonly databasePath?: string
	/** Overrides `MOTEL_OTEL_MAX_DB_SIZE_MB` for embedded uses and tests. */
	readonly maxDbSizeBytes?: number
	/** Overrides `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT` for embedded uses. */
	readonly evictionLowWaterPercent?: number
	/** Overrides `MOTEL_OTEL_MAX_SPANS` for embedded uses and tests. */
	readonly maxSpans?: number
	/** Overrides `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS` for embedded uses and tests. */
	readonly retentionPassBudgetMs?: number
}

const makeTelemetryStoreEffect = (opts: TelemetryStoreOptions) =>
	Effect.gen(function* () {
		const scope = yield* Scope.Scope
		const internalsContext = yield* Layer.buildWithScope(
			makeStoreInternalsLayer(opts),
			scope,
		)
		const internals = Context.get(internalsContext, StoreInternals)
		if (opts.runRetention)
			yield* startRetentionLoops.pipe(
				Effect.provideService(StoreInternals, internals),
			)
		if (!opts.readonly)
			yield* Effect.forkScoped(
				backfillAttrFts.pipe(Effect.provideService(StoreInternals, internals)),
			)
		const toStoreBackend = (error: unknown): StoreBackend =>
			error instanceof StoreBackend
				? error
				: new StoreBackend({
						message: error instanceof Error ? error.message : String(error),
					})
		const wrapReader = <A, E>(
			effect: Effect.Effect<A, E, StoreInternals>,
		): Effect.Effect<A, StoreBackend> =>
			effect.pipe(
				Effect.provideService(StoreInternals, internals),
				Effect.mapError(toStoreBackend),
			)
		const wrapReaderMethod =
			<Args extends readonly unknown[], A, E>(
				method: (...args: Args) => Effect.Effect<A, E, StoreInternals>,
			) =>
			(...args: Args): Effect.Effect<A, StoreBackend> =>
				wrapReader(method(...args))
		const wrapIngestMethod =
			<Args extends readonly unknown[], A, E>(
				method: (...args: Args) => Effect.Effect<A, E, StoreInternals>,
			) =>
			(...args: Args): Effect.Effect<A, StoreOverBound | StoreBackend> =>
				method(...args).pipe(
					Effect.provideService(StoreInternals, internals),
					Effect.mapError((error): StoreOverBound | StoreBackend =>
						error instanceof StoreOverBound ? error : toStoreBackend(error),
					),
				)

		return TelemetryStore.of({
			ingestTraces: wrapIngestMethod(ingestTraces),
			ingestLogs: wrapIngestMethod(ingestLogs),
			listServices: wrapReader(listServices),
			listRecentTraces: wrapReaderMethod(listRecentTraces),
			listTraceSummaries: wrapReaderMethod(listTraceSummaries),
			searchTraces: wrapReaderMethod(searchTraces),
			searchTraceSummaries: wrapReaderMethod(searchTraceSummaries),
			traceStats: wrapReaderMethod(traceStats),
			getTrace: wrapReaderMethod(getTrace),
			getSpan: wrapReaderMethod(getSpan),
			listTraceSpans: wrapReaderMethod(listTraceSpans),
			searchSpans: wrapReaderMethod(searchSpans),
			searchLogs: wrapReaderMethod(searchLogs),
			logStats: wrapReaderMethod(logStats),
			listFacets: wrapReaderMethod(listFacets),
			listRecentLogs: wrapReaderMethod(listRecentLogs),
			listTraceLogs: wrapReaderMethod(listTraceLogs),
			searchAiCalls: wrapReaderMethod(searchAiCalls),
			getAiCall: wrapReaderMethod(getAiCall),
			aiCallStats: wrapReaderMethod(aiCallStats),
			runRetentionNow: Effect.asVoid(cleanupExpired()).pipe(
				Effect.provideService(StoreInternals, internals),
			),
			makeRoom: makeRoom().pipe(
				Effect.provideService(StoreInternals, internals),
			),
			holdSizeBound: holdSizeBound().pipe(
				Effect.provideService(StoreInternals, internals),
			),
			checkWritable: internals.checkWritable,
		})
	})

/** Compatibility factory for callers constructing a writer/query-capable store layer. */
export const makeTelemetryStoreLayer = (opts: TelemetryStoreOptions) =>
	Layer.effect(TelemetryStore, makeTelemetryStoreEffect(opts))

/**
 * Default writer runtime used by tests and direct store consumers.
 */
export const TelemetryStoreLive = makeTelemetryStoreLayer({
	readonly: false,
	runRetention: true,
})

/**
 * The ingest worker's writer. It is the managed daemon's sole owner of
 * schema migrations, FTS backfill, retention, and page reclamation.
 */
export const TelemetryStoreWorkerLive = TelemetryStoreLive

export const queryWorkerBootstrapSchedule = Schedule.spaced("50 millis").pipe(
	Schedule.upTo({ duration: START_TIMEOUT_MS }),
)

/** Query-worker reader that waits for the sole writer to finish schema bootstrap. */
export const TelemetryStoreQueryWorkerLive = Layer.effect(
	TelemetryStoreReadonly,
	makeTelemetryStoreEffect({ readonly: true, runRetention: false }).pipe(
		Effect.map((store) => TelemetryStoreReadonly.of(store)),
		Effect.retry(queryWorkerBootstrapSchedule),
	),
).pipe(Layer.provide(BunFileSystem.layer), Layer.provide(Reactivity.layer))
