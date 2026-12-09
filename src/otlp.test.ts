import { describe, expect, test } from "bun:test"
import { attributeMap, normalizeOtlpBinaryId } from "./otlp.ts"
import { decodeProtobufLogs, decodeProtobufTraces } from "./otlpProtobuf.ts"

// Wire fixtures encoded by @opentelemetry/otlp-transformer@0.214.0, whose
// generated protobuf root was removed in 0.302.0. Keeping the bytes fixed
// proves the replacement decoder reads real OTLP wire format rather than
// matching a schema it also produced.
const traceFixture =
	"Cp8CCh0KGwoMc2VydmljZS5uYW1lEgsKCXByb3RvLXN2YxL9AQoNCgtwcm90by1zY29wZRLrAQoQASNFZ4mrze8BI0VniavN7xIIASNFZ4mrze8iCP7cuph2VDIQKgJvcDACOQAAKjb+nJcXQQAvko/+nJcXShQKC2h0dHAubWV0aG9kEgUKA0dFVEoXChBodHRwLnN0YXR1c19jb2RlEgMYyAFKCgoEZmxhZxICEAFKEgoFcmF0aW8SCSEAAAAAAADgP0oMCgRibG9iEgQ6AmhpShMKBGxpc3QSCyoJCgMKAWEKAhgCShMKA21hcBIMMgoKCAoBaxIDCgF2WhoJgLIQRf6clxcSBWV2ZW50GggKAWUSAwoBdnoIEgRib29tGAI="

const logsFixture =
	"CnsKHQobCgxzZXJ2aWNlLm5hbWUSCwoJcHJvdG8tc3ZjEloKDQoLcHJvdG8tc2NvcGUSSQkAACo2/pyXFxAJGgRJTkZPKgcKBWhlbGxvMggKAWsSAwoBdkoQASNFZ4mrze8BI0VniavN71IIASNFZ4mrze9ZAOEfPP6clxc="

describe("normalizeOtlpBinaryId", () => {
	test("normalizes hex and canonical base64 IDs", () => {
		expect(normalizeOtlpBinaryId("0123456789ABCDEF", 8)).toBe(
			"0123456789abcdef",
		)
		expect(
			normalizeOtlpBinaryId(
				Buffer.from("0123456789abcdef", "hex").toString("base64"),
				8,
			),
		).toBe("0123456789abcdef")
		expect(
			normalizeOtlpBinaryId(
				Buffer.from("0123456789abcdef0123456789abcdef", "hex").toString(
					"base64",
				),
				16,
			),
		).toBe("0123456789abcdef0123456789abcdef")
	})

	test("preserves non-standard human-readable IDs", () => {
		expect(normalizeOtlpBinaryId("ai-stream-1", 8)).toBe("ai-stream-1")
		expect(normalizeOtlpBinaryId("ai-stream-2", 8)).toBe("ai-stream-2")
		expect(normalizeOtlpBinaryId("trace-ai", 16)).toBe("trace-ai")
	})

	test("returns null for absent IDs", () => {
		expect(normalizeOtlpBinaryId(null, 16)).toBeNull()
		expect(normalizeOtlpBinaryId(undefined, 8)).toBeNull()
		expect(normalizeOtlpBinaryId("", 16)).toBeNull()
	})
})

describe("protobuf OTLP decoders", () => {
	test("decodes traces into the JSON ingest shape", () => {
		const resourceSpans = decodeProtobufTraces(
			Buffer.from(traceFixture, "base64"),
		).resourceSpans?.[0]
		expect(resourceSpans?.resource?.attributes).toEqual([
			{ key: "service.name", value: { stringValue: "proto-svc" } },
		])

		const scopeSpans = resourceSpans?.scopeSpans?.[0]
		expect(scopeSpans?.scope?.name).toBe("proto-scope")

		const span = scopeSpans?.spans?.[0]
		expect(span?.name).toBe("op")
		expect(span?.kind).toBe(2)
		expect(span?.startTimeUnixNano).toBe("1700000000000000000")
		expect(span?.endTimeUnixNano).toBe("1700000001500000000")
		expect(normalizeOtlpBinaryId(span?.traceId, 16)).toBe(
			"0123456789abcdef0123456789abcdef",
		)
		expect(normalizeOtlpBinaryId(span?.spanId, 8)).toBe("0123456789abcdef")
		expect(normalizeOtlpBinaryId(span?.parentSpanId, 8)).toBe(
			"fedcba9876543210",
		)
		expect(span?.status).toEqual({ code: 2, message: "boom" })
		expect(span?.events).toEqual([
			{
				timeUnixNano: "1700000000250000000",
				name: "event",
				attributes: [{ key: "e", value: { stringValue: "v" } }],
			},
		])
		expect(attributeMap(span?.attributes)).toEqual({
			"http.method": "GET",
			"http.status_code": "200",
			flag: "true",
			ratio: "0.5",
			blob: "aGk=",
			list: "a 2",
			map: '{"k":"v"}',
		})
	})

	test("decodes logs into the JSON ingest shape", () => {
		const resourceLogs = decodeProtobufLogs(Buffer.from(logsFixture, "base64"))
			.resourceLogs?.[0]
		expect(resourceLogs?.resource?.attributes).toEqual([
			{ key: "service.name", value: { stringValue: "proto-svc" } },
		])

		const scopeLogs = resourceLogs?.scopeLogs?.[0]
		expect(scopeLogs?.scope?.name).toBe("proto-scope")

		const record = scopeLogs?.logRecords?.[0]
		expect(record?.timeUnixNano).toBe("1700000000000000000")
		expect(record?.observedTimeUnixNano).toBe("1700000000100000000")
		expect(record?.severityText).toBe("INFO")
		expect(record?.body?.stringValue).toBe("hello")
		expect(record?.attributes).toEqual([
			{ key: "k", value: { stringValue: "v" } },
		])
		expect(normalizeOtlpBinaryId(record?.traceId, 16)).toBe(
			"0123456789abcdef0123456789abcdef",
		)
		expect(normalizeOtlpBinaryId(record?.spanId, 8)).toBe("0123456789abcdef")
	})

	test("rejects truncated protobuf payloads", () => {
		const truncated = Buffer.from(traceFixture, "base64").subarray(0, 12)
		expect(() => decodeProtobufTraces(truncated)).toThrow()
	})
})
