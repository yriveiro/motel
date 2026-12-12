import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dir, "..")
const read = (relative: string) =>
	readFileSync(path.join(root, relative), "utf8")

type Manifest = {
	readonly packageManager?: string
	readonly engines?: { readonly bun?: string }
	readonly dependencies?: Readonly<Record<string, string>>
	readonly devDependencies?: Readonly<Record<string, string>>
}

const manifest = JSON.parse(read("package.json")) as Manifest
const webManifest = JSON.parse(read("web/package.json")) as Manifest

const declared = (source: Manifest, name: string) =>
	source.dependencies?.[name] ?? source.devDependencies?.[name]

describe("platform requirements", () => {
	test("package.json pins one Bun version for tooling and runtime", () => {
		expect(manifest.packageManager).toBe("bun@1.4.5")
		expect(manifest.engines?.bun).toBe(">=1.4.5")
	})

	test("CI and publish workflows read the Bun version from package.json", () => {
		for (const workflow of [
			".github/workflows/ci.yml",
			".github/workflows/publish.yml",
		]) {
			const source = read(workflow)
			expect(source).toContain("bun-version-file: package.json")
			expect(source).not.toMatch(/bun-version:\s*(latest|\d)/)
		}
	})

	test("README install command and requirement match engines.bun", () => {
		const minimum = manifest.engines?.bun?.replace(/^>=/, "")
		expect(minimum).toBe("1.4.5")
		const readme = read("README.md")
		expect(readme).toContain(`bash -s "bun-v${minimum}"`)
		expect(readme).toContain(
			`matching \`package.json\` \`engines.bun\` (\`>=${minimum}\`)`,
		)
	})

	test("audited dependency set stays aligned with the Bun 1.4.5 platform", () => {
		expect(declared(manifest, "@types/bun")).toBe("^1.4.5")

		expect(declared(manifest, "react")).toBe("^19.3.1")
		expect(declared(webManifest, "react")).toBe("^19.3.1")
		expect(declared(webManifest, "react-dom")).toBe("^19.3.1")
		expect(declared(manifest, "scheduler")).toBe("^0.28.0")
		expect(declared(webManifest, "scheduler")).toBe("^0.28.0")

		expect(declared(manifest, "@types/react")).toBe("^19.3.3")
		expect(declared(webManifest, "@types/react")).toBe("^19.3.3")
		expect(declared(webManifest, "@types/react-dom")).toBe("^19.3.0")

		expect(declared(webManifest, "vite")).toBe("^8.4.2")
		expect(declared(webManifest, "@vitejs/plugin-react")).toBe("^6.3.1")
		expect(declared(webManifest, "tailwindcss")).toBe("^4.3.5")
		expect(declared(webManifest, "@tailwindcss/vite")).toBe("^4.3.5")
		expect(declared(webManifest, "react-router-dom")).toBe("^7.18.7")
		expect(declared(webManifest, "@tanstack/react-virtual")).toBe("^3.14.32")
	})
})
