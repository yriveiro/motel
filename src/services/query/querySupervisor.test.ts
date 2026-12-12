import { Database } from "bun:sqlite"
import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Cause, Effect, Exit, Fiber, ManagedRuntime } from "effect"
import { StoreBackend } from "../telemetry/TelemetryStore.ts"
import { makeQuerySupervisor, type SupervisorFor } from "./QuerySupervisor.ts"
import { QuerySchedulerTestGroup } from "./querySchedulerTestGroup.ts"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./supervisorErrors.ts"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const checkpointPassive = (db: Database) => {
	const row = db.query("PRAGMA wal_checkpoint(PASSIVE)").get() as {
		readonly busy: number
		readonly log: number
		readonly checkpointed: number
	} | null
	return { deferred: row !== null && row.checkpointed < row.log }
}

type TestSupervisor = SupervisorFor<typeof QuerySchedulerTestGroup>
type TestRuntime = ManagedRuntime.ManagedRuntime<TestSupervisor, never>

const awaitExit = <A, E>(fiber: Fiber.Fiber<A, E>) =>
	Effect.runPromise(Fiber.await(fiber))
const failureIs = <A, E>(
	exit: Exit.Exit<A, E>,
	cls: new (...args: never[]) => unknown,
) => Exit.isFailure(exit) && Cause.squash(exit.cause) instanceof cls
const isInterruptedExit = <A, E>(exit: Exit.Exit<A, E>): boolean =>
	Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)
const successValue = <A, E>(exit: Exit.Exit<A, E>): A => {
	if (Exit.isSuccess(exit)) return exit.value
	throw Cause.squash(exit.cause)
}

const makeSupervisorRuntime = (
	capacity: number,
	deadlineMs: number,
	workerEntry: URL,
	environment?: Record<string, string>,
) => {
	const made = makeQuerySupervisor({
		group: QuerySchedulerTestGroup,
		workerEntry,
		environment,
		capacity,
		deadlineMs,
		readyCheck: (client) => client.ping(undefined),
	})
	const runtime: TestRuntime = ManagedRuntime.make(made.layer)
	return { runtime, tag: made.tag }
}

const getSupervisor = async (runtime: TestRuntime, tag: never) =>
	runtime.runPromise(
		Effect.gen(function* () {
			return yield* tag as Effect.Effect<TestSupervisor>
		}),
	)

const fixture = async (capacity = 2, deadlineMs = 800) => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-cancel-"))
	const path = join(root, "db.sqlite")
	const events = join(root, "events")
	writeFileSync(events, "")
	const db = new Database(path)
	db.exec(
		"PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES(1); PRAGMA wal_checkpoint(PASSIVE)",
	)
	const { runtime, tag } = makeSupervisorRuntime(
		capacity,
		deadlineMs,
		new URL("./querySchedulerTestWorker.ts", import.meta.url),
		{
			MOTEL_QS_TEST_DB: path,
			MOTEL_OTEL_DB_PATH: path,
			MOTEL_QS_TEST_EVENTS: events,
		},
	)
	const supervisor = await getSupervisor(runtime, tag as never)
	const held = async () => {
		for (
			let i = 0;
			i < 100 && !readFileSync(events, "utf8").includes("reader-held");
			i++
		)
			await sleep(5)
		expect(readFileSync(events, "utf8")).toContain("reader-held")
	}
	let closed = false
	return {
		runtime,
		supervisor,
		db,
		held,
		events: () => readFileSync(events, "utf8"),
		submit: <A, E>(effect: Effect.Effect<A, E>) =>
			runtime.runPromiseExit(effect),
		fork: <A, E>(effect: Effect.Effect<A, E>) => Effect.runFork(effect),
		close: async () => {
			if (!closed) {
				closed = true
				await runtime.dispose()
			}
			db.close()
			rmSync(root, { recursive: true, force: true })
		},
	}
}

