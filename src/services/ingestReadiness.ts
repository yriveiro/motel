import { Schema } from "effect"

export const IngestReadiness = Schema.Literals(["starting", "ready", "failed"])
export type IngestReadiness = typeof IngestReadiness.Type

let current: IngestReadiness = "starting"

/** The /api/health route is synchronous, so the ingest client caches the last
 *  writer probe here and the route reads it without touching the database. */
export const getIngestReadiness = (): IngestReadiness => current

export const setIngestReadiness = (next: IngestReadiness): void => {
	current = next
}
