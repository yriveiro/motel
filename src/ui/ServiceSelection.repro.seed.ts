/**
 * Seed script for ServiceSelection.repro.test.ts. Invoked as a child process
 * so `Config.ts` picks up the test DB path at module-load time.
 *
 * The DB holds a log-only service that sorts before a service with traces.
 * The TUI starts with no remembered selection, so the old resolver picked the
 * first service name and showed an empty trace list.
 */

import { Effect } from "effect"
import { storeRuntime } from "../Runtime.ts"
import { TelemetryStore } from "../services/telemetry/TelemetryStore.ts"

const LOG_ONLY_SERVICE = "aaa-logs-only"
const TRACE_SERVICE = "zzz-traces"
const now = BigInt(Date.now()) * 1_000_000n
const resource = (service: string) => ({
	attributes: [{ key: "service.name", value: { stringValue: service } }],
})

await storeRuntime.runPromise(
	Effect.flatMap(TelemetryStore, (store) =>
		Effect.all([
			store.ingestLogs({
				resourceLogs: [
					{
						resource: resource(LOG_ONLY_SERVICE),
						scopeLogs: [
							{
								logRecords: [
									{
										timeUnixNano: String(now),
										body: { stringValue: "only a log is stored here" },
									},
								],
							},
						],
					},
				],
			}),
			store.ingestTraces({
				resourceSpans: [
					{
						resource: resource(TRACE_SERVICE),
						scopeSpans: [
							{
								spans: [
									{
										traceId: "a".repeat(32),
										spanId: "a".repeat(16),
										name: "zzzOp",
										kind: 1,
										startTimeUnixNano: String(now - 1_000_000n),
										endTimeUnixNano: String(now),
									},
								],
							},
						],
					},
				],
			}),
		]),
	),
)
process.exit(0)
