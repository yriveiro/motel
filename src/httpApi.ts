import { Duration, Effect, Schema, SchemaGetter } from "effect"
import {
	HttpApi,
	HttpApiEndpoint,
	HttpApiGroup,
	HttpApiSchema,
	OpenApi,
} from "effect/http-api"
import {
	AiCallDetail,
	AiCallSummary,
	FacetItem,
	LogItem,
	SpanId,
	SpanItem,
	StatsItem,
	TraceId,
	TraceItem,
	TraceSpanStatus,
	TraceSummaryItem,
} from "./domain.js"
import {
	IngestReadiness,
	IngestState,
} from "./services/telemetry/ingestReadiness.js"

export const Cursor = Schema.Union([
	Schema.Struct({
		kind: Schema.Literal("trace"),
		startedAt: Schema.Number,
		id: Schema.String,
	}),
	Schema.Struct({
		kind: Schema.Literal("log"),
		timestamp: Schema.Number,
		id: Schema.String,
	}),
])
const CursorFromBase64 = Schema.StringFromBase64Url.pipe(
	Schema.decodeTo(Schema.fromJsonString(Cursor)),
)

export class NotFoundError extends Schema.TaggedError<NotFoundError>()(
	"NotFoundError",
	Schema.Struct({
		_tag: Schema.tagDefaultOmit("NotFoundError"),
		error: Schema.String,
	}),
) {}

const NotFoundErrorResponse = NotFoundError.pipe(HttpApiSchema.status(404))

const ErrorResponse = Schema.Struct({ error: Schema.String })
const QueryFailures = [
	Schema.Struct({
		error: Schema.String,
		code: Schema.Literals(["QUERY_OVERLOADED", "QUERY_UNAVAILABLE"]),
	}).pipe(HttpApiSchema.status(503)),
	Schema.Struct({
		error: Schema.String,
		code: Schema.Literal("QUERY_DEADLINE"),
	}).pipe(HttpApiSchema.status(504)),
	Schema.Struct({
		error: Schema.String,
		code: Schema.Literal("STORE_BACKEND"),
	}).pipe(HttpApiSchema.status(500)),
] as const

export type QueryFailureResponse = (typeof QueryFailures)[number]["Type"]
const Meta = Schema.Struct({
	limit: Schema.Number,
	lookback: Schema.String,
	returned: Schema.Number,
	truncated: Schema.Boolean,
	nextCursor: Schema.NullOr(CursorFromBase64),
}).annotate({ identifier: "ListMeta" })

export const ServiceList = Schema.Struct({ data: Schema.Array(Schema.String) })
export const Health = Schema.Struct({
	ok: Schema.Boolean,
	service: Schema.String.pipe(
		Schema.annotateKey({
			description:
				"Stable identity string. Always 'motel-local-server' — used by the MCP shim to detect impostor processes on a stale port.",
		}),
	),
	databasePath: Schema.String,
	pid: Schema.Number.pipe(
		Schema.annotateKey({
			description:
				"Process ID of this motel instance. Used by the MCP shim to verify a registry entry points at the expected process.",
		}),
	),
	url: Schema.String.pipe(
		Schema.annotateKey({
			description:
				"Base URL this instance is actually bound to, including the dynamically-chosen port.",
		}),
	),
	workdir: Schema.String.pipe(
		Schema.annotateKey({
			description:
				"Working directory at the time the server started. Used by MCP discovery to match the current project via longest-prefix.",
		}),
	),
	startedAt: Schema.String.pipe(
		Schema.annotateKey({
			description: "ISO 8601 timestamp of when the server bound its port.",
		}),
	),
	version: Schema.String.pipe(
		Schema.annotateKey({ description: "Motel version string." }),
	),
	instanceId: Schema.optionalKey(Schema.String).pipe(
		Schema.annotateKey({
			description:
				"Managed-daemon instance nonce used for readiness and safe shutdown identity checks.",
		}),
	),
	ingest: Schema.optionalKey(IngestState).pipe(
		Schema.annotateKey({
			description:
				"Cached ingest readiness. 'ready' means the worker can take the SQLite write lock. 'starting' means the startup probe has not finished. 'failed' means the last probe or ingest failed. Absent on pre-readiness daemon builds.",
		}),
	),
})
const OtlpJsonPayload = Schema.Unknown.pipe(HttpApiSchema.asJson())
const OtlpProtobufPayload = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/x-protobuf" }),
)
const OtlpProtobufAliasPayload = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/protobuf" }),
)
const OtlpJsonExportResponse = Schema.Struct({})
	.annotate({ identifier: "OtlpJsonExportResponse" })
	.pipe(HttpApiSchema.asJson())
