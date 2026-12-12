import { describe } from "bun:test"
import { existsSync } from "node:fs"
import { join } from "node:path"

const TUISTORY_BIN = "tuistory"

const localBin = join(
	import.meta.dir,
	"..",
	"..",
	"node_modules",
	".bin",
	TUISTORY_BIN,
)

/**
 * Absolute path to the tuistory binary, or null when it is not installed.
 * `Bun.which` covers a global install; the local probe covers `bun test`
 * runs that do not put `node_modules/.bin` on PATH.
 */
export const tuistoryPath: string | null =
	Bun.which(TUISTORY_BIN) ?? (existsSync(localBin) ? localBin : null)

/** True when the TUI repro suites can run. */
export const hasTuistory = tuistoryPath !== null

let warned = false

/**
 * `describe` for the TUI repro suites. When tuistory is missing, the suite
 * reports as skipped with the reason instead of passing without running.
 */
export const describeRepro = (name: string, fn: () => void): void => {
	if (!hasTuistory && !warned) {
		warned = true
		console.warn(
			`TUI repro suites did not run: ${TUISTORY_BIN} is not installed. Add it with \`bun add -d ${TUISTORY_BIN}\`.`,
		)
	}
	describe.skipIf(!hasTuistory)(name, fn)
}
