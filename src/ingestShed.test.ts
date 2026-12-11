import { describe, expect, test } from "bun:test"
import { Effect, Exit, Fiber } from "effect"
import { TestClock } from "effect/testing"
import { withIngestShedTimeout } from "./localServer.js"

describe("ingest shed guard", () => {
	test("fails the backlogged ingest with IngestError after the timeout", async () => {
		const exit = await Effect.runPromise(
			Effect.gen(function* () {
				const fiber = yield* Effect.forkChild(
					withIngestShedTimeout(Effect.never, "ingestTraces").pipe(Effect.exit),
				)
				yield* TestClock.adjust("30 seconds")
				return yield* Fiber.join(fiber)
			}).pipe(Effect.provide(TestClock.layer())),
		)

		expect(Exit.isFailure(exit)).toBe(true)
		if (Exit.isFailure(exit)) {
			const failure = exit.cause
			expect(JSON.stringify(failure)).toContain("IngestError")
			expect(JSON.stringify(failure)).toContain("ingest worker is backlogged")
		}
	})

	test("passes a completed ingest through unchanged", async () => {
		const result = await Effect.runPromise(
			withIngestShedTimeout(
				Effect.succeed({ insertedSpans: 3 }),
				"ingestTraces",
			),
		)
		expect(result.insertedSpans).toBe(3)
	})
})
