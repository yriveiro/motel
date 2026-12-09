import { Root } from "protobufjs"
import type { OtlpLogExportRequest, OtlpTraceExportRequest } from "./otlp.ts"

// @opentelemetry/otlp-transformer@0.302.0 stopped shipping its generated
// protobuf root, so the decoder owns the wire schema it reads. Only the
// messages and fields motel consumes are declared; protobuf ignores unknown
// fields, which keeps newer exporters forward-compatible.
const root = Root.fromJSON({
	nested: {
		ExportTraceServiceRequest: {
			fields: {
				resourceSpans: { rule: "repeated", type: "ResourceSpans", id: 1 },
			},
		},
		ExportLogsServiceRequest: {
			fields: {
				resourceLogs: { rule: "repeated", type: "ResourceLogs", id: 1 },
			},
		},
		ResourceSpans: {
			fields: {
				resource: { type: "Resource", id: 1 },
				scopeSpans: { rule: "repeated", type: "ScopeSpans", id: 2 },
			},
		},
		ScopeSpans: {
			fields: {
				scope: { type: "InstrumentationScope", id: 1 },
				spans: { rule: "repeated", type: "Span", id: 2 },
			},
		},
		Span: {
			fields: {
				traceId: { type: "bytes", id: 1 },
				spanId: { type: "bytes", id: 2 },
				traceState: { type: "string", id: 3 },
				parentSpanId: { type: "bytes", id: 4 },
				name: { type: "string", id: 5 },
				kind: { type: "int32", id: 6 },
				startTimeUnixNano: { type: "fixed64", id: 7 },
				endTimeUnixNano: { type: "fixed64", id: 8 },
				attributes: { rule: "repeated", type: "KeyValue", id: 9 },
				droppedAttributesCount: { type: "uint32", id: 10 },
				events: { rule: "repeated", type: "Event", id: 11 },
				droppedEventsCount: { type: "uint32", id: 12 },
				links: { rule: "repeated", type: "Link", id: 13 },
				droppedLinksCount: { type: "uint32", id: 14 },
				status: { type: "Status", id: 15 },
				flags: { type: "fixed32", id: 16 },
			},
		},
		Event: {
			fields: {
				timeUnixNano: { type: "fixed64", id: 1 },
				name: { type: "string", id: 2 },
				attributes: { rule: "repeated", type: "KeyValue", id: 3 },
				droppedAttributesCount: { type: "uint32", id: 4 },
			},
		},
		Link: {
			fields: {
				traceId: { type: "bytes", id: 1 },
				spanId: { type: "bytes", id: 2 },
				traceState: { type: "string", id: 3 },
				attributes: { rule: "repeated", type: "KeyValue", id: 4 },
				droppedAttributesCount: { type: "uint32", id: 5 },
				flags: { type: "fixed32", id: 6 },
			},
		},
		Status: {
			fields: {
				message: { type: "string", id: 2 },
				code: { type: "int32", id: 3 },
			},
		},
		ResourceLogs: {
			fields: {
				resource: { type: "Resource", id: 1 },
				scopeLogs: { rule: "repeated", type: "ScopeLogs", id: 2 },
			},
		},
		ScopeLogs: {
			fields: {
				scope: { type: "InstrumentationScope", id: 1 },
				logRecords: { rule: "repeated", type: "LogRecord", id: 2 },
			},
		},
		LogRecord: {
			fields: {
				timeUnixNano: { type: "fixed64", id: 1 },
				severityNumber: { type: "int32", id: 2 },
				severityText: { type: "string", id: 3 },
				body: { type: "AnyValue", id: 5 },
				attributes: { rule: "repeated", type: "KeyValue", id: 6 },
				droppedAttributesCount: { type: "uint32", id: 7 },
				flags: { type: "fixed32", id: 8 },
				traceId: { type: "bytes", id: 9 },
				spanId: { type: "bytes", id: 10 },
				observedTimeUnixNano: { type: "fixed64", id: 11 },
				eventName: { type: "string", id: 12 },
			},
		},
		Resource: {
			fields: {
				attributes: { rule: "repeated", type: "KeyValue", id: 1 },
				droppedAttributesCount: { type: "uint32", id: 2 },
			},
		},
		InstrumentationScope: {
			fields: {
				name: { type: "string", id: 1 },
				version: { type: "string", id: 2 },
				attributes: { rule: "repeated", type: "KeyValue", id: 3 },
				droppedAttributesCount: { type: "uint32", id: 4 },
			},
		},
		KeyValue: {
			fields: {
				key: { type: "string", id: 1 },
				value: { type: "AnyValue", id: 2 },
			},
		},
		AnyValue: {
			oneofs: {
				value: {
					oneof: [
						"stringValue",
						"boolValue",
						"intValue",
						"doubleValue",
						"arrayValue",
						"kvlistValue",
						"bytesValue",
					],
				},
			},
			fields: {
				stringValue: { type: "string", id: 1 },
				boolValue: { type: "bool", id: 2 },
				intValue: { type: "int64", id: 3 },
				doubleValue: { type: "double", id: 4 },
				arrayValue: { type: "ArrayValue", id: 5 },
				kvlistValue: { type: "KeyValueList", id: 6 },
				bytesValue: { type: "bytes", id: 7 },
			},
		},
		ArrayValue: {
			fields: {
				values: { rule: "repeated", type: "AnyValue", id: 1 },
			},
		},
		KeyValueList: {
			fields: {
				values: { rule: "repeated", type: "KeyValue", id: 1 },
			},
		},
		ExportTracePartialSuccess: {
			fields: {
				rejectedSpans: { type: "int64", id: 1 },
				errorMessage: { type: "string", id: 2 },
			},
		},
		ExportTraceServiceResponse: {
			fields: {
				partialSuccess: { type: "ExportTracePartialSuccess", id: 1 },
			},
		},
		ExportLogsPartialSuccess: {
			fields: {
				rejectedLogRecords: { type: "int64", id: 1 },
				errorMessage: { type: "string", id: 2 },
			},
		},
		ExportLogsServiceResponse: {
			fields: {
				partialSuccess: { type: "ExportLogsPartialSuccess", id: 1 },
			},
		},
		google: {
			nested: {
				rpc: {
					nested: {
						Status: {
							fields: {
								code: { type: "int32", id: 1 },
								message: { type: "string", id: 2 },
							},
						},
					},
				},
			},
		},
	},
})

