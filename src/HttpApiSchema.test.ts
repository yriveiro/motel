import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"

const repoRoot = path.resolve(import.meta.dir, "..")
const port = 27698
const baseUrl = `http://127.0.0.1:${port}`
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-http-api-"))

// The native /api/health route answers before the HttpApi router is
// installed, so it can report healthy while other routes still return the
// server's 503 placeholder. Probe a route that only the router can answer.
const waitForRouter = async () => {
	const deadline = Date.now() + 15_000
	while (Date.now() < deadline) {
		try {
			const response = await fetch(`${baseUrl}/api/traces?limit=0`)
			if (response.status === 400) return
		} catch (error) {
			if (!(error instanceof TypeError)) throw error
		}
		await Bun.sleep(250)
	}
	throw new Error("server API did not become ready")
}

const server = Bun.spawn([process.execPath, "run", "src/server.ts"], {
	cwd: repoRoot,
	env: {
		...process.env,
		MOTEL_RUNTIME_DIR: path.join(tempDir, "runtime"),
		MOTEL_OTEL_DB_PATH: path.join(tempDir, "telemetry.sqlite"),
		MOTEL_OTEL_PORT: String(port),
		MOTEL_OTEL_HOST: "127.0.0.1",
		MOTEL_OTEL_BASE_URL: baseUrl,
		MOTEL_OTEL_ENABLED: "false",
	},
	stdout: "ignore",
	stderr: "ignore",
})

beforeAll(waitForRouter, 20_000)

afterAll(async () => {
	server.kill("SIGTERM")
	await server.exited
	fs.rmSync(tempDir, { recursive: true, force: true })
}, 20_000)

describe("HTTP API schema decoding", () => {
	test("rejects an out-of-range limit", async () => {
		const response = await fetch(`${baseUrl}/api/traces?limit=0`)
		expect(response.status).toBe(400)
	})

	test("rejects a malformed cursor", async () => {
		const response = await fetch(`${baseUrl}/api/traces?cursor=not-base64`)
		expect(response.status).toBe(400)
	})

	test("rejects a lookback without a unit", async () => {
		const response = await fetch(`${baseUrl}/api/traces?lookback=1440`)
		expect(response.status).toBe(400)
	})

	test("accepts a valid limit and lookback", async () => {
		const response = await fetch(`${baseUrl}/api/traces?limit=20&lookback=1h`)
		expect(response.status).toBe(200)
	})

	test("accepts the web trace list limit of 500", async () => {
		const response = await fetch(`${baseUrl}/api/traces?limit=500`)
		expect(response.status).toBe(200)
	})

	test("rejects a trace limit above 500", async () => {
		const response = await fetch(`${baseUrl}/api/traces?limit=501`)
		expect(response.status).toBe(400)
	})

	test("returns the declared not-found body", async () => {
		const response = await fetch(`${baseUrl}/api/traces/${"0".repeat(32)}`)
		expect(response.status).toBe(404)
		expect(await response.json()).toEqual({ error: "Trace not found" })
	})
})