const slowOp = (s: TestSupervisor) => s.submit((c) => c.slow(undefined))
const mediumOp = (s: TestSupervisor) => s.submit((c) => c.medium(undefined))
const shortOp = (s: TestSupervisor) => s.submit((c) => c.short(undefined))
const pidOp = (s: TestSupervisor) => s.submit((c) => c.pid(undefined))
const boomOp = (s: TestSupervisor) => s.submit((c) => c.boom(undefined))
const recordOp = (s: TestSupervisor, name: string) =>
	s.submit((c) => c.record({ name }))
const dbPathOp = (s: TestSupervisor) => s.submit((c) => c.dbPath(undefined))

test("deadline stops executing SQLite, releases its reader, and allows the next useful query", async () => {
	const f = await fixture()
	try {
		const slowFiber = f.fork(slowOp(f.supervisor))
		await f.held()
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(200)
		const nextFiber = f.fork(shortOp(f.supervisor))
		const overflowExit = await f.submit(recordOp(f.supervisor, "overflow"))
		expect(failureIs(overflowExit, QueryOverloaded)).toBe(true)
		expect(failureIs(await awaitExit(slowFiber), QueryDeadlineExceeded)).toBe(
			true,
		)
		expect(checkpointPassive(f.db).deferred).toBe(false)
		expect(successValue(await awaitExit(nextFiber))).toEqual({ n: 2 })
		expect(f.events()).not.toContain("overflow")
	} finally {
		await f.close()
	}
}, 5000)

test("interrupting queued work prevents dispatch; an interrupted active query keeps its reader until its deadline", async () => {
	const f = await fixture()
	try {
		const slowFiber = f.fork(slowOp(f.supervisor))
		await f.held()
		const queuedFiber = f.fork(recordOp(f.supervisor, "obsolete"))
		await Effect.runPromise(Fiber.interrupt(queuedFiber))
		const queuedExit = await awaitExit(queuedFiber)
		expect(isInterruptedExit(queuedExit)).toBe(true)
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		const aborted = Date.now()
		await Effect.runPromise(Fiber.interrupt(slowFiber))
		const slowExit = await awaitExit(slowFiber)
		expect(isInterruptedExit(slowExit)).toBe(true)
		expect(Date.now() - aborted).toBeLessThan(100)
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(900)
		expect(checkpointPassive(f.db).deferred).toBe(false)
		expect(successValue(await f.submit(shortOp(f.supervisor)))).toEqual({
			n: 2,
		})
		expect(f.events()).not.toContain("obsolete")
	} finally {
		await f.close()
	}
}, 5000)

test("a caller interrupt leaves the query process warm for the next query", async () => {
	const f = await fixture(2, 2000)
	try {
		const token = successValue(await f.submit(pidOp(f.supervisor)))
		const mediumFiber = f.fork(mediumOp(f.supervisor))
		await sleep(50)
		await Effect.runPromise(Fiber.interrupt(mediumFiber))
		const mediumExit = await awaitExit(mediumFiber)
		expect(isInterruptedExit(mediumExit)).toBe(true)
		expect(successValue(await f.submit(pidOp(f.supervisor)))).toEqual(token)
	} finally {
		await f.close()
	}
}, 5000)

test("an interrupt during worker startup is never dispatched and leaves the process warm", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-slow-start-"))
	const events = join(root, "events")
	writeFileSync(events, "")
	const { runtime, tag } = makeSupervisorRuntime(
		2,
		2000,
		new URL("./querySchedulerTestWorker.ts", import.meta.url),
		{
			MOTEL_QS_TEST_EVENTS: events,
			MOTEL_QS_TEST_START_DELAY_MS: "300",
		},
	)
	const supervisor = await getSupervisor(runtime, tag as never)
	try {
		const startupFiber = runtime.runFork(
			recordOp(supervisor, "never-dispatched"),
		)
		for (
			let i = 0;
			i < 100 && !readFileSync(events, "utf8").includes("token:");
			i++
		)
			await sleep(5)
		const started = readFileSync(events, "utf8")
		expect(started).toContain("token:")
		const startedToken = started.split("\n")[0]?.slice("token:".length)
		const aborted = Date.now()
		await Effect.runPromise(Fiber.interrupt(startupFiber))
		const startupExit = await awaitExit(startupFiber)
		expect(isInterruptedExit(startupExit)).toBe(true)
		expect(Date.now() - aborted).toBeLessThan(100)
		await sleep(400)
		expect(readFileSync(events, "utf8")).not.toContain("never-dispatched")
		expect(
			successValue(await runtime.runPromiseExit(pidOp(supervisor))),
		).toEqual({
			token: startedToken,
		})
	} finally {
		await runtime.dispose()
		rmSync(root, { recursive: true, force: true })
	}
}, 5000)

