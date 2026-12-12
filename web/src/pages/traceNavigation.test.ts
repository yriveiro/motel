import { describe, expect, it } from "bun:test"
import { Effect } from "effect"
import { selectSpanParams, tabFromSearchParams } from "./traceNavigation.ts"

const itEffect = (name: string, self: () => Effect.Effect<void>) =>
	it(name, () => Effect.runPromise(self()))

describe("Open in trace from the logs tab", () => {
	itEffect(
		"given logs tab with an open log, when a span is selected, then the waterfall tab is active, the span is selected, and no log is open",
		() =>
			Effect.gen(function* () {
				const params = new URLSearchParams("tab=logs&log=276&span=old-span")
				const result = selectSpanParams(params, "new-span", "logs")
				yield* Effect.sync(() => {
					expect(tabFromSearchParams(result)).toBe("waterfall")
					expect(result.get("span")).toBe("new-span")
					expect(result.get("log")).toBeNull()
					expect(result.get("tab")).toBeNull()
				})
			}),
	)

	itEffect(
		"given waterfall tab, when a span is selected, then span is selected and waterfall stays active",
		() =>
			Effect.gen(function* () {
				const result = selectSpanParams(
					new URLSearchParams(),
					"new-span",
					"waterfall",
				)
				yield* Effect.sync(() => {
					expect(result.get("span")).toBe("new-span")
					expect(tabFromSearchParams(result)).toBe("waterfall")
				})
			}),
	)

	itEffect(
		"given logs tab, when selection is cleared, then waterfall is active with no span and no log",
		() =>
			Effect.gen(function* () {
				const params = new URLSearchParams("tab=logs&log=1&span=x")
				const result = selectSpanParams(params, null, "logs")
				yield* Effect.sync(() => {
					expect(tabFromSearchParams(result)).toBe("waterfall")
					expect(result.get("span")).toBeNull()
					expect(result.get("log")).toBeNull()
				})
			}),
	)

	itEffect(
		"given only a log param, or only tab=logs, or neither, then tab derivation follows log presence then tab param",
		() =>
			Effect.gen(function* () {
				yield* Effect.sync(() => {
					expect(tabFromSearchParams(new URLSearchParams("log=1"))).toBe("logs")
					expect(tabFromSearchParams(new URLSearchParams("tab=logs"))).toBe(
						"logs",
					)
					expect(tabFromSearchParams(new URLSearchParams())).toBe("waterfall")
				})
			}),
	)
})
