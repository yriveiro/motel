import * as SqliteDoClient from "@effect/sql-sqlite-do/SqliteClient"
import {
	Context,
	Effect,
	FileSystem,
	Layer,
	PlatformError,
	Scope,
} from "effect"
import * as HttpRouter from "effect/http/HttpRouter"
import * as HttpServer from "effect/http/HttpServer"
import { SqlClient } from "effect/sql/SqlClient"
import packageJson from "../package.json" with { type: "json" }
import {
	type MotelHealthPayload,
	MotelHttpAppLive,
	MotelHttpMaxBodySizeLive,
	MotelHttpMiddleware,
	MotelHttpTracerDisabledLive,
} from "./httpServer.js"
import type { OtlpLogExportRequest, OtlpTraceExportRequest } from "./otlp.js"
import { AsyncIngest } from "./services/ingest/AsyncIngestTag.js"
import { IngestError } from "./services/ingest/ingestRpc.js"
import { IngestProgress } from "./services/telemetry/ingestReadiness.js"
import { neutralTelemetryStoreCapabilities } from "./services/telemetry/internals.js"
import {
	makeTelemetryStoreLayer,
	StoreOverBound,
	TelemetryStore,
	TelemetryStoreReadonly,
} from "./services/telemetry/TelemetryStore.js"

declare const __MOTEL_DEBUG_DOC_TEXT__: string
declare const __MOTEL_EFFECT_DOC_TEXT__: string

interface DurableObjectTransactionLike {
	rollback(): void
}

interface DurableObjectStorageLike {
	readonly sql: {
		readonly databaseSize: number
		exec: (
			sql: string,
			...bindings: ReadonlyArray<unknown>
		) => {
			readonly columnNames: readonly string[]
			raw: () => IterableIterator<readonly unknown[]>
			toArray: () => ReadonlyArray<Record<string, unknown>>
		}
	}
	transaction: <T>(
		closure: (txn: DurableObjectTransactionLike) => Promise<T>,
	) => Promise<T>
	transactionSync: <T>(closure: () => T) => T
	setAlarm: (scheduledTime: number) => Promise<void>
	getAlarm: () => Promise<number | null>
}

interface DurableObjectStateLike {
	readonly storage: DurableObjectStorageLike
	blockConcurrencyWhile: <T>(callback: () => Promise<T>) => Promise<T>
}

interface DurableObjectStubLike {
	fetch: (request: Request) => Promise<Response>
}

interface DurableObjectNamespaceLike {
	idFromName: (name: string) => unknown
	get: (id: unknown) => DurableObjectStubLike
}

interface MotelEnv {
	readonly COLLECTOR: DurableObjectNamespaceLike
	readonly MOTEL_OTEL_BASE_URL?: string | undefined
	readonly MOTEL_OTEL_MAX_BODY_MB?: string | undefined
	readonly MOTEL_OTEL_RETENTION_INTERVAL_SECONDS?: string | undefined
}

class DurableObjectBase {
	protected readonly ctx: DurableObjectStateLike
	protected readonly env: MotelEnv

	constructor(ctx: DurableObjectStateLike, env: MotelEnv) {
		this.ctx = ctx
		this.env = env
	}
}

const MOTEL_VERSION = packageJson.version
const COLLECTOR_NAME = "motel-collector"
const DEFAULT_RETENTION_INTERVAL_SECONDS = 10
const DEFAULT_MAX_BODY_SIZE_MB = 128
const MIN_ALARM_DELAY_MS = 100

const LOSS_COUNTS_TABLE_SQL =
	"CREATE TABLE IF NOT EXISTS ingest_loss_counts (reason TEXT PRIMARY KEY, count INTEGER NOT NULL, last_at INTEGER NOT NULL)"

type LossReason = "invalid" | "queueFull" | "storeFailed"

const lossReasonForStatus = (status: number): LossReason | undefined => {
	switch (status) {
		case 400:
			return "invalid"
		case 429:
			return "queueFull"
		case 500:
		case 503:
			return "storeFailed"
		default:
			return undefined
	}
}

