import { describe, expect, it } from "bun:test"
import { Duration, Effect, Exit, Scope } from "effect"
import { CloseTimeout } from "effect/workers/Worker"
import { makeHandshakeSpawner } from "./ingestWorker.js"

const makeFakeWorker = () => {
	const worker = new EventTarget()
	return {
		worker,
		handshake: () => worker.dispatchEvent(new Event("message")),
		fail: () => worker.dispatchEvent(new Event("error")),
	}
}

const closeWithHandshakeTime = (
	awaitHandshake: Effect.Effect<void>,
	timeout: Duration.Duration,
) =>
	Effect.gen(function* () {
		const scope = yield* Scope.make()
		yield* Scope.addFinalizer(scope, awaitHandshake)
		const started = performance.now()
		yield* Scope.close(scope, Exit.void)
		return performance.now() - started
	}).pipe(Effect.provideService(CloseTimeout, timeout), Effect.runPromise)

describe("ingest worker handshake", () => {
	it("waits for the handshake before closing", async () => {
		const fake = makeFakeWorker()
		const { spawn, awaitHandshake } = makeHandshakeSpawner(() => fake.worker)
		spawn()
		const timer = setTimeout(fake.handshake, 50)
		try {
			const elapsed = await closeWithHandshakeTime(
				awaitHandshake,
				Duration.millis(200),
			)
			expect(elapsed).toBeGreaterThanOrEqual(40)
			expect(elapsed).toBeLessThan(150)
		} finally {
			clearTimeout(timer)
		}
	})

	it("bounds the wait when the worker never handshakes", async () => {
		const fake = makeFakeWorker()
		const { spawn, awaitHandshake } = makeHandshakeSpawner(() => fake.worker)
		spawn()
		const elapsed = await closeWithHandshakeTime(
			awaitHandshake,
			Duration.millis(100),
		)
		expect(elapsed).toBeGreaterThanOrEqual(90)
		expect(elapsed).toBeLessThan(300)
	})

	it("stops waiting when the worker dies before the handshake", async () => {
		const fake = makeFakeWorker()
		const { spawn, awaitHandshake } = makeHandshakeSpawner(() => fake.worker)
		spawn()
		const timer = setTimeout(fake.fail, 50)
		try {
			const elapsed = await closeWithHandshakeTime(
				awaitHandshake,
				Duration.millis(200),
			)
			expect(elapsed).toBeLessThan(150)
		} finally {
			clearTimeout(timer)
		}
	})
})
