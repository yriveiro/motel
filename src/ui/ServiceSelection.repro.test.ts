/**
 * End-to-end reproducer for "blank trace list until you switch services".
 *
 * The database holds a log-only service (`aaa-logs-only`) that sorts before a
 * service with traces (`zzz-traces`). The TUI starts with the built-in default
 * selection (`motel-otel-tui`), which is not in the database at all.
 *
 * Old behaviour: the loader queried only the resolved selection, so it showed
 * an empty trace list even though `zzz-traces` had rows.
 * Fixed behaviour: it polls every known service and settles on the first one
 * that returns traces.
 */

import { afterAll, beforeAll, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runProcess } from "../TestProcess.js"
import { describeRepro, tuistoryPath } from "./TuistoryRepro.ts"

const SESSION = `motel-service-selection-${Date.now()}`

const tui = (args: readonly string[]) =>
	runProcess([tuistoryPath ?? "tuistory", ...args])

const snapshot = async () =>
	(await tui(["snapshot", "--session", SESSION])).stdout

describeRepro(
	"service selection settles on the first service with traces",
	() => {
		const tempDir = mkdtempSync(join(tmpdir(), "motel-service-selection-"))
		const dbPath = join(tempDir, "telemetry.sqlite")
		const port = 55_000 + Math.floor(Math.random() * 5_000)
		const daemonEnv = {
			MOTEL_RUNTIME_DIR: tempDir,
			MOTEL_OTEL_DB_PATH: dbPath,
			MOTEL_OTEL_BASE_URL: `http://127.0.0.1:${port}`,
			MOTEL_OTEL_QUERY_URL: `http://127.0.0.1:${port}`,
			MOTEL_OTEL_PORT: String(port),
		}

		beforeAll(async () => {
			// Seed in a child process so config.ts picks up our DB path fresh.
			const seed = Bun.spawn({
				cmd: ["bun", "run", "src/ui/ServiceSelection.repro.seed.ts"],
				cwd: process.cwd(),
				env: { ...process.env, ...daemonEnv, MOTEL_OTEL_ENABLED: "false" },
				stdout: "pipe",
				stderr: "pipe",
			})
			const seedCode = await seed.exited
			if (seedCode !== 0) {
				const err = await new Response(seed.stderr).text()
				throw new Error(`seed failed: ${err}`)
			}

			await tui(["close", "--session", SESSION])
			const launch = await tui([
				"launch",
				"bun run src/index.tsx",
				"--session",
				SESSION,
				"--cols",
				"120",
				"--rows",
				"30",
				"--cwd",
				process.cwd(),
				"--env",
				`MOTEL_OTEL_DB_PATH=${dbPath}`,
				"--env",
				`MOTEL_RUNTIME_DIR=${tempDir}`,
				"--env",
				`MOTEL_OTEL_BASE_URL=${daemonEnv.MOTEL_OTEL_BASE_URL}`,
				"--env",
				`MOTEL_OTEL_QUERY_URL=${daemonEnv.MOTEL_OTEL_QUERY_URL}`,
				"--env",
				`MOTEL_OTEL_PORT=${port}`,
				"--env",
				"MOTEL_OTEL_ENABLED=false",
				"--timeout",
				"15000",
			])
			if (launch.code !== 0) throw new Error(`launch failed: ${launch.stderr}`)
		}, 60_000)

		afterAll(async () => {
			await tui(["close", "--session", SESSION])
			const stop = Bun.spawn({
				cmd: ["bun", "run", "src/motel.ts", "stop"],
				cwd: process.cwd(),
				env: { ...process.env, ...daemonEnv },
				stdout: "ignore",
				stderr: "ignore",
			})
			await stop.exited
			try {
				rmSync(tempDir, { recursive: true, force: true })
			} catch {}
		})

		it("shows traces from a later service when the default selection has none", async () => {
			const wait = await tui([
				"wait",
				"zzzOp",
				"--session",
				SESSION,
				"--timeout",
				"12000",
			])
			expect(wait.code, wait.stderr).toBe(0)
			await tui(["wait-idle", "--session", SESSION, "--timeout", "5000"])

			const snap = await snapshot()
			expect(snap).toContain("zzzOp")
			expect(snap).toContain("zzz-traces")
		}, 30_000)
	},
)
