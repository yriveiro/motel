import { Schema } from "effect"

export const LockPayload = Schema.Struct({
	pid: Schema.Number,
	createdAt: Schema.String,
	processIdentity: Schema.optional(Schema.String),
})
export type LockPayload = typeof LockPayload.Type

export const HealthPayload = Schema.Struct({
	ok: Schema.Boolean,
	service: Schema.String,
	databasePath: Schema.String,
	pid: Schema.Number,
	url: Schema.String,
	workdir: Schema.String,
	startedAt: Schema.String,
	version: Schema.String,
	instanceId: Schema.optional(Schema.String),
	ingest: Schema.optional(Schema.Literals(["starting", "ready", "failed"])),
})
export type HealthPayload = typeof HealthPayload.Type

export const RegistryEntry = Schema.Struct({
	pid: Schema.Number,
	url: Schema.String,
	workdir: Schema.String,
	startedAt: Schema.String,
	version: Schema.String,
	instanceId: Schema.optional(Schema.String),
	processIdentity: Schema.optional(Schema.String),
	// Older daemon builds omit this. Consumers treat a missing value as
	// unknown and fall back to the health probe.
	databasePath: Schema.optional(Schema.String),
})
export type RegistryEntry = typeof RegistryEntry.Type
