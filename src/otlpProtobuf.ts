import { Result } from "effect"
import {
	ProtobufDescriptor,
	ProtobufDescriptorProto,
	ProtobufMessage,
} from "effect/protobuf"
import type {
	OtlpAnyValue,
	OtlpKeyValue,
	OtlpLogExportRequest,
	OtlpLogRecord,
	OtlpResourceLogs,
	OtlpResourceSpans,
	OtlpScopeLogs,
	OtlpScopeSpans,
	OtlpSpan,
	OtlpSpanEvent,
	OtlpTraceExportRequest,
} from "./otlp.ts"

const T = ProtobufDescriptorProto.FieldDescriptorProto_Type
const L = ProtobufDescriptorProto.FieldDescriptorProto_Label

type Field = ProtobufDescriptorProto.FieldDescriptorProto
type Message = ProtobufDescriptorProto.DescriptorProto
type Oneof = ProtobufDescriptorProto.OneofDescriptorProto

const field = (
	name: string,
	number: number,
	type: ProtobufDescriptorProto.FieldDescriptorProto_Type,
	extra: Partial<Field> = {},
): Field => ({ name, number, label: L.LABEL_OPTIONAL, type, ...extra })

const messageField = (name: string, number: number, typeName: string): Field =>
	field(name, number, T.TYPE_MESSAGE, {
		type_name: `.${typeName}`,
	})

const repeated = (name: string, number: number, typeName: string): Field =>
	field(name, number, T.TYPE_MESSAGE, {
		label: L.LABEL_REPEATED,
		type_name: `.${typeName}`,
	})

const message = (
	name: string,
	fields: ReadonlyArray<Field>,
	oneofDecl?: ReadonlyArray<Oneof>,
): Message => ({
	name,
	field: fields,
	...(oneofDecl === undefined ? {} : { oneof_decl: oneofDecl }),
})

