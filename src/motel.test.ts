import { afterAll, describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import packageJson from "../package.json" with { type: "json" }
import { runProcess } from "./TestProcess.js"

const repoRoot = path.resolve(import.meta.dir, "..")
const expectedVersion = `${packageJson.version}\n`
const isolatedRuntime = fs.mkdtempSync(
	path.join(os.tmpdir(), "motel-cli-test-"),
)

const isolatedEnv = (): NodeJS.ProcessEnv => {
	const env: NodeJS.ProcessEnv = {
		...process.env,
		MOTEL_RUNTIME_DIR: isolatedRuntime,
	}
	for (const key of [
		"MOTEL_OTEL_BASE_URL",
		"MOTEL_OTEL_QUERY_URL",
		"MOTEL_OTEL_PORT",
		"MOTEL_OTEL_HOST",
		"MOTEL_OTEL_COLLECTOR_URL",
		"MOTEL_OTEL_DB_PATH",
	]) {
		delete env[key]
	}
	return env
}

const motel = async (...args: ReadonlyArray<string>) =>
	runProcess([process.execPath, "run", "src/motel.ts", ...args], {
		cwd: repoRoot,
		env: isolatedEnv(),
	})

const assertMcpStartsCleanly = async (
	cmd: ReadonlyArray<string>,
	cwd = repoRoot,
) => {
	const child = Bun.spawn({
		cmd: [...cmd],
		cwd,
		env: isolatedEnv(),
		stdin: "pipe",
		stdout: "pipe",
		stderr: "pipe",
	})
	const earlyExit = await Promise.race([
		child.exited.then((exitCode) => ({ exitCode })),
		Bun.sleep(500).then(() => null),
	])
	expect(earlyExit).toBeNull()
	child.kill()
	await child.exited
	expect(await new Response(child.stdout).text()).toBe("")
	expect(await new Response(child.stderr).text()).toBe("")
}

afterAll(() => {
	fs.rmSync(isolatedRuntime, { recursive: true, force: true })
})

describe("motel executable contract", () => {
	test("renders native root and leaf help", async () => {
		const root = await motel("--help")
		expect(root.code).toBe(0)
		expect(root.stdout).toContain("motel <subcommand>")
		expect(root.stdout).not.toContain("bun run cli")
		expect(root.stderr).toBe("")

		const leaf = await motel("trace-stats", "--help")
		expect(leaf.code).toBe(0)
		expect(leaf.stdout).toContain("motel trace-stats")
		expect(leaf.stderr).toBe("")
	})

	test("exposes the service lifecycle under the command tree", async () => {
		const result = await motel("service", "install", "--help")
		expect(result.code).toBe(0)
		expect(result.stdout).toContain("motel service install")
		expect(result.stdout).toContain("--replace")
		expect(result.stderr).toBe("")
	})

	test("defaults service install to no replace flag", async () => {
		const result = await motel("service", "install")
		expect(result.code).toBe(1)
		expect(result.stderr).not.toContain("Missing required flag")
		expect(result.stderr).toContain("isolated runtime")
	})

	test("keeps both version aliases on the package version", async () => {
		for (const flag of ["--version", "-v"]) {
			const result = await motel(flag)
			expect(result.code).toBe(0)
			expect(result.stdout).toBe(expectedVersion)
			expect(result.stderr).toBe("")
		}
	})

	test("rejects an unknown subcommand with usage and an error", async () => {
		const result = await motel("not-a-command")
		expect(result.code).toBe(1)
		expect(result.stdout).toContain("motel <subcommand>")
		expect(result.stderr).toContain('Unknown subcommand "not-a-command"')
	})

	test("rejects a malformed attribute-filter operand at parse time", async () => {
		const result = await motel("search-traces", "attr.bad")
		expect(result.code).toBe(1)
		expect(result.stderr).toContain(
			"attribute filters must use attr.<key>=<value>",
		)
	})

	test("prints JSON endpoint output without CLI banners", async () => {
		const result = await motel("endpoints")
		expect(result.code).toBe(0)
		expect(result.stderr).toBe("")
		expect(JSON.parse(result.stdout)).toMatchObject({
			baseUrl: "http://127.0.0.1:27686",
			queryUrl: "http://127.0.0.1:27686",
		})
	})

	test("keeps both MCP entry points protocol-clean", async () => {
		await assertMcpStartsCleanly([
			process.execPath,
			"run",
			"src/motel.ts",
			"mcp",
		])
		await assertMcpStartsCleanly([process.execPath, "run", "src/Mcp.ts"])
	})

	test("keeps the foreground server alive until a signal", async () => {
		const directory = fs.mkdtempSync(
			path.join(os.tmpdir(), "motel-cli-server-"),
		)
		const port = 32000 + Math.floor(Math.random() * 1000)
		const baseUrl = `http://127.0.0.1:${port}`
		const server = Bun.spawn({
			cmd: [process.execPath, "run", "src/motel.ts", "server"],
			cwd: repoRoot,
			env: {
				...isolatedEnv(),
				MOTEL_RUNTIME_DIR: directory,
				MOTEL_OTEL_DB_PATH: path.join(directory, "telemetry.sqlite"),
				MOTEL_OTEL_PORT: String(port),
				MOTEL_OTEL_BASE_URL: baseUrl,
				MOTEL_OTEL_QUERY_URL: baseUrl,
			},
			stdout: "pipe",
			stderr: "pipe",
		})
		try {
			let healthy = false
			for (let attempt = 0; attempt < 80; attempt++) {
				try {
					const response = await fetch(`${baseUrl}/api/traces?limit=0`)
					healthy = response.status === 400
				} catch {
					await Bun.sleep(25)
				}
				if (healthy) break
			}
			expect(healthy).toBe(true)
			expect(
				await Promise.race([server.exited, Bun.sleep(50).then(() => null)]),
			).toBeNull()
		} finally {
			server.kill("SIGTERM")
			await server.exited
			fs.rmSync(directory, { recursive: true, force: true })
		}
	}, 30_000)

	test("runs the packed binary from an isolated prefix", async () => {
		const temporaryPrefix = fs.mkdtempSync(
			path.join(os.tmpdir(), "motel-cli-installed-"),
		)
		try {
			const pack = Bun.spawn({
				cmd: ["bun", "pm", "pack", "--destination", temporaryPrefix, "--quiet"],
				cwd: repoRoot,
				stdout: "pipe",
				stderr: "pipe",
			})
			expect(await pack.exited, await new Response(pack.stderr).text()).toBe(0)
			const tarball = fs
				.readdirSync(temporaryPrefix)
				.find((entry) => entry.endsWith(".tgz"))
			expect(tarball).toBeDefined()

			const prefix = path.join(temporaryPrefix, "prefix")
			fs.mkdirSync(prefix)
			const install = Bun.spawn({
				cmd: ["bun", "install", path.join(temporaryPrefix, tarball!)],
				cwd: prefix,
				stdout: "pipe",
				stderr: "pipe",
			})
			expect(
				await install.exited,
				await new Response(install.stderr).text(),
			).toBe(0)

			const installed = await runProcess(
				[path.join(prefix, "node_modules/.bin/motel"), "--version"],
				{ cwd: prefix, env: isolatedEnv() },
			)
			expect(installed.code).toBe(0)
			expect(installed.stdout).toBe(expectedVersion)
			expect(installed.stderr).toBe("")
			await assertMcpStartsCleanly(
				[path.join(prefix, "node_modules/.bin/motel"), "mcp"],
				prefix,
			)
			await assertMcpStartsCleanly(
				[path.join(prefix, "node_modules/.bin/motel-mcp")],
				prefix,
			)
		} finally {
			fs.rmSync(temporaryPrefix, { recursive: true, force: true })
		}
	}, 120_000)
})
