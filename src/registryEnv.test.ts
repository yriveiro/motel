import { describe, expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import {
	adoptRunningDaemonEnv,
	listAliveEntries,
	pickDeepestRegistryEntryForWorkdir,
	type RegistryEntry,
	writeRegistryEntry,
} from "./registry.js"

const entry = (values: {
	readonly pid: number
	readonly workdir: string
	readonly url: string
}): RegistryEntry => ({
	...values,
	startedAt: new Date().toISOString(),
	version: "0.0.0-test",
})

const withRuntimeDir = (run: (runtimeDir: string) => void) => {
	const runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-registry-"))
	try {
		run(runtimeDir)
	} finally {
		fs.rmSync(runtimeDir, { recursive: true, force: true })
	}
}

describe("registry workdir matching", () => {
	test("picks the deepest live workdir match", () => {
		withRuntimeDir((runtimeDir) => {
			const outer = Bun.spawn(["sleep", "5"])
			const inner = Bun.spawn(["sleep", "5"])
			try {
				writeRegistryEntry(
					entry({
						pid: outer.pid,
						workdir: "/repos/app",
						url: "http://127.0.0.1:28001",
					}),
					runtimeDir,
				)
				writeRegistryEntry(
					entry({
						pid: inner.pid,
						workdir: "/repos/app/packages/api",
						url: "http://127.0.0.1:28002",
					}),
					runtimeDir,
				)

				expect(
					pickDeepestRegistryEntryForWorkdir(
						"/repos/app/packages/api/src",
						runtimeDir,
					)?.pid,
				).toBe(inner.pid)
				expect(
					pickDeepestRegistryEntryForWorkdir("/repos/app/other", runtimeDir)
						?.pid,
				).toBe(outer.pid)
				expect(
					pickDeepestRegistryEntryForWorkdir("/elsewhere", runtimeDir),
				).toBe(null)
			} finally {
				outer.kill()
				inner.kill()
			}
		})
	})
})

describe("running daemon env adoption", () => {
	test("fills base URL, host and port from the registry", () => {
		withRuntimeDir((runtimeDir) => {
			writeRegistryEntry(
				entry({
					pid: process.pid,
					workdir: "/repos/app",
					url: "http://127.0.0.1:27999",
				}),
				runtimeDir,
			)
			const environment: NodeJS.ProcessEnv = { MOTEL_RUNTIME_DIR: runtimeDir }
			adoptRunningDaemonEnv(environment, "/repos/app")
			expect(environment.MOTEL_OTEL_BASE_URL).toBe("http://127.0.0.1:27999")
			expect(environment.MOTEL_OTEL_HOST).toBe("127.0.0.1")
			expect(environment.MOTEL_OTEL_PORT).toBe("27999")
		})
	})

	test("explicit endpoint env wins", () => {
		withRuntimeDir((runtimeDir) => {
			writeRegistryEntry(
				entry({
					pid: process.pid,
					workdir: "/repos/app",
					url: "http://127.0.0.1:27999",
				}),
				runtimeDir,
			)

			const withBase: NodeJS.ProcessEnv = {
				MOTEL_RUNTIME_DIR: runtimeDir,
				MOTEL_OTEL_BASE_URL: "http://127.0.0.1:28000",
			}
			adoptRunningDaemonEnv(withBase, "/repos/app")
			expect(withBase.MOTEL_OTEL_HOST).toBeUndefined()
			expect(withBase.MOTEL_OTEL_PORT).toBeUndefined()

			const withQuery: NodeJS.ProcessEnv = {
				MOTEL_RUNTIME_DIR: runtimeDir,
				MOTEL_OTEL_QUERY_URL: "http://127.0.0.1:28000",
			}
			adoptRunningDaemonEnv(withQuery, "/repos/app")
			expect(withQuery.MOTEL_OTEL_BASE_URL).toBeUndefined()
			expect(withQuery.MOTEL_OTEL_PORT).toBeUndefined()

			const withPort: NodeJS.ProcessEnv = {
				MOTEL_RUNTIME_DIR: runtimeDir,
				MOTEL_OTEL_PORT: "28000",
			}
			adoptRunningDaemonEnv(withPort, "/repos/app")
			expect(withPort.MOTEL_OTEL_BASE_URL).toBeUndefined()
			expect(withPort.MOTEL_OTEL_HOST).toBeUndefined()
		})
	})

	test("ignores a portless or malformed registry URL", () => {
		withRuntimeDir((runtimeDir) => {
			for (const url of ["http://127.0.0.1", "not a url"]) {
				writeRegistryEntry(
					entry({ pid: process.pid, workdir: "/repos/app", url }),
					runtimeDir,
				)
				const environment: NodeJS.ProcessEnv = {
					MOTEL_RUNTIME_DIR: runtimeDir,
				}
				adoptRunningDaemonEnv(environment, "/repos/app")
				expect(environment.MOTEL_OTEL_BASE_URL).toBeUndefined()
				expect(environment.MOTEL_OTEL_HOST).toBeUndefined()
				expect(environment.MOTEL_OTEL_PORT).toBeUndefined()
				expect(listAliveEntries(runtimeDir)).toHaveLength(1)
			}
		})
	})
})
