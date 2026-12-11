import { Database } from "bun:sqlite"
import { expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import {
	QueryDeadlineExceeded,
	QueryError,
	QueryOverloaded,
	QueryUnavailable,
} from "./queryRpc.ts"
import { QueryScheduler } from "./queryScheduler.ts"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const checkpointPassive = (db: Database) => {
	const row = db.query("PRAGMA wal_checkpoint(PASSIVE)").get() as {
		readonly busy: number
		readonly log: number
		readonly checkpointed: number
	} | null
	return { deferred: row !== null && row.checkpointed < row.log }
}
const fixture = (capacity = 2, deadlineMs = 800) => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-cancel-"))
	const path = join(root, "db.sqlite")
	const events = join(root, "events")
	writeFileSync(events, "")
	const db = new Database(path)
	db.exec(
		"PRAGMA journal_mode=WAL; CREATE TABLE t(x); INSERT INTO t VALUES(1); PRAGMA wal_checkpoint(PASSIVE)",
	)
	const worker = join(root, "readonly worker.ts")
	writeFileSync(
		worker,
		`
import { Database } from "bun:sqlite"
import { appendFileSync } from "node:fs"
const db = new Database(${JSON.stringify(path)}, { readonly: true })
process.on("message", request => {
 appendFileSync(${JSON.stringify(events)}, request.method + "\\n")
 if (request.method === "slow") {
  db.exec("BEGIN")
  db.query("SELECT * FROM t").all()
  appendFileSync(${JSON.stringify(events)}, "reader-held\\n")
  db.query("WITH RECURSIVE n(x) AS (VALUES(0) UNION ALL SELECT x+1 FROM n WHERE x<1000000000) SELECT sum(x) FROM n").get()
 }
 if (request.method === "medium") { const end = Date.now() + 200; while (Date.now() < end) {} }
 if (request.method === "boom") { process.send({_tag:"error", id:request.id, message:"boom-failure"}); return }
 process.send({_tag:"result", id:request.id, value:request.method === "pid" ? process.pid : db.query("SELECT count(*) AS n FROM t").get()})
})
process.send({_tag:"ready"})
`,
	)
	const scheduler = new QueryScheduler({
		workerUrl: pathToFileURL(worker),
		capacity,
		deadlineMs,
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
		const slow = f.scheduler
			.query("slow", [], new AbortController().signal)
			.catch((error) => error)
		await f.held()
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(200)
		const next = f.scheduler.query("short", [], new AbortController().signal)
		await expect(
			f.scheduler.query("overflow", [], new AbortController().signal),
		).rejects.toBeInstanceOf(QueryOverloaded)
		expect(await slow).toBeInstanceOf(QueryDeadlineExceeded)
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
		const slow = f.scheduler
			.query("slow", [], active.signal)
			.catch((error) => error)
		await f.held()
		const queued = new AbortController()
		const obsolete = f.scheduler
			.query("obsolete", [], queued.signal)
			.catch((error) => error)
		queued.abort()
		expect(await obsolete).toBeInstanceOf(QueryUnavailable)
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		const aborted = Date.now()
		active.abort()
		expect(await slow).toBeInstanceOf(QueryUnavailable)
		expect(Date.now() - aborted).toBeLessThan(100)
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await sleep(900)
		expect(checkpointPassive(f.db).deferred).toBe(false)
		expect(
			await f.scheduler.query("short", [], new AbortController().signal),
		).toEqual({ n: 2 })
		expect(f.events()).not.toContain("obsolete")
	} finally {
		await f.close()
	}
}, 5000)

test("a caller abort leaves the query process warm for the next query", async () => {
	const f = fixture(2, 2000)
	try {
		const pid = await f.scheduler.query("pid", [], new AbortController().signal)
		const caller = new AbortController()
		const medium = f.scheduler
			.query("medium", [], caller.signal)
			.catch((error) => error)
		await sleep(50)
		caller.abort()
		expect(await medium).toBeInstanceOf(QueryUnavailable)
		expect(
			await f.scheduler.query("pid", [], new AbortController().signal),
		).toBe(pid)
	} finally {
		await f.close()
	}
}, 5000)

test("an abort during worker startup is never dispatched and leaves the process warm", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-slow-start-"))
	const events = join(root, "events")
	writeFileSync(events, "")
	const worker = join(root, "slow worker.ts")
	writeFileSync(
		worker,
		`
import { appendFileSync } from "node:fs"
appendFileSync(${JSON.stringify(events)}, "pid:" + process.pid + "\\n")
process.on("message", request => {
 appendFileSync(${JSON.stringify(events)}, request.method + "\\n")
 process.send({_tag:"result", id:request.id, value:process.pid})
})
setTimeout(() => process.send({_tag:"ready"}), 300)
`,
	)
	const scheduler = new QueryScheduler({
		workerUrl: pathToFileURL(worker),
		capacity: 2,
		deadlineMs: 2000,
	})
	try {
		const caller = new AbortController()
		const startup = scheduler
			.query("never-dispatched", [], caller.signal)
			.catch((error) => error)
		for (
			let i = 0;
			i < 100 && !readFileSync(events, "utf8").includes("pid:");
			i++
		)
			await sleep(5)
		const started = readFileSync(events, "utf8")
		expect(started).toContain("pid:")
		const startedPid = Number(started.split("\n")[0]?.slice(4))
		const aborted = Date.now()
		caller.abort()
		expect(await startup).toBeInstanceOf(QueryUnavailable)
		expect(Date.now() - aborted).toBeLessThan(100)
		await sleep(400)
		expect(readFileSync(events, "utf8")).not.toContain("never-dispatched")
		expect(await scheduler.query("pid", [], new AbortController().signal)).toBe(
			startedPid,
		)
	} finally {
		await scheduler.close()
		rmSync(root, { recursive: true, force: true })
	}
}, 5000)

