import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import * as path from "node:path"

const motelEntry = path.join(import.meta.dir, "motel.ts")

const relativeImports = (source: string): string[] =>
	source
		.split("\n")
		.filter((line) => /^\s*import\s+(?:.*\s+from\s+)?["']\.{1,2}\//.test(line))

describe("motel.ts import order", () => {
	test("./RegistryEnvBootstrap.js is the first relative import", () => {
		const imports = relativeImports(readFileSync(motelEntry, "utf8"))
		expect(imports.length).toBeGreaterThan(0)
		expect(imports[0]).toContain("./RegistryEnvBootstrap.js")
	})
})
