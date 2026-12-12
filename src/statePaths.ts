import * as os from "node:os"
import * as path from "node:path"

export const stateHome = (environment: NodeJS.ProcessEnv = process.env) =>
	environment.XDG_STATE_HOME?.trim() ||
	path.join(environment.HOME?.trim() || os.homedir(), ".local", "state")

export const motelStateDir = (environment: NodeJS.ProcessEnv = process.env) =>
	environment.MOTEL_RUNTIME_DIR?.trim() ||
	path.join(stateHome(environment), "motel")
