import { describe, expect, it } from "bun:test"
import { Effect } from "effect"
import {
	decompressOtlpBody,
	isGzipEncoding,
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
	readonly headers?: Readonly<Record<string, string | undefined>>
}) => ({
	text: Effect.succeed(options.text),
	arrayBuffer: options.arrayBuffer
		? Effect.succeed(options.arrayBuffer)
		: Effect.die(new Error("arrayBuffer is not available")),
	headers: options.headers ?? {},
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
		expect(await readJson("")).toEqual({ _tag: "payload", payload: {} })
	})

	it("parses a padded empty object", async () => {
		expect(await readJson(" { } ")).toEqual({ _tag: "payload", payload: {} })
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
		expect(payload).toEqual({ _tag: "payload", payload: 3 })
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

describe("isGzipEncoding", () => {
	it("accepts gzip and its legacy alias", () => {
		expect(isGzipEncoding("gzip")).toBe(true)
		expect(isGzipEncoding("GZip")).toBe(true)
		expect(isGzipEncoding("x-gzip")).toBe(true)
	})

	it("rejects other encodings and look-alikes", () => {
		expect(isGzipEncoding(undefined)).toBe(false)
		expect(isGzipEncoding("")).toBe(false)
		expect(isGzipEncoding("br")).toBe(false)
		expect(isGzipEncoding("notgzip")).toBe(false)
		expect(isGzipEncoding("gzipx")).toBe(false)
		expect(isGzipEncoding("gzip, br")).toBe(false)
	})
})

describe("readOtlpPayload gzip", () => {
	it("gunzips a JSON body before parsing", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload<Record<string, unknown>>(
				fakeRequest({
					text: "gzip text must not be read",
					arrayBuffer: Bun.gzipSync('{"resourceSpans":[]}').buffer,
					headers: { "content-encoding": "gzip" },
				}),
				jsonEncoding,
				failDecode,
				"Invalid.",
			),
		)

		expect(payload).toEqual({
			_tag: "payload",
			payload: { resourceSpans: [] },
		})
	})

	it("treats a gzip-compressed empty JSON body as an empty export request", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload<Record<string, unknown>>(
				fakeRequest({
					text: "",
					arrayBuffer: Bun.gzipSync("").buffer,
					headers: { "content-encoding": "gzip" },
				}),
				jsonEncoding,
				failDecode,
				"Invalid.",
			),
		)

		expect(payload).toEqual({ _tag: "payload", payload: {} })
	})

	it("gunzips a protobuf body before decoding", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload(
				fakeRequest({
					text: "gzip text must not be read",
					arrayBuffer: Bun.gzipSync(new Uint8Array([1, 2, 3])).buffer,
					headers: { "content-encoding": "gzip" },
				}),
				protobufEncoding,
				(bytes) => bytes.byteLength,
				"Invalid.",
			),
		)

		expect(payload).toEqual({ _tag: "payload", payload: 3 })
	})

	it("accepts a case-insensitive gzip content encoding", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload<Record<string, unknown>>(
				fakeRequest({
					text: "",
					arrayBuffer: Bun.gzipSync('{"resourceSpans":[]}').buffer,
					headers: { "content-encoding": "GZip" },
				}),
				jsonEncoding,
				failDecode,
				"Invalid.",
			),
		)

		expect(payload).toEqual({
			_tag: "payload",
			payload: { resourceSpans: [] },
		})
	})

	it("treats a zero-byte gzip body as an empty export request", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload<Record<string, unknown>>(
				fakeRequest({
					text: "",
					arrayBuffer: new ArrayBuffer(0),
					headers: { "content-encoding": "gzip" },
				}),
				jsonEncoding,
				failDecode,
				"Invalid.",
			),
		)

		expect(payload).toEqual({ _tag: "payload", payload: {} })
	})

	it("rejects a body that expands past the decompression bound", () => {
		const compressed = Bun.gzipSync(new Uint8Array(1_024))

		expect(() => decompressOtlpBody(compressed, 100)).toThrow()
	})

	it("rejects undecodable gzip bytes", async () => {
		const payload = await Effect.runPromise(
			readOtlpPayload<Record<string, unknown>>(
				fakeRequest({
					text: "",
					arrayBuffer: new Uint8Array([1, 2, 3]).buffer,
					headers: { "content-encoding": "gzip" },
				}),
				jsonEncoding,
				failDecode,
				"Invalid.",
			),
		)

		expect(payload).toEqual({ _tag: "invalid", message: "Invalid." })
	})
})
