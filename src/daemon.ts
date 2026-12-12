import * as fs from "node:fs"
import { promises as fsp } from "node:fs"
import * as path from "node:path"
import { Clock, Effect, Schedule, Schema } from "effect"
import { HealthPayload, LockPayload } from "./processPayloads.js"
import {
	isAlive,
	isManagedDaemonProcess,
	listAliveEntries,
	MOTEL_SERVICE_ID,
	motelStateDir,
	processIdentity,
	type RegistryEntry,
	removeRegistryEntry,
} from "./registry.js"
import {
	IngestReadiness,
	type IngestState,
} from "./services/telemetry/ingestReadiness.js"
import { START_TIMEOUT_MS } from "./timeouts.js"

const DEFAULT_REPO_ROOT = path.resolve(import.meta.dir, "..")
const DEFAULT_HOST = "127.0.0.1"
const DEFAULT_PORT = 27686
const STOP_TIMEOUT_MS = 10_000
const LOCK_TIMEOUT_MS = 10_000
const START_POLL_INTERVAL_MS = 25
const POLL_INTERVAL_MS = 150
/** Fast probe used inside the waitForHealthy poll loop — we call it
 *  every POLL_INTERVAL_MS, so a generous budget would stall the loop. */
const HEALTH_FAST_TIMEOUT_MS = 750
/** Patient probe used on critical paths: the first getStatus() call
 *  in ensure(). A false negative there drops into the spawn path and
 *  collides with a slow-but-healthy daemon sitting on the port. 3s
 *  tolerates event-loop stalls during warm-up and still trips before
 *  START_TIMEOUT_MS fires. */
const HEALTH_PATIENT_TIMEOUT_MS = 3_000
const INGEST_READY_TIMEOUT_MS = 3_000

type DaemonConfig = {
	readonly repoRoot: string
	readonly serverEntry: string
	readonly workdir: string
	readonly runtimeDir: string
	readonly databasePath: string
	readonly logPath: string
	readonly lockPath: string
	readonly host: string
	readonly port: number
	readonly baseUrl: string
}

class StillPresent extends Error {
	readonly _tag = "StillPresent"
}

class NotHealthyYet extends Error {
	readonly _tag = "NotHealthyYet"
}

class NotReadyYet extends Error {
	readonly _tag = "NotReadyYet"
}

export type DaemonStatus = {
	readonly running: boolean
	readonly managed: boolean
	readonly service: string | null
	readonly pid: number | null
	readonly url: string
	readonly databasePath: string
	readonly workdir: string | null
	readonly startedAt: string | null
	readonly version: string | null
	readonly sameWorkdir: boolean
	readonly reason: string | null
	readonly logPath: string
	readonly lockPath: string
	readonly registryPid: number | null
	readonly ingest: IngestState | null
	readonly readiness?: IngestReadiness
}

export type DaemonManager = {
	readonly applyEnv: Effect.Effect<void>
	readonly getStatus: Effect.Effect<DaemonStatus, DaemonError>
	readonly ensure: Effect.Effect<DaemonStatus, DaemonError>
	readonly stop: Effect.Effect<DaemonStatus, DaemonError>
}

export type DaemonIdentity = {
	readonly runtimeDir: string
	readonly databasePath: string
	readonly baseUrl: string
	readonly host: string
	readonly port: number
}

export type DaemonIdentityOptions = {
	readonly runtimeDir?: string
	readonly databasePath?: string
	readonly host?: string
	readonly port?: number
	readonly environment?: NodeJS.ProcessEnv
}

type DaemonOptions = {
	readonly repoRoot?: string
	readonly workdir?: string
	readonly runtimeDir?: string
	readonly databasePath?: string
	readonly host?: string
	readonly port?: number
	readonly startTimeoutMs?: number
	readonly lockTimeoutMs?: number
	readonly gracefulStopTimeoutMs?: number
	readonly forceStopTimeoutMs?: number
	readonly statusTimeoutMs?: number
}

export class DaemonError extends Error {
	readonly _tag = "DaemonError"
	constructor(message: string) {
		super(message)
	}
}

