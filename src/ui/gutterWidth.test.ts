import { describe, expect, it } from "bun:test"
import { readFileSync } from "node:fs"
import path from "node:path"

const uiDir = import.meta.dir

const sourceLines = (relativePath: string): string[] =>
	readFileSync(path.join(uiDir, relativePath), "utf8").split("\n")

interface GutterLocator {
	readonly file: string
	readonly anchor: string
	readonly offset: number
	readonly occurrences: number
	readonly label: string
}

const gutterLocators: readonly GutterLocator[] = [
	{
		file: "SpanDetail.tsx",
		anchor: "tag.key.padEnd(inlineKeyPad)}</span>",
		offset: 1,
		occurrences: 1,
		label: "inline tag key/value gap",
	},
	{
		file: "SpanDetailFull.tsx",
		anchor: '{idx === 0 ? keyStr : " ".repeat(maxKeyLen)}',
		offset: 2,
		occurrences: 1,
		label: "tag list key/value gap",
	},
	{
		file: "SpanDetailFull.tsx",
		anchor: "? attrKey.length > attrKeyWidth",
		offset: -3,
		occurrences: 2,
		label: "attribute leading indent",
	},
	{
		file: "SpanDetailFull.tsx",
		anchor: "? attrKey.length > attrKeyWidth",
		offset: 5,
		occurrences: 2,
		label: "attribute key/value gap",
	},
	{
		file: "Waterfall.tsx",
		anchor: "<span fg={line.isWarning ? colors.error : colors.previewKey}>",
		offset: 3,
		occurrences: 1,
		label: "waterfall preview key/value gap",
	},
]

const twoSpaceGutter = /^\s*<span\b[^>]*>\{" {2}"\}<\/span>\s*$/
const oneSpaceGutter = /^\s*<span\b[^>]*>\s<\/span>\s*$/

interface ResolvedGutter {
	readonly file: string
	readonly line: number
	readonly content: string
	readonly label: string
}

const lineCache = new Map<string, string[]>()

const linesFor = (file: string): string[] => {
	const cached = lineCache.get(file)
	if (cached) return cached
	const lines = sourceLines(file)
	lineCache.set(file, lines)
	return lines
}

const resolveGutters = (
	locator: GutterLocator,
	lines: string[],
): ResolvedGutter[] => {
	const anchors = lines
		.map((line, index) => ({ line, index }))
		.filter(({ line }) => line.includes(locator.anchor))

	if (anchors.length !== locator.occurrences) {
		throw new Error(
			`gutter locator "${locator.label}" in ${locator.file}: expected ${locator.occurrences} anchor(s), found ${anchors.length}`,
		)
	}

	return anchors.map(({ index }) => {
		const target = index + locator.offset
		if (target < 0 || target >= lines.length) {
			throw new Error(
				`gutter locator "${locator.label}" in ${locator.file}: offset ${locator.offset} from line ${index + 1} lands out of bounds`,
			)
		}
		return {
			file: locator.file,
			line: target + 1,
			content: lines[target] ?? "",
			label: locator.label,
		}
	})
}

let resolved: ResolvedGutter[] | undefined

const allGutters = (): ResolvedGutter[] => {
	resolved ??= gutterLocators.flatMap((locator) =>
		resolveGutters(locator, linesFor(locator.file)),
	)
	return resolved
}

describe("two-space JSX gutters", () => {
	it("pins all seven gutters", () => {
		expect(allGutters()).toHaveLength(7)
	})

	it("renders each gutter as an explicit two-space child", () => {
		for (const gutter of allGutters()) {
			const where = `${gutter.file}:${gutter.line} (${gutter.label})`
			expect({
				where,
				matches: twoSpaceGutter.test(gutter.content),
			}).toMatchObject({
				matches: true,
			})
		}
	})

	it("leaves no whitespace-only single-space spacer at any pinned gutter", () => {
		for (const gutter of allGutters()) {
			const where = `${gutter.file}:${gutter.line} (${gutter.label})`
			expect({
				where,
				oneSpace: oneSpaceGutter.test(gutter.content),
			}).toMatchObject({
				oneSpace: false,
			})
		}
	})
})