test("expired queued requests are removed before a replacement process can dispatch them", async () => {
	const f = await fixture(4, 400)
	try {
		const fibers = [
			f.fork(slowOp(f.supervisor)),
			f.fork(recordOp(f.supervisor, "expired-one")),
			f.fork(recordOp(f.supervisor, "expired-two")),
			f.fork(recordOp(f.supervisor, "expired-three")),
		]
		for (const fiber of fibers)
			expect(failureIs(await awaitExit(fiber), QueryDeadlineExceeded)).toBe(
				true,
			)
		expect(f.events()).not.toContain("expired-")
		expect(successValue(await f.submit(shortOp(f.supervisor)))).toEqual({
			n: 1,
		})
	} finally {
		await f.close()
	}
}, 5000)

test("query processes receive the explicit runtime environment", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-env-"))
	const events = join(root, "events")
	writeFileSync(events, "")
	const databasePath = join(root, "isolated.sqlite")
	const { runtime, tag } = makeSupervisorRuntime(
		1,
		2000,
		new URL("./querySchedulerTestWorker.ts", import.meta.url),
		{
			MOTEL_OTEL_DB_PATH: databasePath,
			MOTEL_QS_TEST_EVENTS: events,
		},
	)
	const supervisor = await getSupervisor(runtime, tag as never)
	try {
		expect(
			successValue(await runtime.runPromiseExit(dbPathOp(supervisor))),
		).toEqual({ path: databasePath })
	} finally {
		await runtime.dispose()
		rmSync(root, { recursive: true, force: true })
	}
})

test("interrupt before dispatch and closed admission reject without dispatch", async () => {
	const f = await fixture(2, 2000)
	try {
		const slowFiber = f.fork(slowOp(f.supervisor))
		await f.held()
		const queuedFiber = f.fork(recordOp(f.supervisor, "pre-interrupted"))
		await Effect.runPromise(Fiber.interrupt(queuedFiber))
		const queuedExit = await awaitExit(queuedFiber)
		expect(isInterruptedExit(queuedExit)).toBe(true)
		expect(f.events()).not.toContain("pre-interrupted")
		await f.runtime.dispose()
		const afterCloseExit = await Effect.runPromiseExit(
			recordOp(f.supervisor, "after-close"),
		)
		expect(failureIs(afterCloseExit, QueryUnavailable)).toBe(true)
		expect(f.events()).not.toContain("after-close")
		const slowExit = await awaitExit(slowFiber)
		expect(failureIs(slowExit, QueryUnavailable)).toBe(true)
	} finally {
		await f.close()
	}
}, 5000)

test("close while active rejects outstanding work and stops the generation", async () => {
	const f = await fixture(3, 5000)
	try {
		const slowFiber = f.fork(slowOp(f.supervisor))
		await f.held()
		const queuedFiber = f.fork(recordOp(f.supervisor, "queued-at-close"))
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await f.runtime.dispose()
		expect(failureIs(await awaitExit(slowFiber), QueryUnavailable)).toBe(true)
		expect(failureIs(await awaitExit(queuedFiber), QueryUnavailable)).toBe(true)
		expect(f.events()).not.toContain("queued-at-close")
		expect(checkpointPassive(f.db).deferred).toBe(false)
	} finally {
		await f.close()
	}
}, 5000)