const loadLossCounts = (
	storage: DurableObjectStorageLike,
): Record<string, number> => {
	try {
		const rows = storage.transactionSync(() => {
			storage.sql.exec(LOSS_COUNTS_TABLE_SQL)
			return storage.sql
				.exec("SELECT reason, count FROM ingest_loss_counts")
				.toArray()
		})
		const loaded: Record<string, number> = {}
		for (const row of rows) {
			const reason = row.reason
			const count = row.count
			if (typeof reason === "string" && typeof count === "number") {
				loaded[reason] = count
			}
		}
		return loaded
	} catch {
		return {}
	}
}

const recordLossCount = (
	storage: DurableObjectStorageLike,
	cache: Record<string, number>,
	reason: LossReason,
): void => {
	try {
		const at = Date.now()
		storage.transactionSync(() => {
			storage.sql.exec(LOSS_COUNTS_TABLE_SQL)
			storage.sql.exec(
				"INSERT INTO ingest_loss_counts (reason, count, last_at) VALUES (?, 1, ?) ON CONFLICT(reason) DO UPDATE SET count = count + 1, last_at = excluded.last_at",
				reason,
				at,
			)
		})
		cache[reason] = (cache[reason] ?? 0) + 1
	} catch {
		return
	}
}

const DOC_PATHS: Readonly<Record<string, string>> = {
	debug: "motel-debug/SKILL.md",
	effect: "motel-debug/references/effect.md",
}

const DOC_CONTENTS: Readonly<Record<string, string>> = {
	"motel-debug/SKILL.md": __MOTEL_DEBUG_DOC_TEXT__,
	"motel-debug/references/effect.md": __MOTEL_EFFECT_DOC_TEXT__,
}

const docFileSystem = FileSystem.makeNoop({
	readFileString: (path) => {
		const content = DOC_CONTENTS[path]
		return content !== undefined
			? Effect.succeed(content)
			: Effect.fail(
					PlatformError.systemError({
						_tag: "NotFound",
						module: "FileSystem",
						method: "readFileString",
						description: `Doc file not found: ${path}`,
						pathOrDescriptor: path,
					}),
				)
	},
})

const docFileSystemLayer = Layer.succeed(FileSystem.FileSystem, docFileSystem)

const handlerContext = Context.make(FileSystem.FileSystem, docFileSystem)

