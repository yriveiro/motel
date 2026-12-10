import { describe, expect, test } from "bun:test"
import * as path from "node:path"

const repoRoot = path.resolve(import.meta.dir, "..")

const startServer = () => {
	const proc = Bun.spawn([process.execPath, "run", "src/mcp.ts"], {
		cwd: repoRoot,
		stdin: "pipe",
		stdout: "pipe",
		stderr: "ignore",
	})
	const encoder = new TextEncoder()
	const send = (value: unknown) =>
		proc.stdin.write(encoder.encode(JSON.stringify(value) + "\n"))
	return { proc, send }
}

const readResponses = (proc: Bun.Subprocess<"pipe", "pipe", "ignore">) => {
	const messages: Array<Record<string, unknown>> = []
	let pending = ""
	const reader = proc.stdout.getReader()
	const decoder = new TextDecoder()
	const pump = (async () => {
		while (true) {
			const { value, done } = await reader.read()
			if (done) break
			pending += decoder.decode(value, { stream: true })
			let newline = pending.indexOf("\n")
			while (newline >= 0) {
				const line = pending.slice(0, newline).trim()
				pending = pending.slice(newline + 1)
				if (line.length > 0)
					messages.push(JSON.parse(line) as Record<string, unknown>)
				newline = pending.indexOf("\n")
			}
		}
	})()
	return {
		messages,
		stop: async () => {
			if (proc.exitCode === null) proc.kill()
			await proc.exited
			await pump
			reader.releaseLock()
		},
	}
}

const waitFor = async (
	messages: Array<Record<string, unknown>>,
	id: number,
	timeoutMs = 5_000,
) => {
	const deadline = Date.now() + timeoutMs
	while (Date.now() < deadline) {
		const found = messages.find((message) => message.id === id)
		if (found) return found
		await Bun.sleep(20)
	}
	throw new Error(
		`MCP server did not answer request ${id} within ${timeoutMs}ms`,
	)
}

describe("mcp stdio server", () => {
	test("registers the motel toolkit and executes a tool", async () => {
		const { proc, send } = startServer()
		const { messages, stop } = readResponses(proc)
		try {
			send({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: "2025-06-18",
					capabilities: {},
					clientInfo: { name: "motel-test", version: "0" },
				},
			})
			const initialized = await waitFor(messages, 1)
			expect(
				(initialized.result as { serverInfo: { name: string } }).serverInfo
					.name,
			).toBe("motel")

			send({ jsonrpc: "2.0", method: "notifications/initialized" })
			send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} })
			const listed = await waitFor(messages, 2)
			const tools = (
				listed.result as { tools: ReadonlyArray<{ name: string }> }
			).tools
			const names = tools.map((tool) => tool.name)
			expect(names).toContain("motel_status")
			expect(names).toContain("motel_services")
			expect(names).toContain("motel_get_trace")

			send({
				jsonrpc: "2.0",
				id: 3,
				method: "tools/call",
				params: { name: "motel_status", arguments: {} },
			})
			const called = await waitFor(messages, 3)
			const structured = (
				called.result as { structuredContent: { connected: boolean } }
			).structuredContent
			expect(typeof structured.connected).toBe("boolean")

			send({
				jsonrpc: "2.0",
				id: 4,
				method: "tools/call",
				params: { name: "motel_services", arguments: {} },
			})
			const services = await waitFor(messages, 4)
			const servicesResult = services.result as {
				structuredContent: { data?: unknown; error?: string }
				isError?: boolean
			}
			expect(servicesResult.structuredContent).toBeDefined()
			expect(
				typeof servicesResult.structuredContent.error === "string" ||
					servicesResult.structuredContent.data !== undefined,
			).toBe(true)
		} finally {
			await stop()
		}
	}, 15_000)

	test("exits when the client closes stdin", async () => {
		const { proc, send } = startServer()
		const { messages, stop } = readResponses(proc)
		try {
			send({
				jsonrpc: "2.0",
				id: 1,
				method: "initialize",
				params: {
					protocolVersion: "2025-06-18",
					capabilities: {},
					clientInfo: { name: "motel-test", version: "0" },
				},
			})
			await waitFor(messages, 1)
			send({ jsonrpc: "2.0", method: "notifications/initialized" })
			proc.stdin.end()
			const result = await Promise.race([
				proc.exited.then((code) => code),
				Bun.sleep(2_000).then(() => "timeout" as const),
			])
			expect(result).not.toBe("timeout")
		} finally {
			await stop()
		}
	}, 10_000)
})
