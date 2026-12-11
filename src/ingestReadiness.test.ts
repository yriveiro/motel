import { Database } from "bun:sqlite"
import { expect, test } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import { createDaemonManager } from "./daemon.js"
import {
	getIngestReadiness,
	IngestProgress,
	type IngestReadiness,
	setIngestReadiness,
} from "./services/ingestReadiness.js"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test("idle readiness, overload age, empty commits, and terminal failure are distinct", () => {
	const progress = new IngestProgress()
	expect(progress.snapshot().state).toBe("starting")
	progress.receive({ _tag: "ready" })
	expect(progress.snapshot(Date.now() + 86_400_000).state).toBe("ready")
	const finish = progress.begin(42, 100)
	expect(progress.snapshot(5100)).toMatchObject({
		state: "overloaded",
		outstandingBytes: 42,
		outstandingRequests: 1,
	})
	progress.receive({ _tag: "commit", records: 0, at: 500 })
	expect(progress.snapshot().lastCommitAt).toBeNull()
	finish()
	finish()
	expect(progress.snapshot()).toMatchObject({
		state: "ready",
		outstandingBytes: 0,
		outstandingRequests: 0,
	})
	progress.fail()
	progress.receive({ _tag: "ready" })
	expect(progress.snapshot().state).toBe("failed")
})

test("maintenance snapshot reports the oldest active operation first", () => {
	const progress = new IngestProgress()
	progress.receive({ _tag: "ready" })
	progress.receive({
		_tag: "maintenance",
		value: {
			operation: "retention",
			startedAt: 10,
			durationMs: null,
			outcome: "running",
		},
	})
	progress.receive({
		_tag: "maintenance",
		value: {
			operation: "reclaim",
			startedAt: 5,
			durationMs: null,
			outcome: "running",
		},
	})
	expect(progress.snapshot().maintenance?.operation).toBe("reclaim")
	progress.receive({
		_tag: "maintenance",
		value: {
			operation: "reclaim",
			startedAt: 5,
			durationMs: 40,
			outcome: "completed",
		},
	})
	expect(progress.snapshot().maintenance).toMatchObject({
		operation: "retention",
		outcome: "running",
	})
	progress.receive({
		_tag: "maintenance",
		value: {
			operation: "retention",
			startedAt: 10,
			durationMs: 90,
			outcome: "completed",
		},
	})
	expect(progress.snapshot().maintenance).toMatchObject({
		operation: "retention",
		outcome: "completed",
		durationMs: 90,
	})
})

test("cached health readiness flips through the get/set cache", () => {
	setIngestReadiness("failed")
	expect(getIngestReadiness()).toBe("failed")
	setIngestReadiness("ready")
	expect(getIngestReadiness()).toBe("ready")
	setIngestReadiness("starting")
	expect(getIngestReadiness()).toBe("starting")
})

test("cached readiness bypasses a blocked writer and acknowledgement follows commit", async () => {
	const runtimeDir = mkdtempSync(join(tmpdir(), "motel-readiness-"))
	const databasePath = join(runtimeDir, "telemetry.sqlite")
	const port = 31000 + Math.floor(Math.random() * 2000)
	const manager = createDaemonManager({ runtimeDir, databasePath, port })
	let lock: Database | undefined
	try {
		await Effect.runPromise(manager.ensure)
		const base = `http://127.0.0.1:${port}`
		const readiness = async () => {
			const response = await fetch(`${base}/api/readiness`, {
				signal: AbortSignal.timeout(1500),
			})
			return {
				status: response.status,
				body: (await response.json()) as IngestReadiness,
			}
		}
		const initial = await readiness()
		expect(initial.status).toBe(200)
		expect(initial.body.state).toBe("ready")
		lock = new Database(databasePath)
		lock.exec("BEGIN IMMEDIATE")
		const body = JSON.stringify({
			resourceLogs: [
				{
					resource: {
						attributes: [
							{
								key: "service.name",
								value: { stringValue: "readiness-test" },
							},
						],
					},
					scopeLogs: [
						{
							logRecords: [
								{
									timeUnixNano: String(BigInt(Date.now()) * 1_000_000n),
									body: { stringValue: "commit barrier" },
								},
							],
						},
					],
				},
			],
		})
		let acknowledged = false
		const ingestion = fetch(`${base}/v1/logs`, {
			method: "POST",
			headers: { "content-type": "application/json" },
			body,
		}).then(async (response) => {
			acknowledged = true
			return response
		})
		let blocked = await readiness()
		for (let i = 0; i < 50 && blocked.body.outstandingRequests !== 1; i++) {
			await sleep(10)
			blocked = await readiness()
		}
		expect(blocked.body.outstandingRequests).toBe(1)
		expect(blocked.body.outstandingBytes).toBe(Buffer.byteLength(body))
		expect(acknowledged).toBe(false)
		expect(
			lock
				.query("SELECT count(*) AS n FROM logs WHERE body = 'commit barrier'")
				.get(),
		).toEqual({ n: 0 })
		let overloaded = blocked
		for (let i = 0; i < 90 && overloaded.status !== 503; i++) {
			await sleep(100)
			overloaded = await readiness()
		}
		expect(overloaded.status).toBe(503)
		expect(overloaded.body.state).toBe("overloaded")
		expect(acknowledged).toBe(false)
		lock.exec("COMMIT")
		const ack = await ingestion
		expect(ack.status).toBe(200)
		expect(ack.headers.get("x-motel-inserted-logs")).toBe("1")
		for (
			let i = 0;
			i < 50 && (await readiness()).body.committedRecords === 0;
			i++
		) {
			await sleep(10)
		}
		const settled = await readiness()
		expect(settled.status).toBe(200)
		expect(settled.body).toMatchObject({
			state: "ready",
			outstandingRequests: 0,
			outstandingBytes: 0,
			committedRecords: 1,
		})
		expect(
			lock
				.query("SELECT count(*) AS n FROM logs WHERE body = 'commit barrier'")
				.get(),
		).toEqual({ n: 1 })
		expect((await Effect.runPromise(manager.getStatus)).readiness?.state).toBe(
			"ready",
		)
	} finally {
		try {
			lock?.exec("ROLLBACK")
		} catch {
			undefined
		}
		lock?.close()
		await Effect.runPromise(manager.stop)
		rmSync(runtimeDir, { recursive: true, force: true })
	}
}, 30000)
