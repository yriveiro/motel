import { expect, test } from "bun:test"
import { Option, Schema } from "effect"
import { HealthPayload, LockPayload, RegistryEntry } from "./processPayloads.js"

const health = {
	ok: true,
	service: "motel-local-server",
	databasePath: "/tmp/telemetry.sqlite",
	pid: 4242,
	url: "http://127.0.0.1:27686",
	workdir: "/tmp/project",
	startedAt: "2026-12-10T00:00:00.000Z",
	version: "test",
}

const registry = {
	pid: 4242,
	url: "http://127.0.0.1:27686",
	workdir: "/tmp/project",
	startedAt: "2026-12-10T00:00:00.000Z",
	version: "test",
}

test("lock payload requires the pid and creation time", () => {
	expect(
		Option.isSome(
			Schema.decodeUnknownOption(LockPayload)({ pid: 1, createdAt: "now" }),
		),
	).toBe(true)
	expect(
		Option.isSome(
			Schema.decodeUnknownOption(LockPayload)({
				pid: 1,
				createdAt: "now",
				processIdentity: "identity",
			}),
		),
	).toBe(true)
	expect(
		Option.isNone(
			Schema.decodeUnknownOption(LockPayload)({ createdAt: "now" }),
		),
	).toBe(true)
	expect(
		Option.isNone(
			Schema.decodeUnknownOption(LockPayload)({ pid: "1", createdAt: "now" }),
		),
	).toBe(true)
})

test("health payload tolerates an older response without optional fields", () => {
	expect(Option.isSome(Schema.decodeUnknownOption(HealthPayload)(health))).toBe(
		true,
	)
	expect(
		Option.isSome(
			Schema.decodeUnknownOption(HealthPayload)({
				...health,
				instanceId: "instance",
				ingest: "ready",
			}),
		),
	).toBe(true)
	expect(
		Option.isNone(
			Schema.decodeUnknownOption(HealthPayload)({
				...health,
				workdir: undefined,
			}),
		),
	).toBe(true)
	expect(
		Option.isNone(
			Schema.decodeUnknownOption(HealthPayload)({ ...health, ok: "yes" }),
		),
	).toBe(true)
})

test("registry payload rejects a missing payload and keeps optional fields", () => {
	expect(
		Option.isSome(Schema.decodeUnknownOption(RegistryEntry)(registry)),
	).toBe(true)
	expect(
		Option.isSome(
			Schema.decodeUnknownOption(RegistryEntry)({
				...registry,
				instanceId: "instance",
				processIdentity: "identity",
				databasePath: "/tmp/telemetry.sqlite",
			}),
		),
	).toBe(true)
	expect(
		Option.isNone(Schema.decodeUnknownOption(RegistryEntry)({ pid: 4242 })),
	).toBe(true)
	expect(
		Option.isNone(
			Schema.decodeUnknownOption(RegistryEntry)({ ...registry, pid: "4242" }),
		),
	).toBe(true)
})