// Only the messages and fields motel consumes are declared. Protobuf ignores
// unknown fields, which keeps newer exporters forward-compatible.
const otlpFile: ProtobufDescriptorProto.FileDescriptorProto = {
	name: "motel/otlp.proto",
	syntax: "proto3",
	message_type: [
		message("ExportTraceServiceRequest", [
			repeated("resourceSpans", 1, "ResourceSpans"),
		]),
		message("ExportLogsServiceRequest", [
			repeated("resourceLogs", 1, "ResourceLogs"),
		]),
		message("ResourceSpans", [
			messageField("resource", 1, "Resource"),
			repeated("scopeSpans", 2, "ScopeSpans"),
		]),
		message("ScopeSpans", [
			messageField("scope", 1, "InstrumentationScope"),
			repeated("spans", 2, "Span"),
		]),
		message("Span", [
			field("traceId", 1, T.TYPE_BYTES),
			field("spanId", 2, T.TYPE_BYTES),
			field("traceState", 3, T.TYPE_STRING),
			field("parentSpanId", 4, T.TYPE_BYTES),
			field("name", 5, T.TYPE_STRING),
			field("kind", 6, T.TYPE_INT32),
			field("startTimeUnixNano", 7, T.TYPE_FIXED64),
			field("endTimeUnixNano", 8, T.TYPE_FIXED64),
			repeated("attributes", 9, "KeyValue"),
			field("droppedAttributesCount", 10, T.TYPE_UINT32),
			repeated("events", 11, "Event"),
			field("droppedEventsCount", 12, T.TYPE_UINT32),
			repeated("links", 13, "Link"),
			field("droppedLinksCount", 14, T.TYPE_UINT32),
			messageField("status", 15, "Status"),
			field("flags", 16, T.TYPE_FIXED32),
		]),
		message("Event", [
			field("timeUnixNano", 1, T.TYPE_FIXED64),
			field("name", 2, T.TYPE_STRING),
			repeated("attributes", 3, "KeyValue"),
			field("droppedAttributesCount", 4, T.TYPE_UINT32),
		]),
		message("Link", [
			field("traceId", 1, T.TYPE_BYTES),
			field("spanId", 2, T.TYPE_BYTES),
			field("traceState", 3, T.TYPE_STRING),
			repeated("attributes", 4, "KeyValue"),
			field("droppedAttributesCount", 5, T.TYPE_UINT32),
			field("flags", 6, T.TYPE_FIXED32),
		]),
		message("Status", [
			field("message", 2, T.TYPE_STRING),
			field("code", 3, T.TYPE_INT32),
		]),
		message("ResourceLogs", [
			messageField("resource", 1, "Resource"),
			repeated("scopeLogs", 2, "ScopeLogs"),
		]),
		message("ScopeLogs", [
			messageField("scope", 1, "InstrumentationScope"),
			repeated("logRecords", 2, "LogRecord"),
		]),
		message("LogRecord", [
			field("timeUnixNano", 1, T.TYPE_FIXED64),
			field("severityNumber", 2, T.TYPE_INT32),
			field("severityText", 3, T.TYPE_STRING),
			messageField("body", 5, "AnyValue"),
			repeated("attributes", 6, "KeyValue"),
			field("droppedAttributesCount", 7, T.TYPE_UINT32),
			field("flags", 8, T.TYPE_FIXED32),
			field("traceId", 9, T.TYPE_BYTES),
			field("spanId", 10, T.TYPE_BYTES),
			field("observedTimeUnixNano", 11, T.TYPE_FIXED64),
			field("eventName", 12, T.TYPE_STRING),
		]),
		message("Resource", [
			repeated("attributes", 1, "KeyValue"),
			field("droppedAttributesCount", 2, T.TYPE_UINT32),
		]),
		message("InstrumentationScope", [
			field("name", 1, T.TYPE_STRING),
			field("version", 2, T.TYPE_STRING),
			repeated("attributes", 3, "KeyValue"),
			field("droppedAttributesCount", 4, T.TYPE_UINT32),
		]),
		message("KeyValue", [
			field("key", 1, T.TYPE_STRING),
			messageField("value", 2, "AnyValue"),
		]),
		message(
			"AnyValue",
			[
				field("stringValue", 1, T.TYPE_STRING, { oneof_index: 0 }),
				field("boolValue", 2, T.TYPE_BOOL, { oneof_index: 0 }),
				field("intValue", 3, T.TYPE_INT64, { oneof_index: 0 }),
				field("doubleValue", 4, T.TYPE_DOUBLE, { oneof_index: 0 }),
				field("arrayValue", 5, T.TYPE_MESSAGE, {
					oneof_index: 0,
					type_name: ".ArrayValue",
				}),
				field("kvlistValue", 6, T.TYPE_MESSAGE, {
					oneof_index: 0,
					type_name: ".KeyValueList",
				}),
				field("bytesValue", 7, T.TYPE_BYTES, { oneof_index: 0 }),
			],
			[{ name: "value" }],
		),
		message("ArrayValue", [repeated("values", 1, "AnyValue")]),
		message("KeyValueList", [repeated("values", 1, "KeyValue")]),
		message("GoogleRpcStatus", [
			field("code", 1, T.TYPE_INT32),
			field("message", 2, T.TYPE_STRING),
		]),
	],
}

const registry = Result.getOrThrow(ProtobufDescriptor.make([otlpFile]))

const descriptor = (name: string): ProtobufDescriptor.MessageDescriptor => {
	const resolved = registry.getMessage(name)
	if (resolved === undefined) {
		throw new Error(`Missing protobuf descriptor for ${name}`)
	}
	return resolved
}

const decodeTraceRequest = ProtobufMessage.decode(
	descriptor("ExportTraceServiceRequest"),
)
const decodeLogsRequest = ProtobufMessage.decode(
	descriptor("ExportLogsServiceRequest"),
)
const decodeRpcStatus = ProtobufMessage.decode(descriptor("GoogleRpcStatus"))
const encodeTraceRequest = ProtobufMessage.encode(
	descriptor("ExportTraceServiceRequest"),
)
const encodeLogsRequest = ProtobufMessage.encode(
	descriptor("ExportLogsServiceRequest"),
)
const encodeRpcStatus = ProtobufMessage.encode(descriptor("GoogleRpcStatus"))

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null

