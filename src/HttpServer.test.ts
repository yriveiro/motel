import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import path from "node:path"

const source = readFileSync(path.join(import.meta.dir, "HttpServer.ts"), "utf8")

const importSpecifiers = source
	.split("\n")
	.map((line) => /from\s+"([^"]+)"/.exec(line)?.[1])
	.filter((specifier) => specifier !== undefined)

describe("HttpServer runtime neutrality", () => {
	test("HttpServer.ts imports no runtime-specific modules", () => {
		expect(importSpecifiers.length).toBeGreaterThan(0)
		for (const specifier of importSpecifiers) {
			expect(specifier.startsWith("@effect/platform-bun")).toBe(false)
			expect(specifier.startsWith("@effect/sql-sqlite-bun")).toBe(false)
			expect(specifier.startsWith("bun:")).toBe(false)
			expect(specifier.startsWith("node:")).toBe(false)
		}
	})

	test("HttpServer.ts uses no process or Bun globals", () => {
		expect(source).not.toContain("process.")
		expect(source).not.toContain("import.meta.dir")
		expect(source).not.toContain("Bun.")
	})
})