const OtlpProtobufExportResponse = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/x-protobuf" }),
)
const OtlpProtobufAliasExportResponse = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/protobuf" }),
)
const GoogleRpcStatus = Schema.Struct({
	code: Schema.Number,
	message: Schema.String,
}).annotate({ identifier: "GoogleRpcStatus" })
const OtlpStatusJsonInvalidArgument = GoogleRpcStatus.pipe(
	HttpApiSchema.asJson(),
	HttpApiSchema.status(400),
)
const OtlpStatusProtobufInvalidArgument = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/x-protobuf" }),
	HttpApiSchema.status(400),
)
const OtlpStatusJsonInternal = GoogleRpcStatus.pipe(
	HttpApiSchema.asJson(),
	HttpApiSchema.status(500),
)
const OtlpStatusProtobufInternal = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/x-protobuf" }),
	HttpApiSchema.status(500),
)
const OtlpStatusProtobufAliasInvalidArgument = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/protobuf" }),
	HttpApiSchema.status(400),
)
const OtlpStatusProtobufAliasInternal = Schema.Uint8Array.pipe(
	HttpApiSchema.asUint8Array({ contentType: "application/protobuf" }),
	HttpApiSchema.status(500),
)
const OtlpUnsupportedMediaType = Schema.String.pipe(
	HttpApiSchema.asText(),
	HttpApiSchema.status(415),
)
const OtlpIngestPayload = [
	OtlpJsonPayload,
	OtlpProtobufPayload,
	OtlpProtobufAliasPayload,
] as const
const OtlpIngestSuccess = [
	OtlpJsonExportResponse,
	OtlpProtobufExportResponse,
	OtlpProtobufAliasExportResponse,
] as const
const OtlpIngestError = [
	OtlpStatusJsonInvalidArgument,
	OtlpStatusProtobufInvalidArgument,
	OtlpStatusProtobufAliasInvalidArgument,
	OtlpStatusJsonInternal,
	OtlpStatusProtobufInternal,
	OtlpStatusProtobufAliasInternal,
	OtlpUnsupportedMediaType,
] as const
export const DocIndex = Schema.Struct({
	docs: Schema.Array(
		Schema.Struct({
			name: Schema.String.pipe(
				Schema.annotateKey({
					description: "Document identifier used in the URL path",
				}),
			),
			title: Schema.String.pipe(
				Schema.annotateKey({ description: "Human-readable title" }),
			),
			path: Schema.String.pipe(
				Schema.annotateKey({ description: "API path to fetch this document" }),
			),
		}),
	),
}).annotate({ identifier: "DocIndex" })
export const PlainText = Schema.String.pipe(HttpApiSchema.asText())
export const TraceSummaryList = Schema.Struct({
	data: Schema.Array(TraceSummaryItem),
	meta: Meta,
})
export const SpanResponse = Schema.Struct({ data: SpanItem })
export const SpanList = Schema.Struct({ data: Schema.Array(SpanItem) })
export const PaginatedSpanList = Schema.Struct({
	data: Schema.Array(SpanItem),
	meta: Meta,
})
export const TraceResponse = Schema.Struct({ data: TraceItem })
export const LogList = Schema.Struct({
	data: Schema.Array(LogItem),
	meta: Meta,
})
export const FacetList = Schema.Struct({ data: Schema.Array(FacetItem) })
export const StatList = Schema.Struct({ data: Schema.Array(StatsItem) })

export const AiCallList = Schema.Struct({
	data: Schema.Array(AiCallSummary),
	meta: Meta,
})
export const AiCallDetailResponse = Schema.Struct({ data: AiCallDetail })