const asArray = (value: unknown): ReadonlyArray<unknown> =>
	Array.isArray(value) ? value : []

const isDefined = <A>(value: A | undefined): value is A => value !== undefined

const stringValue = (value: unknown): string | undefined =>
	typeof value === "string" && value.length > 0 ? value : undefined

const bytesToBase64 = (value: unknown): string | undefined =>
	value instanceof Uint8Array
		? Buffer.from(value).toString("base64")
		: undefined

const optionalBase64 = (value: unknown): string | undefined => {
	const encoded = bytesToBase64(value)
	return encoded === undefined || encoded.length === 0 ? undefined : encoded
}

const int64ToString = (value: unknown): string | undefined =>
	typeof value === "bigint"
		? value.toString()
		: typeof value === "number"
			? String(value)
			: typeof value === "string"
				? value
				: undefined

const toAnyValue = (value: unknown): OtlpAnyValue | undefined => {
	const record = isRecord(value) ? value : undefined
	const oneof = record === undefined ? undefined : record.value
	if (!isRecord(oneof)) return undefined
	switch (oneof._tag) {
		case "stringValue":
			return typeof oneof.value === "string"
				? { stringValue: oneof.value }
				: undefined
		case "boolValue":
			return typeof oneof.value === "boolean"
				? { boolValue: oneof.value }
				: undefined
		case "intValue": {
			const int = int64ToString(oneof.value)
			return int === undefined ? undefined : { intValue: int }
		}
		case "doubleValue":
			return typeof oneof.value === "number"
				? { doubleValue: oneof.value }
				: undefined
		case "bytesValue": {
			const bytes = bytesToBase64(oneof.value)
			return bytes === undefined ? undefined : { bytesValue: bytes }
		}
		case "arrayValue": {
			const array = isRecord(oneof.value) ? oneof.value : undefined
			return {
				arrayValue: {
					values: asArray(array?.values).map(toAnyValue).filter(isDefined),
				},
			}
		}
		case "kvlistValue": {
			const list = isRecord(oneof.value) ? oneof.value : undefined
			return {
				kvlistValue: {
					values: asArray(list?.values).map(toKeyValue),
				},
			}
		}
		default:
			return undefined
	}
}

const toKeyValue = (value: unknown): OtlpKeyValue => {
	const record = isRecord(value) ? value : {}
	return {
		key: typeof record.key === "string" ? record.key : "",
		value: toAnyValue(record.value),
	}
}

const toKeyValues = (value: unknown): ReadonlyArray<OtlpKeyValue> =>
	asArray(value).map(toKeyValue)

const toEvent = (value: unknown): OtlpSpanEvent => {
	const record = isRecord(value) ? value : {}
	return {
		timeUnixNano: int64ToString(record.timeUnixNano),
		name: stringValue(record.name),
		attributes: toKeyValues(record.attributes),
	}
}

const toStatus = (
	value: unknown,
): { code?: number; message?: string } | undefined => {
	const record = isRecord(value) ? value : undefined
	if (record === undefined) return undefined
	return {
		code: typeof record.code === "number" ? record.code : undefined,
		message: stringValue(record.message),
	}
}

const toSpan = (value: unknown): OtlpSpan => {
	const record = isRecord(value) ? value : {}
	return {
		traceId: bytesToBase64(record.traceId) ?? "",
		spanId: bytesToBase64(record.spanId) ?? "",
		parentSpanId: optionalBase64(record.parentSpanId),
		name: stringValue(record.name),
		kind: typeof record.kind === "number" ? record.kind : undefined,
		startTimeUnixNano: int64ToString(record.startTimeUnixNano),
		endTimeUnixNano: int64ToString(record.endTimeUnixNano),
		attributes: toKeyValues(record.attributes),
		status: toStatus(record.status),
		events: asArray(record.events).map(toEvent),
	}
}