test("an abandoned active query keeps its capacity slot until its deadline kills the generation", async () => {
	const f = await fixture(1, 800)
	try {
		const slowFiber = f.fork(slowOp(f.supervisor))
		await f.held()
		await Effect.runPromise(Fiber.interrupt(slowFiber))
		const slowExit = await awaitExit(slowFiber)
		expect(isInterruptedExit(slowExit)).toBe(true)
		const overloadedExit = await f.submit(shortOp(f.supervisor))
		expect(failureIs(overloadedExit, QueryOverloaded)).toBe(true)
		await sleep(1100)
		expect(successValue(await f.submit(shortOp(f.supervisor)))).toEqual({
			n: 1,
		})
	} finally {
		await f.close()
	}
}, 5000)

test("queued queries dispatch in FIFO order", async () => {
	const f = await fixture(3, 2000)
	try {
		const first = f.fork(mediumOp(f.supervisor))
		const second = f.fork(recordOp(f.supervisor, "first-queued"))
		const third = f.fork(recordOp(f.supervisor, "second-queued"))
		successValue(await awaitExit(first))
		successValue(await awaitExit(second))
		successValue(await awaitExit(third))
		const events = f.events()
		const order = ["medium", "first-queued", "second-queued"].map((m) =>
			events.indexOf(m),
		)
		expect(order.every((i) => i >= 0)).toBe(true)
		expect(order).toEqual([...order].sort((a, b) => a - b))
	} finally {
		await f.close()
	}
}, 5000)

test("worker error replies reject as StoreBackend and keep the generation warm", async () => {
	const f = await fixture(2, 2000)
	try {
		const token = successValue(await f.submit(pidOp(f.supervisor)))
		const boomExit = await f.submit(boomOp(f.supervisor))
		expect(failureIs(boomExit, StoreBackend)).toBe(true)
		expect(
			(
				Cause.squash(
					(boomExit as Exit.Failure<unknown, unknown>).cause,
				) as Error
			).message,
		).toContain("boom-failure")
		expect(successValue(await f.submit(pidOp(f.supervisor)))).toEqual(token)
	} finally {
		await f.close()
	}
}, 5000)

test("a worker that exits before ready rejects as unavailable and does not wedge the supervisor", async () => {
	const { runtime, tag } = makeSupervisorRuntime(
		2,
		2000,
		new URL("./querySchedulerCrashWorker.ts", import.meta.url),
	)
	const supervisor = await getSupervisor(runtime, tag as never)
	try {
		const firstExit = await runtime.runPromiseExit(shortOp(supervisor))
		expect(failureIs(firstExit, QueryUnavailable)).toBe(true)
		const secondExit = await runtime.runPromiseExit(shortOp(supervisor))
		expect(failureIs(secondExit, QueryUnavailable)).toBe(true)
	} finally {
		await runtime.dispose()
	}
}, 5000)

test("a deadline during worker startup settles as deadline exceeded and the next submit succeeds on a fresh generation", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-slow-deadline-"))
	const events = join(root, "events")
	writeFileSync(events, "")
	const { runtime, tag } = makeSupervisorRuntime(
		2,
		300,
		new URL("./querySchedulerTestWorker.ts", import.meta.url),
		{
			MOTEL_QS_TEST_EVENTS: events,
			MOTEL_QS_TEST_START_DELAY_MS: "500",
			MOTEL_QS_TEST_START_DELAY_ONCE: join(root, "delayed-once"),
		},
	)
	const supervisor = await getSupervisor(runtime, tag as never)
	try {
		const firstFiber = runtime.runFork(shortOp(supervisor))
		const firstExit = await awaitExit(firstFiber)
		expect(failureIs(firstExit, QueryDeadlineExceeded)).toBe(true)
		const secondExit = await runtime.runPromiseExit(shortOp(supervisor))
		expect(Exit.isSuccess(secondExit)).toBe(true)
	} finally {
		await runtime.dispose()
		rmSync(root, { recursive: true, force: true })
	}
}, 5000)
