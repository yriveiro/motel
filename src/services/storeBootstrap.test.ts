import { Database } from "bun:sqlite"
import { describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Exit, Layer } from "effect"
import { makeBunTelemetryStoreLayer } from "./TelemetryStoreBun.js"

const directory = mkdtempSync(join(tmpdir(), "motel-bootstrap-"))
const databasePath = join(directory, "telemetry.sqlite")

describe("writer bootstrap", () => {
	it("fails instead of continuing with a half-initialised schema when the database is locked", async () => {
		const seed = new Database(databasePath)
		seed.exec("CREATE TABLE seed (id INTEGER)")
		seed.close()

		const locker = new Database(databasePath)
		locker.exec("BEGIN IMMEDIATE")
		try {
			const exit = await Effect.runPromise(
				Effect.exit(
					Effect.scoped(
						Layer.build(
							makeBunTelemetryStoreLayer({
								readonly: false,
								runRetention: false,
								databasePath,
							}),
						),
					),
				),
			)
			expect(Exit.isFailure(exit)).toBe(true)
			if (Exit.isFailure(exit)) {
				expect(String(exit.cause)).toMatch(/locked|SQLITE_BUSY/i)
			}
		} finally {
			locker.exec("ROLLBACK")
			locker.close()
			rmSync(directory, { recursive: true, force: true })
		}
	}, 5_000)
})
