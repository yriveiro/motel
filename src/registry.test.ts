import { expect, test } from "bun:test"
import * as path from "node:path"

const registryModule = path.join(import.meta.dir, "registry.ts")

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