const clampLookback = Duration.clamp({
	minimum: Duration.seconds(1),
	maximum: Duration.days(1),
})
const LookbackDuration = Schema.TemplateLiteral([
	Schema.Number.check(Schema.isGreaterThan(0)),
	Schema.Literals(["s", "m", "h", "d"]),
]).pipe(
	Schema.decodeTo(Schema.Duration, {
		decode: SchemaGetter.transform((s) => {
			const [, amount, unit] = s.match(/^(\d+)([smhd])$/i) as [
				string,
				string,
				string,
			]
			const value = Number.parseInt(amount, 10)
			switch (unit) {
				case "s":
					return clampLookback(Duration.seconds(value))
				case "m":
					return clampLookback(Duration.minutes(value))
				case "h":
					return clampLookback(Duration.hours(value))
				case "d":
					return clampLookback(Duration.days(value))
			}
			return Duration.minutes(60)
		}),
		encode: SchemaGetter.transform((d) => `${Duration.toSeconds(d)}s` as const),
	}),
	(s) =>
		s.annotate({
			description: "Time window to look back. Examples: 30m, 1h, 6h, 1d.",
		}),
)

// Shared query parameter schemas
const LookbackParam = LookbackDuration.pipe(
	Schema.withDecodingDefault(Effect.succeed("60m")),
	(s) =>
		s.annotate({
			description:
				"Time window to look back. Examples: 30m, 1h, 6h, 1d. Default: 60m",
		}),
)
const OptionalLookbackParam = Schema.optionalKey(LookbackDuration).pipe(
	Schema.annotateKey({
		description:
			"Time window to look back. Examples: 30m, 1h, 6h, 1d. Omit for no time bound (ID-scoped fetches).",
	}),
)
const TraceLimitParam = Schema.Number.check(
	Schema.isBetween({ minimum: 1, maximum: 500 }),
).pipe(
	Schema.withDecodingDefault(Effect.succeed(20)),
	Schema.annotateKey({ description: "Maximum number of results to return" }),
)
const LogLimitParam = Schema.Number.check(
	Schema.isBetween({ minimum: 1, maximum: 500 }),
).pipe(
	Schema.withDecodingDefault(Effect.succeed(100)),
	Schema.annotateKey({ description: "Maximum number of results to return" }),
)
const SpanLimitParam = Schema.Number.check(
	Schema.isBetween({ minimum: 1, maximum: 500 }),
).pipe(
	Schema.withDecodingDefault(Effect.succeed(100)),
	Schema.annotateKey({ description: "Maximum number of results to return" }),
)
const CursorParam = Schema.optionalKey(CursorFromBase64).pipe(
	Schema.annotateKey({
		description: "Opaque pagination cursor from a previous response",
	}),
)
const ServiceParam = Schema.optionalKey(Schema.String).pipe(
	Schema.annotateKey({ description: "Filter by service name" }),
)