export const resolveDaemonIdentity = (
	options: DaemonIdentityOptions = {},
): DaemonIdentity => {
	const environment = options.environment ?? process.env
	const envBaseUrl = new URL(
		environment.MOTEL_OTEL_BASE_URL?.trim() ||
			environment.MOTEL_OTEL_QUERY_URL?.trim() ||
			`http://${DEFAULT_HOST}:${DEFAULT_PORT}`,
	)
	const runtimeDir = path.resolve(
		options.runtimeDir ?? motelStateDir(environment),
	)
	const databasePath = path.resolve(
		options.databasePath ??
			(environment.MOTEL_OTEL_DB_PATH?.trim() ||
				path.join(runtimeDir, "telemetry.sqlite")),
	)
	const host =
		options.host ?? (environment.MOTEL_OTEL_HOST?.trim() || envBaseUrl.hostname)
	const envPort = Number.parseInt(
		environment.MOTEL_OTEL_PORT?.trim() || envBaseUrl.port,
		10,
	)
	const port =
		options.port ??
		(Number.isFinite(envPort) && envPort > 0 ? envPort : DEFAULT_PORT)
	return {
		runtimeDir,
		databasePath,
		host,
		port,
		baseUrl: `http://${host}:${port}`,
	}
}

const resolveConfig = (options: DaemonOptions = {}): DaemonConfig => {
	const identity = resolveDaemonIdentity({
		runtimeDir: options.runtimeDir,
		databasePath: options.databasePath,
		host: options.host,
		port: options.port,
	})
	const repoRoot = path.resolve(options.repoRoot ?? DEFAULT_REPO_ROOT)
	const workdir = path.resolve(options.workdir ?? process.cwd())
	return {
		...identity,
		repoRoot,
		serverEntry: path.join(repoRoot, "src/server.ts"),
		workdir,
		logPath: path.join(identity.runtimeDir, "daemon.log"),
		lockPath: path.join(identity.runtimeDir, "daemon.lock"),
	}
}

const toDaemonError = (error: unknown) =>
	error instanceof Error
		? new DaemonError(error.message)
		: new DaemonError(String(error))

const waitUntilGone = (
	isPresent: () => boolean,
	timeoutMs: number,
): Effect.Effect<boolean> =>
	Effect.suspend(() =>
		isPresent()
			? Effect.fail(new StillPresent("still present"))
			: Effect.succeed(true),
	).pipe(
		Effect.retry({
			schedule: Schedule.spaced(POLL_INTERVAL_MS).pipe(
				Schedule.upTo({ duration: timeoutMs }),
			),
			while: (error) => error._tag === "StillPresent",
		}),
		Effect.catchTag("StillPresent", () => Effect.sync(() => !isPresent())),
	)

const killPid = (
	pid: number,
	signal: NodeJS.Signals,
): Effect.Effect<void, DaemonError> =>
	Effect.tryPromise({
		try: async () => {
			try {
				process.kill(pid, signal)
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "ESRCH") throw error
			}
		},
		catch: toDaemonError,
	})

const workdirMatches = (targetWorkdir: string, daemonWorkdir: string) => {
	const normalizedTarget = targetWorkdir.endsWith(path.sep)
		? targetWorkdir
		: `${targetWorkdir}${path.sep}`
	const normalizedDaemon = daemonWorkdir.endsWith(path.sep)
		? daemonWorkdir
		: `${daemonWorkdir}${path.sep}`
	return (
		normalizedTarget === normalizedDaemon ||
		normalizedTarget.startsWith(normalizedDaemon)
	)
}

const pickByUrl = (
	entries: readonly RegistryEntry[],
	baseUrl: string,
	databasePath: string,
) => {
	return (
		entries
			.filter((entry) => {
				return (
					entry.url === baseUrl &&
					(entry.databasePath === undefined ||
						entry.databasePath === databasePath)
				)
			})
			.sort(
				(a, b) =>
					Number(b.databasePath === databasePath) -
					Number(a.databasePath === databasePath),
			)[0] ?? null
	)
}

const expectedEnv = (config: DaemonConfig, instanceId?: string) => ({
	MOTEL_RUNTIME_DIR: config.runtimeDir,
	...(instanceId ? { MOTEL_DAEMON_INSTANCE_ID: instanceId } : {}),
	MOTEL_OTEL_BASE_URL: config.baseUrl,
	MOTEL_OTEL_QUERY_URL: config.baseUrl,
	MOTEL_OTEL_HOST: config.host,
	MOTEL_OTEL_PORT: String(config.port),
	MOTEL_OTEL_DB_PATH: config.databasePath,
	MOTEL_OTEL_EXPORTER_URL: `${config.baseUrl}/v1/traces`,
	MOTEL_OTEL_LOGS_EXPORTER_URL: `${config.baseUrl}/v1/logs`,
})

