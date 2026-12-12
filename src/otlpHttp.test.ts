import { describe, expect, it } from "bun:test"
import { Effect } from "effect"
import { isOtlpLogExportPayload, isOtlpTraceExportPayload } from "./otlp.js"
import {
	negotiateOtlpEncoding,
	normalizeMediaType,
	readOtlpPayload,
} from "./otlpHttp.js"

const jsonEncoding = { kind: "json" as const, mediaType: "application/json" }
const protobufEncoding = {
	kind: "protobuf" as const,
	mediaType: "application/x-protobuf",
}

const fakeRequest = (options: {
	readonly text: string
	readonly arrayBuffer?: ArrayBuffer
}) => ({
	text: Effect.succeed(options.text),
	arrayBuffer: options.arrayBuffer
		? Effect.succeed(options.arrayBuffer)
		: Effect.die(new Error("arrayBuffer is not available")),
})

const failDecode = (): never => {
	throw new Error("protobuf decoder must not run for a JSON request")
}

const readJson = (text: string) =>
	Effect.runPromise(
		readOtlpPayload<Record<string, unknown>>(
			fakeRequest({ text }),
			jsonEncoding,
			failDecode,
			"Invalid.",
		),
	)

describe("normalizeMediaType", () => {
	it("normalizes case, parameters and surrounding whitespace", () => {
		expect(normalizeMediaType(undefined)).toBe("")
		expect(normalizeMediaType("")).toBe("")
		expect(normalizeMediaType("Application/JSON; charset=utf-8")).toBe(
			"application/json",
		)
		expect(normalizeMediaType(" application/x-protobuf ")).toBe(
			"application/x-protobuf",
		)
		expect(normalizeMediaType("application/x-protobuf; proto=1")).toBe(
			"application/x-protobuf",
		)
	})
})

describe("negotiateOtlpEncoding", () => {
	it("decodes a missing or empty content type as JSON", () => {
		expect(negotiateOtlpEncoding(undefined)).toEqual(jsonEncoding)
		expect(negotiateOtlpEncoding("")).toEqual(jsonEncoding)
		expect(negotiateOtlpEncoding("   ")).toEqual(jsonEncoding)
	})

	it("accepts JSON in any case with parameters", () => {
		expect(negotiateOtlpEncoding("application/json")).toEqual(jsonEncoding)
		expect(negotiateOtlpEncoding("Application/JSON; charset=utf-8")).toEqual(
			jsonEncoding,
		)
	})

	it("accepts both protobuf media types and echoes them", () => {
		expect(negotiateOtlpEncoding("application/x-protobuf")).toEqual(
			protobufEncoding,
		)
		expect(negotiateOtlpEncoding("application/protobuf")).toEqual({
			kind: "protobuf",
			mediaType: "application/protobuf",
		})
	})

	it("rejects unknown media types", () => {
		expect(negotiateOtlpEncoding("text/plain")).toBeNull()
		expect(
			negotiateOtlpEncoding("application/x-www-form-urlencoded"),
		).toBeNull()
	})
})

describe("readOtlpPayload JSON", () => {
	it("treats an empty body as an empty export request", async () => {
		expect(await readJson("")).toEqual({
			_tag: "payload",
			payload: {},
			bytes: 0,
		})
	})

	it("parses a padded empty object", async () => {
		expect(await readJson(" { } ")).toEqual({
			_tag: "payload",
			payload: {},
			bytes: 5,
		})
	})

	it("rejects malformed JSON", async () => {
		expect(await readJson("{")).toEqual({
			_tag: "invalid",
			message: "Invalid.",
		})
	})

	it("rejects non-object JSON values", async () => {
		for (const text of ["null", "[]", "42"]) {
			expect(await readJson(text)).toEqual({
				_tag: "invalid",
				message: "Invalid.",
			})
		}
	})

	it("parses a JSON object", async () => {
		expect(await readJson('{"resourceSpans":[]}')).toEqual({
			_tag: "payload",
			payload: { resourceSpans: [] },
			bytes: 20,
		})
	})
})

describe("readOtlpPayload protobuf", () => {
	it("decodes the bytes body", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload(
				fakeRequest({
					text: "text must not be read for protobuf",
					arrayBuffer: new Uint8Array([1, 2, 3]).buffer,
				}),
				protobufEncoding,
				(bytes) => bytes.byteLength,
				"Invalid.",
			),
		)
		expect(payload).toEqual({ _tag: "payload", payload: 3, bytes: 3 })
	})

	it("rejects undecodable bytes", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload(
				fakeRequest({
					text: "",
					arrayBuffer: new Uint8Array([1, 2, 3]).buffer,
				}),
				protobufEncoding,
				() => {
					throw new RangeError("index out of range")
				},
				"Invalid.",
			),
		)
		expect(payload).toEqual({ _tag: "invalid", message: "Invalid." })
	})
})

describe("readOtlpPayload shallow guards", () => {
	const readTraces = (text: string) =>
		Effect.runPromise(
			readOtlpPayload(
				fakeRequest({ text }),
				jsonEncoding,
				failDecode,
				"Invalid OTLP trace export payload.",
				isOtlpTraceExportPayload,
			),
		)
	const readLogs = (text: string) =>
		Effect.runPromise(
			readOtlpPayload(
				fakeRequest({ text }),
				jsonEncoding,
				failDecode,
				"Invalid OTLP log export payload.",
				isOtlpLogExportPayload,
			),
		)

	it("rejects array and string bodies for traces", async () => {
		for (const text of ["[]", '"hello"']) {
			expect(await readTraces(text)).toEqual({
				_tag: "invalid",
				message: "Invalid OTLP trace export payload.",
			})
		}
	})

	it("rejects a non-array resourceSpans for traces", async () => {
		expect(await readTraces('{"resourceSpans":{}}')).toEqual({
			_tag: "invalid",
			message: "Invalid OTLP trace export payload.",
		})
	})

	it("rejects non-object resourceSpans entries for traces", async () => {
		expect(await readTraces('{"resourceSpans":[1]}')).toEqual({
			_tag: "invalid",
			message: "Invalid OTLP trace export payload.",
		})
	})

	it("rejects truncated JSON for traces", async () => {
		expect(await readTraces('{"resourceSpans":[')).toEqual({
			_tag: "invalid",
			message: "Invalid OTLP trace export payload.",
		})
	})

	it("accepts empty and well-formed trace bodies", async () => {
		expect(await readTraces("")).toEqual({
			_tag: "payload",
			payload: {},
			bytes: 0,
		})
		expect(await readTraces('{"resourceSpans":[{"scopeSpans":[]}]}')).toEqual({
			_tag: "payload",
			payload: { resourceSpans: [{ scopeSpans: [] }] },
			bytes: 37,
		})
	})

	it("rejects malformed log bodies and accepts empty log bodies", async () => {
		for (const text of [
			"[]",
			'"hello"',
			'{"resourceLogs":{}}',
			'{"resourceLogs":[1]}',
			'{"resourceLogs":[',
		]) {
			expect(await readLogs(text)).toEqual({
				_tag: "invalid",
				message: "Invalid OTLP log export payload.",
			})
		}
		expect(await readLogs("")).toEqual({
			_tag: "payload",
			payload: {},
			bytes: 0,
		})
	})
})
