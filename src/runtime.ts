import { BunHttpClient } from "@effect/platform-bun"
import { Layer, ManagedRuntime } from "effect"
import { OtlpLogger, OtlpSerialization, OtlpTracer } from "effect/observability"
import { config } from "./config.js"
import { ReadonlyStoreBridgeLive } from "./services/query/readonlyStoreBridge.js"
import { TelemetryStoreLive } from "./services/telemetry/TelemetryStoreBun.js"

const telemetryResource = {
	serviceName: config.otel.serviceName,
	attributes: {
		"deployment.environment.name": "local",
		"service.instance.id": "motel.local",
	},
}

// `Otlp.layerJson` posts all three signals under one base URL and always
// exports metrics. Use the per-signal layers so the separate
// `MOTEL_OTEL_EXPORTER_URL` and `MOTEL_OTEL_LOGS_EXPORTER_URL` overrides keep
// working, and so motel does not post metrics it never ingested.
const telemetryLayer = Layer.mergeAll(
	OtlpTracer.layer({
		url: config.otel.exporterUrl,
		resource: telemetryResource,
	}),
	OtlpLogger.layer({
		url: config.otel.logsExporterUrl,
		resource: telemetryResource,
		mergeWithExisting: false,
	}),
).pipe(
	Layer.provide(
		Layer.mergeAll(OtlpSerialization.layerJson, BunHttpClient.layerOptions({})),
	),
)

// TUI-side runtime is readonly — a daemon/worker writer owns the DB
// lock while ingests are in flight, and trying to grab the write lock
// for schema init on startup causes "database is locked" on bun dev.
const QueryRuntimeLive = config.otel.enabled
	? Layer.mergeAll(ReadonlyStoreBridgeLive, telemetryLayer)
	: ReadonlyStoreBridgeLive

export const queryRuntime = ManagedRuntime.make(QueryRuntimeLive)
// `storeRuntime` is the full writer runtime, exposed for the telemetry
// test suite (and any future tooling that needs the ingest side). The
// TUI itself only consumes `queryRuntime`, which is readonly.
export const storeRuntime = ManagedRuntime.make(TelemetryStoreLive)