export const createDaemonManager = (
	options: DaemonOptions = {},
): DaemonManager => {
	const config = resolveConfig(options)
	const lockRecoveryPath = `${config.lockPath}.recovery`
	const startTimeoutMs = options.startTimeoutMs ?? START_TIMEOUT_MS
	const lockTimeoutMs = options.lockTimeoutMs ?? LOCK_TIMEOUT_MS
	const statusTimeoutMs = options.statusTimeoutMs ?? HEALTH_FAST_TIMEOUT_MS
	const gracefulStopTimeoutMs = options.gracefulStopTimeoutMs ?? STOP_TIMEOUT_MS
	const forceStopTimeoutMs = options.forceStopTimeoutMs ?? 2_000
	const readRegistryEntry = () =>
		pickByUrl(
			listAliveEntries(config.runtimeDir),
			config.baseUrl,
			config.databasePath,
		)

	const fetchJson = async (
		pathname: string,
		timeoutMs: number,
		accept: (status: number) => boolean,
	): Promise<unknown> => {
		const response = await fetch(`${config.baseUrl}${pathname}`, {
			signal: AbortSignal.timeout(timeoutMs),
		})
		if (!accept(response.status)) return undefined
		return await response.json()
	}

	const fetchHealth = async (
		timeoutMs: number = HEALTH_FAST_TIMEOUT_MS,
	): Promise<HealthPayload | null> => {
		try {
			const body = await fetchJson(
				"/api/health",
				timeoutMs,
				(status) => status >= 200 && status < 300,
			)
			if (body === undefined) return null
			const health = Schema.decodeUnknownSync(HealthPayload)(body)
			return health.ok ? health : null
		} catch {
			return null
		}
	}

	const fetchHealthEffect = (
		timeoutMs: number = HEALTH_FAST_TIMEOUT_MS,
	): Effect.Effect<HealthPayload | null> =>
		Effect.promise(() => fetchHealth(timeoutMs))

	const fetchReadiness = async (
		timeoutMs: number,
		enabled: boolean,
	): Promise<IngestReadiness | undefined> => {
		if (!enabled) return undefined
		try {
			const body = await fetchJson(
				"/api/readiness",
				timeoutMs,
				(status) => status === 200 || status === 503,
			)
			if (body === undefined) return undefined
			return Schema.decodeUnknownSync(IngestReadiness)(body)
		} catch {
			return undefined
		}
	}

	const waitForIngestReady = (
		timeoutMs: number = INGEST_READY_TIMEOUT_MS,
	): Effect.Effect<boolean> => {
		const poll = Effect.gen(function* () {
			const health = yield* fetchHealthEffect()
			if (!health) return false
			if (health.ingest === undefined || health.ingest === "ready") return true
			return yield* Effect.fail(new NotReadyYet("ingest not ready"))
		})
		return poll.pipe(
			Effect.retry({
				schedule: Schedule.spaced(POLL_INTERVAL_MS).pipe(
					Schedule.upTo({ duration: timeoutMs }),
				),
				while: (error) => error._tag === "NotReadyYet",
			}),
			Effect.catchTag("NotReadyYet", () => Effect.succeed(false)),
		)
	}

	const describeManagedMismatch = (health: HealthPayload) => {
		if (health.service !== MOTEL_SERVICE_ID) {
			return `Port ${config.port} is in use by ${health.service}, not ${MOTEL_SERVICE_ID}.`
		}
		if (health.databasePath !== config.databasePath) {
			return `Port ${config.port} is serving motel with ${health.databasePath}, expected ${config.databasePath}.`
		}
		return null
	}

	const readLock = async (): Promise<LockPayload | null> => {
		try {
			const raw = await fsp.readFile(config.lockPath, "utf8")
			return Schema.decodeUnknownSync(LockPayload)(JSON.parse(raw))
		} catch {
			return null
		}
	}

	const tryRecoverStaleLock = async (): Promise<boolean> => {
		try {
			await fsp.mkdir(lockRecoveryPath)
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === "EEXIST") return false
			throw error
		}
		try {
			const current = await readLock()
			if (!current) {
				await fsp.rm(config.lockPath, { force: true })
				return true
			}
			if (
				current.processIdentity
					? processIdentity(current.pid) === current.processIdentity
					: isAlive(current.pid)
			)
				return false
			await fsp.rm(config.lockPath, { force: true })
			return true
		} finally {
			await fsp
				.rm(lockRecoveryPath, { recursive: true, force: true })
				.catch(() => undefined)
		}
	}

	const releaseLock = (): Effect.Effect<void> =>
		Effect.promise(() =>
			fsp.rm(config.lockPath, { force: true }).catch(() => undefined),
		)

	const acquireStartupLock: Effect.Effect<void, DaemonError> = Effect.gen(
		function* () {
			const deadline = (yield* Clock.currentTimeMillis) + lockTimeoutMs
			yield* Effect.tryPromise({
				try: () => fsp.mkdir(config.runtimeDir, { recursive: true }),
				catch: toDaemonError,
			})
			const contents = JSON.stringify({
				pid: process.pid,
				createdAt: new Date().toISOString(),
				processIdentity: processIdentity(process.pid) ?? undefined,
			} satisfies LockPayload)
			const tmpPath = `${config.lockPath}.tmp-${process.pid}-${crypto.randomUUID()}`
			let acquired = false
			let expired = false
			yield* Effect.gen(function* () {
				yield* Effect.tryPromise({
					try: () =>
						fsp.writeFile(tmpPath, contents, {
							encoding: "utf8",
							flag: "wx",
						}),
					catch: toDaemonError,
				})
				yield* Effect.whileLoop({
					while: () => !acquired && !expired,
					body: () =>
						Effect.gen(function* () {
							if ((yield* Clock.currentTimeMillis) >= deadline) {
								expired = true
								return
							}
							const linked = yield* Effect.tryPromise({
								try: () => fsp.link(tmpPath, config.lockPath),
								catch: (error) => error as NodeJS.ErrnoException,
							}).pipe(Effect.result)
							if (linked._tag === "Success") {
								acquired = true
								return
							}
							if (linked.failure.code !== "EEXIST") {
								return yield* Effect.fail(toDaemonError(linked.failure))
							}
							if (
								yield* Effect.tryPromise({
									try: () => tryRecoverStaleLock(),
									catch: toDaemonError,
								})
							)
								return
							yield* Effect.sleep(POLL_INTERVAL_MS)
						}),
					step: () => {},
				})
			}).pipe(
				Effect.ensuring(
					Effect.promise(() =>
						fsp.rm(tmpPath, { force: true }).catch(() => undefined),
					),
				),
			)
			if (!acquired) {
				return yield* Effect.fail(
					new DaemonError(
						`Timed out waiting for daemon startup lock at ${config.lockPath}`,
					),
				)
			}
		},
	)

	const openLogFile = (): Effect.Effect<number, DaemonError> =>
		Effect.gen(function* () {
			yield* Effect.tryPromise({
				try: () => fsp.mkdir(config.runtimeDir, { recursive: true }),
				catch: toDaemonError,
			})
			return yield* Effect.tryPromise({
				try: async () => fs.openSync(config.logPath, "a"),
				catch: toDaemonError,
			})
		})

	const waitForHealthy = (
		pid: number,
		instanceId: string,
	): Effect.Effect<HealthPayload, DaemonError> => {
		const poll = Effect.gen(function* () {
			const health = yield* fetchHealthEffect()
			if (health) {
				const mismatch = describeManagedMismatch(health)
				if (mismatch) return yield* Effect.fail(new DaemonError(mismatch))
				const registry = yield* Effect.sync(readRegistryEntry)
				if (
					health.pid === pid &&
					health.instanceId === instanceId &&
					registry?.pid === pid &&
					registry.instanceId === instanceId &&
					isManagedDaemonProcess(registry) &&
					(health.ingest === undefined || health.ingest === "ready")
				)
					return health
			}
			if (!isAlive(pid)) {
				return yield* Effect.fail(
					new DaemonError(
						`Daemon process ${pid} exited before becoming healthy. See ${config.logPath}.`,
					),
				)
			}
			return yield* Effect.fail(new NotHealthyYet("not healthy yet"))
		})
		return poll.pipe(
			Effect.retry({
				schedule: Schedule.spaced(START_POLL_INTERVAL_MS).pipe(
					Schedule.upTo({ duration: startTimeoutMs }),
				),
				while: (error) => error._tag === "NotHealthyYet",
			}),
			Effect.catchTag("NotHealthyYet", () =>
				Effect.fail(
					new DaemonError(
						`Timed out waiting for daemon health at ${config.baseUrl}/api/health. See ${config.logPath}.`,
					),
				),
			),
		)
	}

	const stopPid = (entry: RegistryEntry): Effect.Effect<void, DaemonError> =>
		Effect.uninterruptible(
			Effect.gen(function* () {
				if (!isManagedDaemonProcess(entry)) {
					return yield* Effect.fail(
						new DaemonError(
							`Refusing to stop pid ${entry.pid}: registry identity does not match the running managed daemon.`,
						),
					)
				}
				yield* killPid(entry.pid, "SIGTERM")
				if (
					!(yield* waitUntilGone(
						() => isManagedDaemonProcess(entry),
						gracefulStopTimeoutMs,
					))
				) {
					yield* killPid(entry.pid, "SIGKILL")
					if (
						!(yield* waitUntilGone(
							() => isManagedDaemonProcess(entry),
							forceStopTimeoutMs,
						))
					) {
						return yield* Effect.fail(
							new DaemonError(`Timed out force-killing daemon ${entry.pid}.`),
						)
					}
				}
				yield* Effect.sync(() => {
					const current = readRegistryEntry()
					if (
						current?.pid === entry.pid &&
						current.instanceId === entry.instanceId
					)
						removeRegistryEntry(entry.pid, config.runtimeDir)
				})
			}),
		)

	const stopSpawnedProcess = (
		pid: number,
		identity: string | null,
	): Effect.Effect<void> =>
		Effect.gen(function* () {
			const entry = yield* Effect.sync(readRegistryEntry)
			if (entry?.pid === pid) {
				yield* stopPid(entry).pipe(Effect.ignore)
				return
			}
			if (identity === null || processIdentity(pid) !== identity) return
			yield* killPid(pid, "SIGTERM").pipe(Effect.ignore)
			if (
				!(yield* waitUntilGone(
					() => processIdentity(pid) === identity,
					gracefulStopTimeoutMs,
				))
			)
				yield* killPid(pid, "SIGKILL").pipe(Effect.ignore)
		})

	const getStatus = (
		timeoutMs: number = HEALTH_FAST_TIMEOUT_MS,
	): Effect.Effect<DaemonStatus> =>
		Effect.gen(function* () {
			const registry = yield* Effect.sync(readRegistryEntry)
			const health = yield* fetchHealthEffect(timeoutMs)
			if (!health) {
				return {
					running: false,
					managed: false,
					service: null,
					pid: registry?.pid ?? null,
					url: config.baseUrl,
					databasePath: config.databasePath,
					workdir: registry?.workdir ?? null,
					startedAt: registry?.startedAt ?? null,
					version: registry?.version ?? null,
					sameWorkdir: registry
						? workdirMatches(config.workdir, registry.workdir)
						: false,
					reason: registry
						? "Registry entry exists but daemon is not healthy."
						: null,
					logPath: config.logPath,
					lockPath: config.lockPath,
					registryPid: registry?.pid ?? null,
					ingest: null,
				}
			}

			const mismatch = describeManagedMismatch(health)
			const managed =
				mismatch === null &&
				registry?.pid === health.pid &&
				registry.instanceId === health.instanceId &&
				isManagedDaemonProcess(registry)
			const readiness = yield* Effect.promise(() =>
				fetchReadiness(timeoutMs, mismatch === null),
			)
			return {
				running: mismatch === null,
				managed,
				service: health.service,
				pid: health.pid,
				url: health.url,
				databasePath: health.databasePath,
				workdir: health.workdir,
				startedAt: health.startedAt,
				version: health.version,
				sameWorkdir: workdirMatches(config.workdir, health.workdir),
				reason:
					mismatch ??
					(managed
						? null
						: "Responsive motel server is not an identity-verified managed daemon."),
				logPath: config.logPath,
				lockPath: config.lockPath,
				registryPid: registry?.pid ?? null,
				ingest: health.ingest ?? "ready",
				readiness,
			}
		})

	const spawnAndWait = (): Effect.Effect<DaemonStatus, DaemonError> =>
		Effect.gen(function* () {
			const logFd = yield* openLogFile()
			const instanceId = crypto.randomUUID()
			const spawned = yield* Effect.gen(function* () {
				const proc = yield* Effect.tryPromise({
					try: async () =>
						Bun.spawn({
							cmd: [process.execPath, "run", config.serverEntry],
							cwd: config.workdir,
							detached: true,
							env: {
								...process.env,
								...expectedEnv(config, instanceId),
							},
							stdio: ["ignore", logFd, logFd],
						}),
					catch: toDaemonError,
				})
				const pid = proc.pid
				const identity = processIdentity(pid)
				proc.unref()
				return { pid, identity }
			}).pipe(Effect.ensuring(Effect.sync(() => fs.closeSync(logFd))))

			const health = yield* waitForHealthy(spawned.pid, instanceId).pipe(
				Effect.onError(() => stopSpawnedProcess(spawned.pid, spawned.identity)),
			)
			return {
				running: true,
				managed: true,
				service: health.service,
				pid: health.pid,
				url: health.url,
				databasePath: health.databasePath,
				workdir: health.workdir,
				startedAt: health.startedAt,
				version: health.version,
				sameWorkdir: workdirMatches(config.workdir, health.workdir),
				reason: null,
				logPath: config.logPath,
				lockPath: config.lockPath,
				registryPid: health.pid,
				ingest: "ready",
			}
		})

	const ensure = (): Effect.Effect<DaemonStatus, DaemonError> =>
		Effect.gen(function* () {
			const existing = yield* getStatus(HEALTH_PATIENT_TIMEOUT_MS)
			const existingEntry = yield* Effect.sync(readRegistryEntry)
			if (existing.managed && existing.running) {
				if (existing.pid !== process.pid)
					yield* waitForIngestReady().pipe(Effect.ignore)
				return existing
			}
			if (
				!existing.running &&
				existingEntry &&
				isManagedDaemonProcess(existingEntry)
			)
				yield* stopPid(existingEntry)
			if (existing.service !== null && existing.reason) {
				return yield* Effect.fail(new DaemonError(existing.reason))
			}

			return yield* Effect.scoped(
				Effect.gen(function* () {
					yield* Effect.acquireRelease(acquireStartupLock, releaseLock, {
						interruptible: false,
					})
					const rechecked = yield* getStatus(HEALTH_PATIENT_TIMEOUT_MS)
					if (rechecked.managed && rechecked.running) {
						if (rechecked.pid !== process.pid)
							yield* waitForIngestReady().pipe(Effect.ignore)
						return rechecked
					}
					if (rechecked.service !== null && rechecked.reason) {
						return yield* Effect.fail(new DaemonError(rechecked.reason))
					}
					return yield* spawnAndWait()
				}),
			)
		})

	const stop = (): Effect.Effect<DaemonStatus, DaemonError> =>
		Effect.gen(function* () {
			const status = yield* getStatus()
			if (status.pid === null) return status
			if (status.service !== null && status.service !== MOTEL_SERVICE_ID) {
				return yield* Effect.fail(
					new DaemonError(
						`Refusing to stop non-motel service ${status.service} on ${status.url}.`,
					),
				)
			}
			const entry = yield* Effect.sync(readRegistryEntry)
			if (!entry || entry.pid !== status.pid)
				return yield* Effect.fail(
					new DaemonError(
						`Refusing to stop pid ${status.pid}: no matching managed registry entry.`,
					),
				)
			yield* stopPid(entry)
			return yield* getStatus()
		})

	return {
		applyEnv: Effect.sync(() => {
			for (const [key, value] of Object.entries(expectedEnv(config))) {
				process.env[key] = value
			}
		}),
		getStatus: Effect.fn("DaemonManager.getStatus")(() =>
			getStatus(statusTimeoutMs),
		)(),
		ensure: Effect.fn("DaemonManager.ensure")(ensure)(),
		stop: Effect.fn("DaemonManager.stop")(stop)(),
	}
}

export const applyManagedDaemonEnv = Effect.suspend(
	() => createDaemonManager().applyEnv,
)
export const getManagedDaemonStatus = Effect.suspend(
	() => createDaemonManager().getStatus,
)
export const ensureManagedDaemon = Effect.suspend(
	() => createDaemonManager().ensure,
)
export const stopManagedDaemon = Effect.suspend(
	() => createDaemonManager().stop,
)
