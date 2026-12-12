import { expect, test } from "bun:test"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { listAliveEntries } from "./Registry.js"

const registryModule = path.join(import.meta.dir, "Registry.ts")

const identityUnder = (lang: string) => {
	const result = Bun.spawnSync({
		cmd: [
			process.execPath,
			"-e",
			`import { processIdentity } from ${JSON.stringify(registryModule)}; console.log(processIdentity(${process.pid}))`,
		],
		env: { ...process.env, LANG: lang, LC_ALL: undefined, LC_TIME: undefined },
	})
	return result.stdout.toString().trim()
}

test("processIdentity reads the same under different locales", () => {
	expect(identityUnder("en_AU.UTF-8")).toBe(identityUnder("C.UTF-8"))
})

test("drops a registry entry that is missing its payload", () => {
	const runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), "motel-registry-"))
	const instances = path.join(runtimeDir, "instances")
	fs.mkdirSync(instances)
	const file = path.join(instances, `${process.pid}.json`)
	fs.writeFileSync(file, JSON.stringify({ pid: process.pid }), "utf8")
	try {
		expect(listAliveEntries(runtimeDir)).toEqual([])
		expect(fs.existsSync(file)).toBe(false)
	} finally {
		fs.rmSync(runtimeDir, { recursive: true, force: true })
	}
})
