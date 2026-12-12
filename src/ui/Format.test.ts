import { afterEach, describe, expect, it } from "bun:test"
import {
	chmodSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { copyToClipboard } from "./Format.ts"

const dirs: Array<string> = []
const originalPath = process.env.PATH

const fakeBackends = (scripts: Record<string, string>) => {
	const dir = mkdtempSync(join(tmpdir(), "motel-clipboard-"))
	dirs.push(dir)
	for (const [name, body] of Object.entries(scripts)) {
		const file = join(dir, name)
		writeFileSync(file, `#!/bin/sh\n${body}\n`)
		chmodSync(file, 0o755)
	}
	process.env.PATH = dir
	return dir
}

afterEach(() => {
	process.env.PATH = originalPath
	for (const dir of dirs.splice(0))
		rmSync(dir, { recursive: true, force: true })
})

describe("copyToClipboard", () => {
	it("falls through a missing and a failing backend to the first that exits 0", async () => {
		const dir = fakeBackends({
			xclip: `echo xclip-broken >&2\nexit 1`,
			xsel: `true`,
		})
		const out = join(dir, "captured")
		writeFileSync(join(dir, "xsel"), `#!/bin/sh\n/bin/cat > "${out}"\n`)
		chmodSync(join(dir, "xsel"), 0o755)
		await copyToClipboard("hello-clipboard")
		expect(readFileSync(out, "utf8")).toBe("hello-clipboard")
	})

	it("collects per-backend failures when every backend fails", async () => {
		fakeBackends({
			"wl-copy": `echo wl-fail >&2\nexit 2`,
			xclip: `exit 3`,
			xsel: `echo xsel-fail >&2\nexit 4`,
			pbcopy: `exit 5`,
			"clip.exe": `echo clip-fail >&2\nexit 6`,
		})
		const error = await copyToClipboard("nope").catch((e: unknown) => e)
		expect(error).toBeInstanceOf(Error)
		const message = (error as Error).message
		expect(message).toContain("wl-copy")
		expect(message).toContain("xclip")
		expect(message).toContain("xsel")
		expect(message).toContain("pbcopy")
		expect(message).toContain("clip.exe")
		expect(message).toContain("wl-fail")
	})

	it("reports no backend found when none are on PATH", async () => {
		fakeBackends({})
		const error = await copyToClipboard("nope").catch((e: unknown) => e)
		expect(error).toBeInstanceOf(Error)
		expect((error as Error).message).toContain("wl-copy")
	})
})