test("expired queued requests are removed before a replacement process can dispatch them", async () => {
	const f = fixture(4, 400)
	try {
		const queries = ["slow", "expired-one", "expired-two", "expired-three"].map(
			(method) =>
				f.scheduler
					.query(method, [], new AbortController().signal)
					.catch((error) => error),
		)
		const results = await Promise.all(queries)
		for (const result of results)
			expect(result).toBeInstanceOf(QueryDeadlineExceeded)
		expect(f.events()).not.toContain("expired-")
		expect(
			await f.scheduler.query("short", [], new AbortController().signal),
		).toEqual({ n: 1 })
	} finally {
		await f.close()
	}
}, 5000)

test("query processes receive the explicit runtime environment", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-env-"))
	const worker = join(root, "environment.ts")
	writeFileSync(
		worker,
		`process.on("message", request => process.send({_tag:"result", id:request.id, value:process.env.MOTEL_OTEL_DB_PATH})); process.send({_tag:"ready"})`,
	)
	const databasePath = join(root, "isolated.sqlite")
	const scheduler = new QueryScheduler({
		workerUrl: pathToFileURL(worker),
		capacity: 1,
		deadlineMs: 2000,
		environment: { ...process.env, MOTEL_OTEL_DB_PATH: databasePath },
	})
	try {
		expect(
			await scheduler.query("path", [], new AbortController().signal),
		).toBe(databasePath)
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
			f.scheduler.query("pre-aborted", [], pre.signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
		expect(f.events()).not.toContain("pre-aborted")
		await f.scheduler.close()
		await expect(
			f.scheduler.query("after-close", [], new AbortController().signal),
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
		const slow = f.scheduler
			.query("slow", [], new AbortController().signal)
			.catch((error) => error)
		await f.held()
		const queued = f.scheduler
			.query("queued-at-close", [], new AbortController().signal)
			.catch((error) => error)
		f.db.exec("INSERT INTO t VALUES(2)")
		expect(checkpointPassive(f.db).deferred).toBe(true)
		await f.scheduler.close()
		expect(await slow).toBeInstanceOf(QueryUnavailable)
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
		const slow = f.scheduler
			.query("slow", [], caller.signal)
			.catch((error) => error)
		await f.held()
		caller.abort()
		expect(await slow).toBeInstanceOf(QueryUnavailable)
		await expect(
			f.scheduler.query("short", [], new AbortController().signal),
		).rejects.toBeInstanceOf(QueryOverloaded)
		await sleep(1100)
		expect(
			await f.scheduler.query("short", [], new AbortController().signal),
		).toEqual({ n: 1 })
	} finally {
		await f.close()
	}
}, 5000)

test("queued queries dispatch in FIFO order", async () => {
	const f = fixture(3, 2000)
	try {
		const first = f.scheduler.query("medium", [], new AbortController().signal)
		const second = f.scheduler.query(
			"first-queued",
			[],
			new AbortController().signal,
		)
		const third = f.scheduler.query(
			"second-queued",
			[],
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

test("worker error replies reject as QueryError and keep the generation warm", async () => {
	const f = fixture(2, 2000)
	try {
		const pid = await f.scheduler.query("pid", [], new AbortController().signal)
		const boom = await f.scheduler
			.query("boom", [], new AbortController().signal)
			.catch((error) => error)
		expect(boom).toBeInstanceOf(QueryError)
		expect((boom as Error).message).toContain("boom-failure")
		expect(
			await f.scheduler.query("pid", [], new AbortController().signal),
		).toBe(pid)
	} finally {
		await f.close()
	}
}, 5000)

test("a worker that exits before ready rejects as unavailable and does not wedge the scheduler", async () => {
	const root = mkdtempSync(join(tmpdir(), "motel-query-crash-"))
	const worker = join(root, "crash worker.ts")
	writeFileSync(worker, "process.exit(1)\n")
	const scheduler = new QueryScheduler({
		workerUrl: pathToFileURL(worker),
		capacity: 2,
		deadlineMs: 2000,
	})
	try {
		await expect(
			scheduler.query("first", [], new AbortController().signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
		await expect(
			scheduler.query("second", [], new AbortController().signal),
		).rejects.toBeInstanceOf(QueryUnavailable)
	} finally {
		await scheduler.close()
		rmSync(root, { recursive: true, force: true })
	}
}, 5000)