export const MotelHttpApi = HttpApi.make("MotelTelemetry")
	.annotate(OpenApi.Title, "Motel Telemetry API")
	.annotate(OpenApi.Version, "1.0.0")
	.annotate(
		OpenApi.Description,
		"Local OpenTelemetry ingest, query, and debugging API. Accepts OTLP HTTP traces and logs, stores them in SQLite, and exposes query endpoints for TUI, CLI, and agent consumption.",
	)
	.add(
		HttpApiGroup.make("telemetry")
			.annotate(
				OpenApi.Description,
				"Query traces, spans, logs, and service metadata from the local telemetry store",
			)
			.add(
				HttpApiEndpoint.get("root", "/", { success: PlainText })
					.annotate(OpenApi.Summary, "Root endpoint")
					.annotate(
						OpenApi.Description,
						"Human-readable overview of the local telemetry server routes.",
					),

				HttpApiEndpoint.get("health", "/api/health", { success: Health })
					.annotate(OpenApi.Summary, "Health check and identity handshake")
					.annotate(
						OpenApi.Description,
						"Returns liveness, identity fields (pid, url, workdir, startedAt, version), and cached ingest readiness. Doubles as the MCP discovery handshake: clients compare the returned pid against a registry entry to detect stale registrations that now point at an impostor process on the same port.",
					),

				HttpApiEndpoint.get("readiness", "/api/readiness", {
					success: IngestReadiness,
					error: IngestReadiness.pipe(HttpApiSchema.status(503)),
				}).annotate(
					OpenApi.Summary,
					"Cached writer readiness and progress; does not enqueue database work",
				),

				HttpApiEndpoint.post("ingestTraces", "/v1/traces", {
					payload: OtlpIngestPayload,
					success: OtlpIngestSuccess,
					error: OtlpIngestError,
				})
					.annotate(OpenApi.Summary, "Ingest OTLP traces")
					.annotate(
						OpenApi.Description,
						"Accepts an OTLP/HTTP trace export request as application/json, application/x-protobuf, or application/protobuf (alias) and stores it in the local SQLite telemetry store. A request with a missing Content-Type is decoded as JSON. The success media type echoes the request's normalized media type. A 200 body is an ExportTraceServiceResponse with partial_success unset: {} for JSON, zero bytes for protobuf. The inserted span count is returned in the x-motel-inserted-spans header. A 400 or 500 body is a google.rpc.Status encoded like the request. An unknown Content-Type is rejected with 415 text/plain.",
					),

				HttpApiEndpoint.post("ingestLogs", "/v1/logs", {
					payload: OtlpIngestPayload,
					success: OtlpIngestSuccess,
					error: OtlpIngestError,
				})
					.annotate(OpenApi.Summary, "Ingest OTLP logs")
					.annotate(
						OpenApi.Description,
						"Accepts an OTLP/HTTP log export request as application/json, application/x-protobuf, or application/protobuf (alias) and stores it in the local SQLite telemetry store. A request with a missing Content-Type is decoded as JSON. The success media type echoes the request's normalized media type. A 200 body is an ExportLogsServiceResponse with partial_success unset: {} for JSON, zero bytes for protobuf. The inserted log count is returned in the x-motel-inserted-logs header. A 400 or 500 body is a google.rpc.Status encoded like the request. An unknown Content-Type is rejected with 415 text/plain.",
					),

				HttpApiEndpoint.get("services", "/api/services", {
					success: ServiceList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "List active services")
					.annotate(
						OpenApi.Description,
						"Returns service names that have emitted spans or logs within the default lookback window. Use this to discover what services are reporting, then query their traces or logs.",
					),

				HttpApiEndpoint.get("traces", "/api/traces", {
					query: {
						service: ServiceParam,
						limit: TraceLimitParam,
						lookback: LookbackParam,
						cursor: CursorParam,
					},
					success: TraceSummaryList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "List recent traces")
					.annotate(
						OpenApi.Description,
						"Returns compact trace summaries ordered by start time descending. Use /api/traces/{traceId} for the full span tree. Supports cursor pagination and applies default/max limit and lookback bounds.",
					),

				HttpApiEndpoint.get("searchTraces", "/api/traces/search", {
					query: {
						service: ServiceParam,
						operation: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Substring match against span operation names (case-insensitive)",
							}),
						),
						status: Schema.optionalKey(TraceSpanStatus).pipe(
							Schema.annotateKey({
								description:
									"Filter by trace health: 'error' = at least one span errored, 'ok' = no errors",
							}),
						),
						minDurationMs: Schema.optionalKey(Schema.Number).pipe(
							Schema.annotateKey({
								description:
									"Only return traces slower than this threshold (milliseconds)",
							}),
						),
						aiText: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"FTS match against AI prompt/response/tool content across all spans in the trace. Tokens are prefix-matched and implicitly AND'd.",
							}),
						),
						lookback: LookbackParam,
						limit: TraceLimitParam,
						cursor: CursorParam,
					},
					success: TraceSummaryList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Search traces with filters")
					.annotate(
						OpenApi.Description,
						"Search compact trace summaries with filters. Use /api/traces/{traceId} for full details. Supports cursor pagination, attr.<key> filters in the query string, and aiText for full-text search across LLM prompt/response content.",
					),

				HttpApiEndpoint.get("traceStats", "/api/traces/stats", {
					query: {
						groupBy: Schema.String.pipe(
							Schema.annotateKey({
								description:
									"Grouping field: service, operation, status, or attr.<key>",
							}),
						),
						agg: Schema.Literals([
							"count",
							"avg_duration",
							"p95_duration",
							"error_rate",
						]),
						service: ServiceParam,
						operation: Schema.optionalKey(Schema.String),
						status: Schema.optionalKey(TraceSpanStatus),
						minDurationMs: Schema.optionalKey(Schema.Number),
						lookback: LookbackParam,
						limit: TraceLimitParam,
					},
					success: StatList,
					error: [ErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Aggregate trace statistics")
					.annotate(
						OpenApi.Description,
						"Returns grouped trace aggregates such as count, average duration, p95 duration, or error rate. Supports the same core filters as trace search plus groupBy dimensions like service, operation, status, and attr.<key>.",
					),

				HttpApiEndpoint.get("trace", "/api/traces/:traceId", {
					params: {
						traceId: TraceId.pipe(
							Schema.annotateKey({
								description: "Full 32-character hex trace ID",
							}),
						),
					},
					success: TraceResponse,
					error: [NotFoundErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Get a single trace")
					.annotate(
						OpenApi.Description,
						"Returns the full trace with all spans ordered by parent-child hierarchy. Returns 404 if the trace ID is not found or has expired.",
					),

				HttpApiEndpoint.get("traceLogs", "/api/traces/:traceId/logs", {
					params: {
						traceId: TraceId.pipe(
							Schema.annotateKey({
								description: "Full 32-character hex trace ID",
							}),
						),
					},
					query: {
						lookback: OptionalLookbackParam,
						limit: LogLimitParam,
						cursor: CursorParam,
					},
					success: LogList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Get logs for a trace")
					.annotate(
						OpenApi.Description,
						"Returns log records correlated with the given trace, across all spans. Ordered by timestamp descending. Supports cursor pagination. Lookback is unbounded unless explicitly passed.",
					),

				HttpApiEndpoint.get("traceSpans", "/api/traces/:traceId/spans", {
					params: {
						traceId: TraceId.pipe(
							Schema.annotateKey({
								description: "Full 32-character hex trace ID",
							}),
						),
					},
					success: SpanList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "List spans for a trace")
					.annotate(
						OpenApi.Description,
						"Returns the flat list of spans for one trace, preserving trace context on each row. Useful for span-level filtering and sorting without traversing the full tree shape.",
					),

				HttpApiEndpoint.get("span", "/api/spans/:spanId", {
					params: {
						spanId: SpanId.pipe(
							Schema.annotateKey({
								description: "Full 16-character hex span ID",
							}),
						),
					},
					success: SpanResponse,
					error: [NotFoundErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Get a single span")
					.annotate(
						OpenApi.Description,
						"Returns a span by its ID, including the parent trace ID and root operation name for context. Returns 404 if the span is not found.",
					),

				HttpApiEndpoint.get("spanLogs", "/api/spans/:spanId/logs", {
					params: {
						spanId: SpanId.pipe(
							Schema.annotateKey({
								description: "Full 16-character hex span ID",
							}),
						),
					},
					query: {
						lookback: OptionalLookbackParam,
						limit: LogLimitParam,
						cursor: CursorParam,
					},
					success: LogList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Get logs for a span")
					.annotate(
						OpenApi.Description,
						"Returns log records correlated with the given span. Ordered by timestamp descending. Supports cursor pagination. Lookback is unbounded unless explicitly passed.",
					),

				HttpApiEndpoint.get("searchSpans", "/api/spans/search", {
					query: {
						service: ServiceParam,
						traceId: Schema.optionalKey(TraceId).pipe(
							Schema.annotateKey({
								description: "Scope search to a single trace",
							}),
						),
						operation: Schema.optionalKey(Schema.String),
						parentOperation: Schema.optionalKey(Schema.String),
						status: Schema.optionalKey(TraceSpanStatus),
						minDurationMs: Schema.optionalKey(Schema.Number).pipe(
							Schema.annotateKey({
								description:
									"Only return spans at least this many ms in duration.",
							}),
						),
						sort: Schema.optionalKey(
							Schema.Literals(["duration_desc", "start_desc"]),
						).pipe(
							Schema.annotateKey({
								description:
									"Sort order. duration_desc = slowest first; default start_desc = newest first.",
							}),
						),
						lookback: LookbackParam,
						limit: SpanLimitParam,
					},
					success: PaginatedSpanList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Search spans directly")
					.annotate(
						OpenApi.Description,
						"Search spans directly instead of root traces. Supports service, traceId, operation, parentOperation, status, minDurationMs, sort (duration_desc|start_desc), lookback, limit, attr.<key>=<value> (exact match), and attrContains.<key>=<substring> (case-insensitive substring search inside attribute values). Use minDurationMs + sort=duration_desc to find the slowest spans in a trace or service.",
					),

				HttpApiEndpoint.get("logs", "/api/logs", {
					query: {
						service: ServiceParam,
						severity: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Filter by log severity: TRACE, DEBUG, INFO, WARN, ERROR, FATAL (case-insensitive)",
							}),
						),
						traceId: Schema.optionalKey(TraceId).pipe(
							Schema.annotateKey({ description: "Filter logs by trace ID" }),
						),
						spanId: Schema.optionalKey(SpanId).pipe(
							Schema.annotateKey({ description: "Filter logs by span ID" }),
						),
						body: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Substring match against log body (case-insensitive)",
							}),
						),
						lookback: LookbackParam,
						limit: LogLimitParam,
						cursor: CursorParam,
					},
					success: LogList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Search logs")
					.annotate(
						OpenApi.Description,
						"Search log records by service, severity, trace/span correlation, or body text (case-insensitive). Supports attr.<key>=<value> (exact match) and attrContains.<key>=<substring> (case-insensitive substring) in the query string. Cursor pagination and bounded lookback/limit defaults. Ordered by timestamp descending.",
					),

				HttpApiEndpoint.get("searchLogs", "/api/logs/search", {
					query: {
						service: ServiceParam,
						severity: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Filter by log severity: TRACE, DEBUG, INFO, WARN, ERROR, FATAL (case-insensitive)",
							}),
						),
						traceId: Schema.optionalKey(TraceId),
						spanId: Schema.optionalKey(SpanId),
						body: Schema.optionalKey(Schema.String),
						lookback: LookbackParam,
						limit: LogLimitParam,
						cursor: CursorParam,
					},
					success: LogList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Alias for log search")
					.annotate(
						OpenApi.Description,
						"Same behavior as GET /api/logs. Exists as an explicit search endpoint for agents and scripts that distinguish list vs search routes.",
					),

				HttpApiEndpoint.get("logStats", "/api/logs/stats", {
					query: {
						groupBy: Schema.String.pipe(
							Schema.annotateKey({
								description:
									"Grouping field: service, severity, scope, or attr.<key>",
							}),
						),
						agg: Schema.Literals(["count"]),
						service: ServiceParam,
						traceId: Schema.optionalKey(TraceId),
						spanId: Schema.optionalKey(SpanId),
						body: Schema.optionalKey(Schema.String),
						lookback: LookbackParam,
						limit: LogLimitParam,
					},
					success: StatList,
					error: [ErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Aggregate log statistics")
					.annotate(
						OpenApi.Description,
						"Returns grouped log counts by fields like severity, service, scope, or attr.<key>. Useful for quickly understanding log distribution before drilling into raw entries.",
					),

				HttpApiEndpoint.get("docs", "/api/docs", { success: DocIndex })
					.annotate(OpenApi.Summary, "List available documentation")
					.annotate(
						OpenApi.Description,
						"Returns an index of available documentation pages. Use GET /api/docs/{name} to fetch the full content of a specific document.",
					),

				HttpApiEndpoint.get("doc", "/api/docs/:name", {
					params: {
						name: Schema.String.pipe(
							Schema.annotateKey({
								description:
									"Document name: 'debug' for the debug workflow skill, 'effect' for Effect-specific instrumentation guidance",
							}),
						),
					},
					success: PlainText,
					error: NotFoundErrorResponse,
				})
					.annotate(OpenApi.Summary, "Get a documentation page")
					.annotate(
						OpenApi.Description,
						"Returns the full markdown content of a documentation page. Available documents: 'debug' (hypothesis-driven debugging workflow using motel), 'effect' (Effect-specific instrumentation and runtime guidance).",
					),

				HttpApiEndpoint.get("facets", "/api/facets", {
					query: {
						type: Schema.Literals(["traces", "logs"]).pipe(
							Schema.annotateKey({
								description:
									"Data source to facet: 'traces' facets span columns, 'logs' facets log columns",
							}),
						),
						field: Schema.String.pipe(
							Schema.annotateKey({
								description:
									"Column to facet. Traces: service, operation, status, attribute_keys, attribute_values. Logs: service, severity, scope. For attribute_values, also pass key=<attribute-name>.",
							}),
						),
						key: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Attribute key to get values for (required when field=attribute_values).",
							}),
						),
						service: ServiceParam,
						lookback: LookbackParam,
						limit: TraceLimitParam,
					},
					success: FacetList,
					error: [ErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Get facet value counts")
					.annotate(
						OpenApi.Description,
						"Returns distinct values and their counts for a given field, useful for discovering what data exists before querying. Examples: ?type=logs&field=severity returns log level distribution; ?type=traces&field=attribute_keys&service=opencode lists top span attribute keys; ?type=traces&field=attribute_values&key=ai.model.id lists values seen for that key.",
					),

				// AI Call endpoints
				HttpApiEndpoint.get("aiCalls", "/api/ai/calls", {
					query: {
						service: ServiceParam,
						traceId: Schema.optionalKey(TraceId),
						sessionId: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description: "Filter by ai.telemetry.metadata.sessionId",
							}),
						),
						functionId: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description: "Filter by ai.telemetry.functionId",
							}),
						),
						provider: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Filter by ai.model.provider (e.g. openai.responses)",
							}),
						),
						model: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description: "Filter by ai.model.id (e.g. gpt-5.4)",
							}),
						),
						operation: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Filter by AI operation: streamText, generateText, streamObject, etc.",
							}),
						),
						status: Schema.optionalKey(TraceSpanStatus),
						minDurationMs: Schema.optionalKey(Schema.Number),
						text: Schema.optionalKey(Schema.String).pipe(
							Schema.annotateKey({
								description:
									"Case-insensitive substring search across prompt, response, and tool content",
							}),
						),
						lookback: LookbackParam,
						limit: TraceLimitParam,
					},
					success: AiCallList,
					error: QueryFailures,
				})
					.annotate(OpenApi.Summary, "Search AI calls")
					.annotate(
						OpenApi.Description,
						"Search AI SDK calls (streamText, generateText, etc.) with normalized fields. Returns compact summaries with previews — use /api/ai/calls/{spanId} for full prompt/response payloads. Supports filtering by service, session, model, provider, function, operation, status, duration, and free-text search across prompt/response content.",
					),

				HttpApiEndpoint.get("aiCall", "/api/ai/calls/:spanId", {
					params: {
						spanId: SpanId.pipe(
							Schema.annotateKey({ description: "The span ID of the AI call" }),
						),
					},
					success: AiCallDetailResponse,
					error: [NotFoundErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Get AI call detail")
					.annotate(
						OpenApi.Description,
						"Returns the full detail of a single AI call including complete prompt messages, response text, tool calls with args, token usage, timing, provider metadata, and correlated logs.",
					),

				HttpApiEndpoint.get("aiStats", "/api/ai/stats", {
					query: {
						groupBy: Schema.Literals([
							"provider",
							"model",
							"functionId",
							"sessionId",
							"status",
						]).pipe(
							Schema.annotateKey({
								description: "Group results by this field",
							}),
						),
						agg: Schema.Literals([
							"count",
							"avg_duration",
							"p95_duration",
							"total_input_tokens",
							"total_output_tokens",
						]).pipe(
							Schema.annotateKey({ description: "Aggregation function" }),
						),
						service: ServiceParam,
						traceId: Schema.optionalKey(TraceId),
						sessionId: Schema.optionalKey(Schema.String),
						functionId: Schema.optionalKey(Schema.String),
						provider: Schema.optionalKey(Schema.String),
						model: Schema.optionalKey(Schema.String),
						operation: Schema.optionalKey(Schema.String),
						status: Schema.optionalKey(TraceSpanStatus),
						minDurationMs: Schema.optionalKey(Schema.Number),
						lookback: LookbackParam,
						limit: TraceLimitParam,
					},
					success: StatList,
					error: [ErrorResponse, ...QueryFailures],
				})
					.annotate(OpenApi.Summary, "Aggregate AI call statistics")
					.annotate(
						OpenApi.Description,
						"Returns grouped statistics for AI calls. Supports grouping by provider, model, functionId, sessionId, or status with aggregations: count, avg_duration, p95_duration, total_input_tokens, total_output_tokens.",
					),
			),
	)

export const motelOpenApiSpec = OpenApi.fromApi(MotelHttpApi)
