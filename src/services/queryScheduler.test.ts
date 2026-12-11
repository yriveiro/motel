import { Database } from "bun:sqlite"
import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import {
	QueryDeadlineExceeded,
	QueryOverloaded,
	QueryUnavailable,
} from "./queryRpc.ts"
import { QueryScheduler } from "./queryScheduler.ts"
import { QuerySchedulerTestGroup } from "./querySchedulerTestGroup.ts"
import { StoreBackend } from "./TelemetryStore.ts"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const checkpointPassive = (db: Database) => {
	const row = db.query("PRAGMA wal_checkpoint(PASSIVE)").get() as {
		readonly busy: number
		readonly log: number
		readonly checkpointed: number
	} | null
	return { deferred: row !== null && row.checkpointed < row.log }
}

type TestScheduler = QueryScheduler<typeof QuerySchedulerTestGroup>
const slow = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.slow(undefined), signal)
const medium = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.medium(undefined), signal)
const short = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.short(undefined), signal)
const pid = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.pid(undefined), signal)
const boom = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.boom(undefined), signal)
const record = (s: TestScheduler, name: string, signal: AbortSignal) =>
	s.execute((c) => c.record({ name }), signal)
const dbPath = (s: TestScheduler, signal: AbortSignal) =>
	s.execute((c) => c.dbPath(undefined), signal)

const fixture = (capacity = 2, deadlineMs = 800) => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-cancel-"))
	const path = join(root, "db.sqlite")
	const events = join(root, "events")
	writeFileSync(events, "")
	const db = new Database(path)
	db.exec(
		"PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES(1); PRAGMA wal_checkpoint(PASSIVE)",
	)
	const scheduler = new QueryScheduler({
		group: QuerySchedulerTestGroup,
		workerEntry: new URL("./querySchedulerTestWorker.ts", import.meta.url),
		environment: {
			MOTEL_QS_TEST_DB: path,
			MOTEL_OTEL_DB_PATH: path,
			MOTEL_QS_TEST_EVENTS: events,
		},
		capacity,
		deadlineMs,
		readyCheck: (client) => Effect.runPromise(client.ping(undefined)),
	})
	const held = async () => {
		for (
			let i = 0;
			i < 100 && !readFileSync(events, "utf8").includes("reader-held");
			i++
		)
			await sleep(5)
		expect(readFileSync(events, "utf8")).toContain("reader-held")
	}
	return {
		scheduler,
		db,
		held,
		events: () => readFileSync(events, "utf8"),
		close: async () => {
			await scheduler.close()
			db.close()
			rmSync(root, { recursive: true, force: true })
		},
	}
}

test("deadline stops executing SQLite, releases its reader, and allows the next useful query", async () => {
	const f = fixture()
	try {
		const slowResult = slow(f.scheduler, new AbortController().signal).catch(
			(error) => error,
		)
		await f.held()
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(200)
		const next = short(f.scheduler, new AbortController().signal)
		await expect(
			record(f.scheduler, "overflow", new AbortController().signal),
		).rejects.toBeInstanceOf(QueryOverloaded)
		expect(await slowResult).toBeInstanceOf(QueryDeadlineExceeded)
		expect(checkpointPassive(f.db).deferred).toBe(false)
		expect(await next).toEqual({ n: 2 })
		expect(f.events()).not.toContain("overflow")
	} finally {
		await f.close()
	}
}, 5000)

test("cancelling queued work prevents dispatch; an aborted active query keeps its reader until its deadline", async () => {
	const f = fixture()
	try {
		const active = new AbortController()
		const slowResult = slow(f.scheduler, active.signal).catch((error) => error)
		await f.held()
		const queued = new AbortController()
		const obsolete = record(f.scheduler, "obsolete", queued.signal).catch(
			(error) => error,
		)
		queued.abort()
		expect(await obsolete).toBeInstanceOf(QueryUnavailable)
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		const aborted = Date.now()
		active.abort()
		expect(await slowResult).toBeInstanceOf(QueryUnavailable)
		expect(Date.now() - aborted).toBeLessThan(100)
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(900)
		expect(checkpointPassive(f.db).deferred).toBe(false)
		expect(await short(f.scheduler, new AbortController().signal)).toEqual({
			n: 2,
		})
		expect(f.events()).not.toContain("obsolete")
	} finally {
		await f.close()
	}
}, 5000)

test("a caller abort leaves the query process warm for the next query", async () => {
	const f = fixture(2, 2000)
	try {
		const token = await pid(f.scheduler, new AbortController().signal)
		const caller = new AbortController()
		const mediumResult = medium(f.scheduler, caller.signal).catch(
			(error) => error,
		)
		await sleep(50)
		caller.abort()
		expect(await mediumResult).toBeInstanceOf(QueryUnavailable)
		expect(await pid(f.scheduler, new AbortController().signal)).toEqual(token)
	} finally {
		await f.close()
	}
}, 5000)