const toScope = (value: unknown): { name?: string } | undefined => {
	const record = isRecord(value) ? value : undefined
	if (record === undefined) return undefined
	return { name: stringValue(record.name) }
}

const toResource = (
	value: unknown,
): { attributes?: ReadonlyArray<OtlpKeyValue> } | undefined => {
	const record = isRecord(value) ? value : undefined
	if (record === undefined) return undefined
	return { attributes: toKeyValues(record.attributes) }
}

const toScopeSpans = (value: unknown): OtlpScopeSpans => {
	const record = isRecord(value) ? value : {}
	return {
		scope: toScope(record.scope),
		spans: asArray(record.spans).map(toSpan),
	}
}

const toResourceSpans = (value: unknown): OtlpResourceSpans => {
	const record = isRecord(value) ? value : {}
	return {
		resource: toResource(record.resource),
		scopeSpans: asArray(record.scopeSpans).map(toScopeSpans),
	}
}

const toTraceRequest = (value: unknown): OtlpTraceExportRequest => {
	const record = isRecord(value) ? value : {}
	return {
		resourceSpans: asArray(record.resourceSpans).map(toResourceSpans),
	}
}

const toLogRecord = (value: unknown): OtlpLogRecord => {
	const record = isRecord(value) ? value : {}
	return {
		timeUnixNano: int64ToString(record.timeUnixNano),
		observedTimeUnixNano: int64ToString(record.observedTimeUnixNano),
		severityText: stringValue(record.severityText),
		body: toAnyValue(record.body),
		attributes: toKeyValues(record.attributes),
		traceId: bytesToBase64(record.traceId),
		spanId: bytesToBase64(record.spanId),
	}
}

const toScopeLogs = (value: unknown): OtlpScopeLogs => {
	const record = isRecord(value) ? value : {}
	return {
		scope: toScope(record.scope),
		logRecords: asArray(record.logRecords).map(toLogRecord),
	}
}

const toResourceLogs = (value: unknown): OtlpResourceLogs => {
	const record = isRecord(value) ? value : {}
	return {
		resource: toResource(record.resource),
		scopeLogs: asArray(record.scopeLogs).map(toScopeLogs),
	}
}

const toLogsRequest = (value: unknown): OtlpLogExportRequest => {
	const record = isRecord(value) ? value : {}
	return {
		resourceLogs: asArray(record.resourceLogs).map(toResourceLogs),
	}
}

export const decodeProtobufTraces = (
	bytes: Uint8Array,
): OtlpTraceExportRequest =>
	toTraceRequest(Result.getOrThrow(decodeTraceRequest(bytes)))

export const decodeProtobufLogs = (bytes: Uint8Array): OtlpLogExportRequest =>
	toLogsRequest(Result.getOrThrow(decodeLogsRequest(bytes)))

export const encodeProtobufTraceRequest = (request: object): Uint8Array =>
	Result.getOrThrow(encodeTraceRequest(request))

export const encodeProtobufLogsRequest = (request: object): Uint8Array =>
	Result.getOrThrow(encodeLogsRequest(request))

export const decodeProtobufStatus = (
	bytes: Uint8Array,
): { code: number; message: string } => {
	const decoded = Result.getOrThrow(decodeRpcStatus(bytes))
	return {
		code: typeof decoded.code === "number" ? decoded.code : 0,
		message: typeof decoded.message === "string" ? decoded.message : "",
	}
}

// OTLP full success is an Export*ServiceResponse with partial_success unset,
// which protobuf encodes as zero bytes.
export const encodeProtobufTraceSuccess = (): Uint8Array => new Uint8Array(0)

export const encodeProtobufLogsSuccess = (): Uint8Array => new Uint8Array(0)

export const encodeProtobufStatus = (
	code: number,
	message: string,
): Uint8Array => Result.getOrThrow(encodeRpcStatus({ code, message }))
