import { describe, expect, it } from "bun:test"
import { testRender } from "@opentui/react/test-utils"
import { createElement, type ReactNode } from "react"
import type { LogItem } from "../domain.ts"
import { makeSpan } from "../storybook/fixtures/index.ts"
import { SpanDetailView } from "./SpanDetail.tsx"
import { SpanDetailFullView } from "./SpanDetailFull.tsx"
import { SpanPreview } from "./Waterfall.tsx"

const WIDTH = 60
const HEIGHT = 60

const actEnvironment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }

const log = (overrides: Partial<LogItem> = {}): LogItem => ({
	id: "log-1",
	timestamp: new Date(0),
	serviceName: "svc",
	severityText: "INFO",
	body: "log body",
	traceId: null,
	spanId: null,
	scopeName: null,
	attributes: {},
	...overrides,
})

const renderRows = async (node: ReactNode): Promise<string[]> => {
	const setup = await testRender(node, { width: WIDTH, height: HEIGHT })
	try {
		// `testRender` mounts inside `act` and leaves the act environment on.
		// The explicit render pass below happens outside `act`, so it warns
		// unless the flag is off. Unmounting is still wrapped by test-utils.
		actEnvironment.IS_REACT_ACT_ENVIRONMENT = false
		await setup.renderOnce()
		return setup
			.captureCharFrame()
			.split("\n")
			.map((row) => row.trimEnd())
	} finally {
		await setup.dispose()
	}
}

const rowStartingWith = (rows: readonly string[], prefix: string): string => {
	const row = rows.find((candidate) => candidate.startsWith(prefix))
	if (row === undefined) {
		throw new Error(`no rendered row starts with ${JSON.stringify(prefix)}`)
	}
	return row
}

describe("two-space gutters", () => {
	it("renders every gutter as exactly two spaces", async () => {
		const detail = await renderRows(
			createElement(SpanDetailView, {
				span: makeSpan({ tags: { inline: "value" } }),
				logs: [],
				contentWidth: WIDTH,
				bodyLines: 60,
			}),
		)
		const full = await renderRows(
			createElement(SpanDetailFullView, {
				span: makeSpan({
					tags: { tag: "value" },
					events: [
						{
							name: "event",
							timestamp: new Date(0),
							attributes: { attr: "1" },
						},
					],
				}),
				logs: [log({ attributes: { lane: "L" } })],
				contentWidth: WIDTH,
				bodyLines: 200,
			}),
		)
		const preview = await renderRows(
			createElement(SpanPreview, {
				span: makeSpan({ tags: { preview: "value" } }),
				logs: [],
				contentWidth: WIDTH,
				maxLines: 3,
			}),
		)

		expect([
			["SpanDetail inline tag gap", rowStartingWith(detail, "inline")],
			["SpanDetailFull tag gap", rowStartingWith(full, "tag")],
			["SpanDetailFull event indent and gap", rowStartingWith(full, "  attr")],
			["SpanDetailFull log indent and gap", rowStartingWith(full, "  lane")],
			["Waterfall preview gap", rowStartingWith(preview, "preview")],
		]).toEqual([
			["SpanDetail inline tag gap", "inline  value"],
			["SpanDetailFull tag gap", "tag  value"],
			["SpanDetailFull event indent and gap", "  attr  1"],
			["SpanDetailFull log indent and gap", "  lane  L"],
			["Waterfall preview gap", "preview  value"],
		])
	})
})
