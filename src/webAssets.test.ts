import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import * as path from "node:path"

// The web app has no DOM test runner, so these assertions read the emitted
// source. A computed-style check needs a browser; the #120 check ran in
// headless Chrome by hand. The source form is what regressed in PR #130.
const webSource = path.resolve(import.meta.dir, "../web/src")

const read = (file: string) => readFileSync(path.join(webSource, file), "utf8")

const ruleBody = (css: string, selector: string) => {
	const start = css.indexOf(selector)
	if (start < 0) return null
	const open = css.indexOf("{", start)
	const close = css.indexOf("}", open)
	return open < 0 || close < 0 ? null : css.slice(open + 1, close)
}

describe("web scrollbar and shared controls", () => {
	test("scrollbar thumb resolves to the translucent white", () => {
		const css = read("styles.css")
		const thumb = ruleBody(css, "::-webkit-scrollbar-thumb {")
		expect(thumb).not.toBeNull()
		expect(thumb).toContain(
			"background: color-mix(in oklab, var(--color-white) 10%, transparent);",
		)
		expect(css).not.toContain("var(--color-white) /")

		const hover = ruleBody(css, "::-webkit-scrollbar-thumb:hover {")
		expect(hover).toContain(
			"color-mix(in oklab, var(--color-white) 20%, transparent)",
		)
	})

	test("nav landmark has no list role and keeps its links", () => {
		const app = read("App.tsx")
		const nav = app.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? ""
		expect(nav).not.toBe("")
		expect(nav).toContain("Traces")
		expect(nav).toContain("Logs")
		expect(nav).toContain("AI Calls")
		const openTag = nav.slice(0, nav.indexOf(">") + 1)
		expect(openTag).not.toContain("role=")
	})

	test("every shared button declares its type", () => {
		const shared = read("components/shared.tsx")
		const buttons = shared.match(/<button\b/g) ?? []
		const typed = shared.match(/<button\b[^>]*\btype="button"/g) ?? []
		expect(buttons.length).toBeGreaterThan(0)
		expect(typed.length).toBe(buttons.length)
	})

	test("severity badge normalizes the stored casing once", () => {
		const shared = read("components/shared.tsx")
		const badge =
			shared.match(/export function SeverityBadge[\s\S]*?\n}/)?.[0] ?? ""
		expect(badge).toContain("const normalizedSeverity = severity.toUpperCase()")
		expect(badge).toContain("SEVERITY_STYLES[normalizedSeverity]")
		expect(badge).not.toContain("SEVERITY_STYLES[severity]")
		expect(badge).toContain("{normalizedSeverity}")
	})
})