test("an abort during worker startup is never dispatched and leaves the process warm", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-slow-start-"))
	const events = join(root, "events")
	writeFileSync(events, "")
	const scheduler = new QueryScheduler({
		group: QuerySchedulerTestGroup,
		workerEntry: new URL("./querySchedulerTestWorker.ts", import.meta.url),
		environment: {
			MOTEL_QS_TEST_EVENTS: events,
			MOTEL_QS_TEST_START_DELAY_MS: "300",
		},
		capacity: 2,
		deadlineMs: 2000,
		readyCheck: (client) => Effect.runPromise(client.ping(undefined)),
	})
	try {
		const caller = new AbortController()
		const startup = record(scheduler, "never-dispatched", caller.signal).catch(
			(error) => error,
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
		caller.abort()
		expect(await startup).toBeInstanceOf(QueryUnavailable)
		expect(Date.now() - aborted).toBeLessThan(100)
		await sleep(400)
		expect(readFileSync(events, "utf8")).not.toContain("never-dispatched")
		expect(await pid(scheduler, new AbortController().signal)).toEqual({
			token: startedToken,
		})
	} finally {
		await scheduler.close()
		rmSync(root, { recursive: true, force: true })
	}
}, 5000)

test("expired queued requests are removed before a replacement process can dispatch them", async () => {
	const f = fixture(4, 400)
	try {
		const queries = [
			slow(f.scheduler, new AbortController().signal),
			record(f.scheduler, "expired-one", new AbortController().signal),
			record(f.scheduler, "expired-two", new AbortController().signal),
			record(f.scheduler, "expired-three", new AbortController().signal),
		].map((p) => p.catch((error) => error))
		const results = await Promise.all(queries)
		for (const result of results)
			expect(result).toBeInstanceOf(QueryDeadlineExceeded)
		expect(f.events()).not.toContain("expired-")
		expect(await short(f.scheduler, new AbortController().signal)).toEqual({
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
	const scheduler = new QueryScheduler({
		group: QuerySchedulerTestGroup,
		workerEntry: new URL("./querySchedulerTestWorker.ts", import.meta.url),
		environment: {
			MOTEL_OTEL_DB_PATH: databasePath,
			MOTEL_QS_TEST_EVENTS: events,
		},
		capacity: 1,
		deadlineMs: 2000,
		readyCheck: (client) => Effect.runPromise(client.ping(undefined)),
	})
	try {
		expect(await dbPath(scheduler, new AbortController().signal)).toEqual({
			path: databasePath,
		})
	} finally {
		await scheduler.close()
		rmSync(root, { recursive: true, force: true })
	}
})

test("closed and pre-aborted admission reject without dispatch", async () => {
	const f = fixture(2, 2000)
	try {
		const pre = new AbortController()
		pre.abort()
		await expect(
			record(f.scheduler, "pre-aborted", pre.signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
		expect(f.events()).not.toContain("pre-aborted")
		await f.scheduler.close()
		await expect(
			record(f.scheduler, "after-close", new AbortController().signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
		expect(f.events()).not.toContain("after-close")
		await f.scheduler.close()
	} finally {
		await f.close()
	}
}, 5000)

test("close while active rejects outstanding work and stops the generation", async () => {
	const f = fixture(3, 5000)
	try {
		const slowResult = slow(f.scheduler, new AbortController().signal).catch(
			(error) => error,
		)
		await f.held()
		const queued = record(
			f.scheduler,
			"queued-at-close",
			new AbortController().signal,
		).catch((error) => error)
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await f.scheduler.close()
		expect(await slowResult).toBeInstanceOf(QueryUnavailable)
		expect(await queued).toBeInstanceOf(QueryUnavailable)
		expect(f.events()).not.toContain("queued-at-close")
		expect(checkpointPassive(f.db).deferred).toBe(false)
	} finally {
		await f.close()
	}
}, 5000)

test("an abandoned active query keeps its capacity slot until its deadline kills the generation", async () => {
	const f = fixture(1, 800)
	try {
		const caller = new AbortController()
		const slowResult = slow(f.scheduler, caller.signal).catch((error) => error)
		await f.held()
		caller.abort()
		expect(await slowResult).toBeInstanceOf(QueryUnavailable)
		await expect(
			short(f.scheduler, new AbortController().signal),
		).rejects.toBeInstanceOf(QueryOverloaded)
		await sleep(1100)
		expect(await short(f.scheduler, new AbortController().signal)).toEqual({
			n: 1,
		})
	} finally {
		await f.close()
	}
}, 5000)

test("queued queries dispatch in FIFO order", async () => {
	const f = fixture(3, 2000)
	try {
		const first = medium(f.scheduler, new AbortController().signal)
		const second = record(
			f.scheduler,
			"first-queued",
			new AbortController().signal,
		)
		const third = record(
			f.scheduler,
			"second-queued",
			new AbortController().signal,
		)
		await Promise.all([first, second, third])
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
	const f = fixture(2, 2000)
	try {
		const token = await pid(f.scheduler, new AbortController().signal)
		const boomResult = await boom(
			f.scheduler,
			new AbortController().signal,
		).catch((error) => error)
		expect(boomResult).toBeInstanceOf(StoreBackend)
		expect((boomResult as Error).message).toContain("boom-failure")
		expect(await pid(f.scheduler, new AbortController().signal)).toEqual(token)
	} finally {
		await f.close()
	}
}, 5000)

test("a worker that exits before ready rejects as unavailable and does not wedge the scheduler", async () => {
	const scheduler = new QueryScheduler({
		group: QuerySchedulerTestGroup,
		workerEntry: new URL("./querySchedulerCrashWorker.ts", import.meta.url),
		capacity: 2,
		deadlineMs: 2000,
		readyCheck: (client) => Effect.runPromise(client.ping(undefined)),
	})
	try {
		await expect(
			short(scheduler, new AbortController().signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
		await expect(
			short(scheduler, new AbortController().signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
	} finally {
		await scheduler.close()
	}
}, 5000)