const parsePositiveInt = (value: string | undefined, fallback: number) => {
	const parsed = Number.parseInt(value ?? "", 10)
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const wrapManualTransactions = (
	client: SqliteDoClient.SqliteClient & SqlClient,
	storage: DurableObjectStorageLike,
): SqliteDoClient.SqliteClient & SqlClient => {
	const originalUnsafe = client.unsafe
	let manualTxn: DurableObjectTransactionLike | undefined
	let manualResolve: (() => void) | undefined
	let manualDone: Promise<unknown> | undefined
	const clearManual = () => {
		manualTxn = undefined
		manualResolve = undefined
		manualDone = undefined
	}
	const begin = Effect.callback<readonly Record<string, unknown>[], never>(
		(resume) => {
			if (manualDone !== undefined) {
				resume(
					Effect.die(
						new Error("motel workerd collector: nested BEGIN IMMEDIATE"),
					),
				)
				return
			}
			const done: Promise<unknown> = storage
				.transaction(
					(txn) =>
						new Promise<void>((resolve) => {
							manualTxn = txn
							manualResolve = resolve
							resume(Effect.succeed([]))
						}),
				)
				.then(
					() => {
						clearManual()
					},
					(cause: unknown) => {
						clearManual()
						throw cause
					},
				)
			done.catch(() => {})
			manualDone = done
		},
	)
	const commit = Effect.suspend(() => {
		if (manualDone === undefined || manualResolve === undefined) {
			return Effect.die(
				new Error("motel workerd collector: COMMIT without BEGIN IMMEDIATE"),
			)
		}
		const done = manualDone
		manualResolve()
		return Effect.promise(() => done).pipe(
			Effect.as([] as readonly Record<string, unknown>[]),
		)
	})
	const rollback = Effect.suspend(() => {
		if (
			manualDone === undefined ||
			manualResolve === undefined ||
			manualTxn === undefined
		) {
			return Effect.die(
				new Error("motel workerd collector: ROLLBACK without BEGIN IMMEDIATE"),
			)
		}
		const done = manualDone
		manualTxn.rollback()
		manualResolve()
		return Effect.tryPromise({
			try: () => done,
			catch: (cause) => cause,
		}).pipe(Effect.ignore, Effect.as([] as readonly Record<string, unknown>[]))
	})
	const pageSize = Effect.succeed([{ page_size: 4096 }])
	const pageCount = Effect.suspend(() =>
		Effect.succeed([
			{ page_count: Math.ceil(storage.sql.databaseSize / 4096) },
		]),
	)
	const freelistCount = Effect.succeed([{ freelist_count: 0 }])
	const unsafe = ((sql: string, params?: ReadonlyArray<unknown>) => {
		const statement = sql.trim().toUpperCase()
		if (statement === "BEGIN IMMEDIATE") return begin
		if (statement === "COMMIT") return commit
		if (statement === "ROLLBACK") return rollback
		if (statement === "PRAGMA PAGE_COUNT") return pageCount
		if (statement === "PRAGMA FREELIST_COUNT") return freelistCount
		if (statement === "PRAGMA PAGE_SIZE") return pageSize
		return originalUnsafe(sql, params)
	}) as SqlClient["unsafe"]
	return Object.assign(client, { unsafe })
}

export class MotelCollector extends DurableObjectBase {
	private readonly startedAt = new Date().toISOString()
	private readonly progress = new IngestProgress()
	private store: TelemetryStore["Service"] | undefined
	private handler:
		| ((
				request: Request,
				context: Context.Context<FileSystem.FileSystem>,
		  ) => Promise<Response>)
		| undefined
	private buildPromise: Promise<void> | undefined
	private lossCounts: Record<string, number> = {}

	constructor(ctx: DurableObjectStateLike, env: MotelEnv) {
		super(ctx, env)
		this.ctx.blockConcurrencyWhile(async () => {
			this.lossCounts = loadLossCounts(this.ctx.storage)
			await this.ctx.storage.setAlarm(Date.now() + this.retentionIntervalMs())
		})
	}

	async fetch(request: Request): Promise<Response> {
		await this.build()
		const handler = this.handler
		if (handler === undefined) {
			throw new Error("motel workerd collector: handler not built")
		}
		const response = await handler(request, handlerContext)
		if (request.method === "POST") {
			const pathname = new URL(request.url).pathname
			if (pathname === "/v1/traces" || pathname === "/v1/logs") {
				const reason = lossReasonForStatus(response.status)
				if (reason !== undefined) {
					recordLossCount(this.ctx.storage, this.lossCounts, reason)
				}
			}
		}
		return response
	}

	async alarm(): Promise<void> {
		try {
			await this.build()
			const store = this.store
			if (store !== undefined) {
				await Effect.runPromise(store.runRetentionNow)
			}
		} finally {
			await this.ctx.storage.setAlarm(Date.now() + this.retentionIntervalMs())
		}
	}

	private retentionIntervalMs(): number {
		const seconds = parsePositiveInt(
			this.env.MOTEL_OTEL_RETENTION_INTERVAL_SECONDS,
			DEFAULT_RETENTION_INTERVAL_SECONDS,
		)
		return Math.max(seconds * 1000, MIN_ALARM_DELAY_MS)
	}

	private maxBodySizeMb(): number {
		return parsePositiveInt(
			this.env.MOTEL_OTEL_MAX_BODY_MB,
			DEFAULT_MAX_BODY_SIZE_MB,
		)
	}

	private build(): Promise<void> {
		this.buildPromise ??= this.buildOnce().catch((cause: unknown) => {
			this.buildPromise = undefined
			throw cause
		})
		return this.buildPromise
	}

	private makeCollectorLayer() {
		const progress = this.progress
		const lossCounts = () => ({ ...this.lossCounts })
		const storage = this.ctx.storage
		const doSqlLayer = SqliteDoClient.layer({
			storage:
				storage as unknown as SqliteDoClient.SqliteClientConfig["storage"],
		})
		const sqlLayer = Layer.effectContext(
			Effect.map(SqliteDoClient.SqliteClient, (client) =>
				Context.make(SqlClient, wrapManualTransactions(client, storage)),
			),
		).pipe(Layer.provide(doSqlLayer))
		const storeLayer = makeTelemetryStoreLayer({
			readonly: false,
			runRetention: false,
			capabilities: { ...neutralTelemetryStoreCapabilities, sizeProbe: true },
		}).pipe(Layer.provide(sqlLayer))
		const toIngestError = (cause: unknown) =>
			new IngestError({
				message: cause instanceof Error ? cause.message : String(cause),
				...(cause instanceof StoreOverBound
					? { kind: "overBound" as const }
					: {}),
			})
		return Layer.effectContext(
			Effect.gen(function* () {
				const store = yield* TelemetryStore
				yield* Effect.sync(() => progress.receive({ _tag: "ready" }))
				const track = <A, E, R>(
					bytes: number | undefined,
					effect: Effect.Effect<A, E, R>,
				): Effect.Effect<A, E, R> =>
					Effect.acquireUseRelease(
						Effect.sync(() => progress.begin(bytes ?? 0)),
						() => effect,
						(finish) => Effect.sync(finish),
					)
				const trackIngest = <Payload, Result>(
					bytes: number | undefined,
					run: (payload: Payload) => Effect.Effect<Result, Error, never>,
					records: (result: Result) => number,
					payload: Payload,
				) =>
					track(
						bytes,
						run(payload).pipe(
							Effect.mapError(toIngestError),
							Effect.tap((result) =>
								Effect.sync(() => {
									progress.recover()
									progress.receive({
										_tag: "commit",
										records: records(result),
										at: Date.now(),
									})
								}),
							),
							Effect.tapError(() => Effect.sync(() => progress.fail())),
						),
					)
				const ingestTraces = ((input: {
					readonly payload: unknown
					readonly bytes?: number | undefined
				}) =>
					trackIngest(
						input.bytes,
						store.ingestTraces,
						(result) => result.insertedSpans,
						input.payload as OtlpTraceExportRequest,
					)) as AsyncIngest["Service"]["ingestTraces"]
				const ingestLogs = ((input: {
					readonly payload: unknown
					readonly bytes?: number | undefined
				}) =>
					trackIngest(
						input.bytes,
						store.ingestLogs,
						(result) => result.insertedLogs,
						input.payload as OtlpLogExportRequest,
					)) as AsyncIngest["Service"]["ingestLogs"]
				const ping = (() =>
					store.checkWritable.pipe(
						Effect.mapError(toIngestError),
					)) as AsyncIngest["Service"]["ping"]
				return Context.make(TelemetryStore, store).pipe(
					Context.add(TelemetryStoreReadonly, store),
					Context.add(
						AsyncIngest,
						AsyncIngest.of({
							readiness: Effect.sync(() => ({
								...progress.snapshot(),
								lossCounts: lossCounts(),
							})),
							ingestTraces,
							ingestLogs,
							ping,
						}),
					),
				)
			}),
		).pipe(Layer.provide(storeLayer))
	}

	private async buildOnce(): Promise<void> {
		const progress = this.progress
		const collectorLayer = this.makeCollectorLayer()
		const startedAt = this.startedAt
		const baseUrl = this.env.MOTEL_OTEL_BASE_URL?.trim() ?? ""
		const health = (): MotelHealthPayload => {
			const state = progress.snapshot().state
			return {
				ok: true,
				service: "motel-local-server",
				databasePath: "workerd durable object sqlite",
				pid: 0,
				url: baseUrl,
				workdir: "",
				startedAt,
				version: MOTEL_VERSION,
				ingest:
					state === "failed"
						? "failed"
						: state === "starting"
							? "starting"
							: "ready",
			}
		}
		const appLayer = MotelHttpAppLive({
			health,
			docs: DOC_PATHS,
		}).pipe(
			Layer.provideMerge(collectorLayer),
			Layer.provide(docFileSystemLayer),
			Layer.provide(HttpServer.layerServices),
			Layer.provide(MotelHttpMaxBodySizeLive(this.maxBodySizeMb())),
			Layer.provide(MotelHttpTracerDisabledLive),
		)
		const scope = await Effect.runPromise(Scope.make())
		const memoMap = Layer.makeMemoMapUnsafe()
		const context = await Effect.runPromise(
			Layer.buildWithMemoMap(collectorLayer, memoMap, scope),
		)
		this.store = Context.get(context, TelemetryStore)
		const web = HttpRouter.toWebHandler(appLayer, {
			memoMap,
			middleware: MotelHttpMiddleware(this.maxBodySizeMb()),
		})
		await web.ready()
		this.handler = web.handler
	}
}

export default {
	fetch: (request: Request, env: MotelEnv) =>
		env.COLLECTOR.get(env.COLLECTOR.idFromName(COLLECTOR_NAME)).fetch(request),
}
