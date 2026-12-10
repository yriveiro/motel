import { afterEach, describe, expect, test } from "bun:test"
import { Effect, Exit } from "effect"
import { Locator, LocatorLive } from "./locator.js"
import { MOTEL_SERVICE_ID } from "./registry.js"

const originalFetch = globalThis.fetch
const originalUrl = process.env.MOTEL_URL
const testUrl = "http://127.0.0.1:9"

const healthResponse = () =>
	Response.json({
		ok: true,
		service: MOTEL_SERVICE_ID,
		databasePath: "/tmp/telemetry.sqlite",
		pid: 4242,
		url: testUrl,
		workdir: process.cwd(),
		startedAt: "2026-12-10T00:00:00.000Z",
		version: "test",
	})

const installFetch = (impl: typeof fetch) => {
	process.env.MOTEL_URL = testUrl
	globalThis.fetch = impl
}

const runLocator = <A, E>(effect: Effect.Effect<A, E, Locator>) =>
	Effect.runPromise(effect.pipe(Effect.provide(LocatorLive)))

afterEach(() => {
	globalThis.fetch = originalFetch
	if (originalUrl === undefined) delete process.env.MOTEL_URL
	else process.env.MOTEL_URL = originalUrl
})

describe("LocatorLive", () => {
	test("shares one discovery across concurrent resolves", async () => {
		let calls = 0
		installFetch((async () => {
			calls += 1
			await new Promise((resolve) => setTimeout(resolve, 25))
			return healthResponse()
		}) as unknown as typeof fetch)

		const [first, second] = await runLocator(
			Effect.gen(function* () {
				const locator = yield* Locator
				return yield* Effect.all([locator.resolve, locator.resolve], {
					concurrency: "unbounded",
				})
			}),
		)

		expect(calls).toBe(1)
		expect(first.pid).toBe(4242)
		expect(second.pid).toBe(4242)
	})

	test("does not cache a failed discovery", async () => {
		let calls = 0
		installFetch((async () => {
			calls += 1
			if (calls === 1) throw new Error("boom")
			return healthResponse()
		}) as unknown as typeof fetch)

		const { first, second } = await runLocator(
			Effect.gen(function* () {
				const locator = yield* Locator
				const first = yield* Effect.exit(locator.resolve)
				const second = yield* locator.resolve
				return { first, second }
			}),
		)

		expect(Exit.isFailure(first)).toBe(true)
		expect(second.pid).toBe(4242)
		expect(calls).toBe(2)
	})

	test("rejects a health response with missing required fields", async () => {
		installFetch((async () =>
			Response.json({
				ok: true,
				service: MOTEL_SERVICE_ID,
				databasePath: "/tmp/telemetry.sqlite",
				pid: 4242,
				url: testUrl,
				startedAt: "2026-12-10T00:00:00.000Z",
				version: "test",
			})) as unknown as typeof fetch)

		const exit = await runLocator(
			Effect.gen(function* () {
				const locator = yield* Locator
				return yield* Effect.exit(locator.resolve)
			}),
		)

		expect(Exit.isFailure(exit)).toBe(true)
	})

	test("rediscovers after invalidate", async () => {
		let calls = 0
		installFetch((async () => {
			calls += 1
			return healthResponse()
		}) as unknown as typeof fetch)

		const resolved = await runLocator(
			Effect.gen(function* () {
				const locator = yield* Locator
				yield* locator.resolve
				yield* locator.invalidate
				return yield* locator.resolve
			}),
		)

		expect(resolved.pid).toBe(4242)
		expect(calls).toBe(2)
	})
})
