import * as os from "node:os"
import * as path from "node:path"

export const stateHome = (environment: NodeJS.ProcessEnv = process.env) =>
	environment.XDG_STATE_HOME?.trim() ||
	path.join(environment.HOME?.trim() || os.homedir(), ".local", "state")

/**
 * The shared, machine-global motel state directory. Holds the SQLite
 * database, daemon log, daemon lock, and the per-pid instance registry.
 * One motel daemon serves every project on this machine — there is no
 * per-cwd state.
 */
export const motelStateDir = (environment: NodeJS.ProcessEnv = process.env) =>
	environment.MOTEL_RUNTIME_DIR?.trim() ||
	path.join(stateHome(environment), "motel")