const traceRequest = root.lookupType("ExportTraceServiceRequest")
const logsRequest = root.lookupType("ExportLogsServiceRequest")
const traceResponse = root.lookupType("ExportTraceServiceResponse")
const logsResponse = root.lookupType("ExportLogsServiceResponse")
const rpcStatus = root.lookupType("google.rpc.Status")

const decodeOptions = {
	longs: String,
	enums: Number,
	bytes: String,
	defaults: false,
	arrays: true,
	objects: true,
}

export const decodeProtobufTraces = (
	bytes: Uint8Array,
): OtlpTraceExportRequest =>
	traceRequest.toObject(
		traceRequest.decode(bytes),
		decodeOptions,
	) as OtlpTraceExportRequest

export const decodeProtobufLogs = (bytes: Uint8Array): OtlpLogExportRequest =>
	logsRequest.toObject(
		logsRequest.decode(bytes),
		decodeOptions,
	) as OtlpLogExportRequest

// OTLP full success is an Export*ServiceResponse with partial_success unset,
// which protobuf encodes as zero bytes.
export const encodeProtobufTraceSuccess = (): Uint8Array =>
	traceResponse.encode({}).finish()

export const encodeProtobufLogsSuccess = (): Uint8Array =>
	logsResponse.encode({}).finish()

export const encodeProtobufStatus = (
	code: number,
	message: string,
): Uint8Array => rpcStatus.encode({ code, message }).finish()
