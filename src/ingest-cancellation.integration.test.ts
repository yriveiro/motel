import { Database } from "bun:sqlite"
import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

const payload = (id: number) => ({
	resourceSpans: [
		{
			scopeSpans: [
				{
					spans: [
						{
							traceId: "0123456789abcdef0123456789abcdef",
							spanId: id.toString(16).padStart(16, "0"),
							name: "concurrent-write",
							startTimeUnixNano: String(BigInt(Date.now()) * 1_000_000n),
							endTimeUnixNano: String(BigInt(Date.now()) * 1_000_000n),
						},
					],
				},
			],
		},
	],
})

test("a cancelled ingest request preserves concurrent trace delivery", async () => {
	const directory = await mkdtemp(path.join(tmpdir(), "motel-cancel-"))
	const databasePath = path.join(directory, "telemetry.sqlite")
	const logPath = path.join(directory, "server.log")
	const port = 31000 + Math.floor(Math.random() * 2000)
	const baseUrl = `http://127.0.0.1:${port}`
	const server = Bun.spawn([process.execPath, "run", "src/server.ts"], {
		cwd: path.resolve(import.meta.dir, ".."),
		env: {
			...process.env,
			MOTEL_RUNTIME_DIR: path.join(directory, "runtime"),
			MOTEL_OTEL_DB_PATH: databasePath,
			MOTEL_OTEL_PORT: String(port),
			MOTEL_OTEL_HOST: "127.0.0.1",
			MOTEL_OTEL_BASE_URL: baseUrl,
			MOTEL_OTEL_QUERY_URL: baseUrl,
			MOTEL_OTEL_ENABLED: "false",
		},
		stdout: "ignore",
		stderr: Bun.file(logPath),
	})
	let database: Database | undefined
	let locked = false
	try {
		const deadline = Date.now() + 15_000
		let ready = false
		while (Date.now() < deadline && !ready) {
			try {
				const response = await fetch(`${baseUrl}/api/traces?limit=0`)
				ready = response.status === 400
			} catch {}
			if (!ready) await Bun.sleep(100)
		}
		if (!ready) {
			throw new Error(
				`server did not become ready\n${await Bun.file(logPath).text()}`,
			)
		}

		const post = (body: unknown, signal?: AbortSignal) =>
			fetch(`${baseUrl}/v1/traces`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body),
				signal,
			})
		const insertedSpans = (response: Response) =>
			response.headers.get("x-motel-inserted-spans")

		const warm = await post(payload(1))
		expect(warm.status).toBe(200)
		expect(insertedSpans(warm)).toBe("1")

		database = new Database(databasePath)
		database.exec("BEGIN IMMEDIATE")
		locked = true
		const controller = new AbortController()
		const cancelled = post(payload(2), controller.signal).catch(() => undefined)
		const peers = [post(payload(3)), post(payload(4))]
		await Bun.sleep(200)
		controller.abort()
		await cancelled
		await Bun.sleep(100)
		database.exec("ROLLBACK")
		locked = false
		for (const response of await Promise.all(peers)) {
			expect(response.status).toBe(200)
			expect(insertedSpans(response)).toBe("1")
		}
		const later = await post(payload(5))
		expect(later.status).toBe(200)
		expect(insertedSpans(later)).toBe("1")

		const delivered = database
			.query<{ count: number }, []>(
				"SELECT count(*) as count FROM spans WHERE span_id IN ('0000000000000003', '0000000000000004', '0000000000000005')",
			)
			.get()
		expect(delivered?.count).toBe(3)
	} finally {
		if (locked) database?.exec("ROLLBACK")
		database?.close()
		server.kill()
		await server.exited
		await rm(directory, { recursive: true, force: true })
	}
}, 20_000)
