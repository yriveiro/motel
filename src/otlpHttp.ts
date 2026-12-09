import { gunzipSync } from "node:zlib"
import { Effect } from "effect"
import * as HttpServerResponse from "effect/http/HttpServerResponse"
import { encodeProtobufStatus } from "./otlpProtobuf.js"

export type OtlpEncodingKind = "json" | "protobuf"

export interface OtlpEncoding {
	readonly kind: OtlpEncodingKind
	readonly mediaType: string
}

export interface OtlpHttpRequest {
	readonly text: Effect.Effect<string, unknown>
	readonly arrayBuffer: Effect.Effect<ArrayBuffer, unknown>
	readonly headers: Readonly<Record<string, string | undefined>>
}

export type OtlpPayload<T> =
	| { readonly _tag: "payload"; readonly payload: T }
	| { readonly _tag: "invalid"; readonly message: string }

export interface IngestCount {
	readonly name: string
	readonly value: number
}

// google.rpc.Code values used in Status bodies.
export const INVALID_ARGUMENT = 3
export const INTERNAL = 13

const jsonMediaType = "application/json"
const protobufMediaType = "application/x-protobuf"
const protobufAliasMediaType = "application/protobuf"

const invalid = (message: string): OtlpPayload<never> => ({
	_tag: "invalid",
	message,
})

export const isGzipEncoding = (
	contentEncoding: string | undefined,
): boolean => {
	const tokens = (contentEncoding ?? "")
		.split(",")
		.map((token) => token.trim().toLowerCase())
		.filter((token) => token.length > 0)
	return tokens.length === 1 && (tokens[0] === "gzip" || tokens[0] === "x-gzip")
}

// Bun.gunzipSync accepts no output cap, so a gzip bomb would allocate its full
// expansion on the request thread. zlib's maxOutputLength refuses it.
const MAX_DECOMPRESSED_OTLP_BYTES = 128 * 1024 * 1024

export const decompressOtlpBody = (
	bytes: Uint8Array,
	maxOutputLength = MAX_DECOMPRESSED_OTLP_BYTES,
): Uint8Array => new Uint8Array(gunzipSync(bytes, { maxOutputLength }))

const decodeJsonPayload = <T>(
	text: string,
	invalidMessage: string,
): OtlpPayload<T> => {
	if (text.trim() === "") {
		return { _tag: "payload", payload: {} as T }
	}
	try {
		const parsed: unknown = JSON.parse(text)
		if (
			parsed === null ||
			typeof parsed !== "object" ||
			Array.isArray(parsed)
		) {
			return invalid(invalidMessage)
		}
		return { _tag: "payload", payload: parsed as T }
	} catch {
		return invalid(invalidMessage)
	}
}

export const normalizeMediaType = (value: string | undefined): string => {
	const [mediaType = ""] = (value ?? "").split(";")
	return mediaType.trim().toLowerCase()
}

export const negotiateOtlpEncoding = (
	contentType: string | undefined,
): OtlpEncoding | null => {
	const mediaType = normalizeMediaType(contentType)
	if (mediaType === "" || mediaType === jsonMediaType) {
		return { kind: "json", mediaType: jsonMediaType }
	}
	if (mediaType === protobufMediaType || mediaType === protobufAliasMediaType) {
		return { kind: "protobuf", mediaType }
	}
	return null
}

export const readOtlpPayload = <T>(
	request: OtlpHttpRequest,
	encoding: OtlpEncoding,
	decodeProtobuf: (bytes: Uint8Array) => T,
	invalidMessage: string,
): Effect.Effect<OtlpPayload<T>> => {
	if (isGzipEncoding(request.headers["content-encoding"])) {
		return Effect.match(request.arrayBuffer, {
			onFailure: () => invalid(invalidMessage),
			onSuccess: (buffer) => {
				if (buffer.byteLength === 0) {
					return { _tag: "payload", payload: {} as T }
				}
				try {
					const bytes = decompressOtlpBody(new Uint8Array(buffer))
					return encoding.kind === "protobuf"
						? { _tag: "payload", payload: decodeProtobuf(bytes) }
						: decodeJsonPayload(new TextDecoder().decode(bytes), invalidMessage)
				} catch {
					return invalid(invalidMessage)
				}
			},
		})
	}
	return encoding.kind === "protobuf"
		? Effect.match(request.arrayBuffer, {
				onFailure: () => invalid(invalidMessage),
				onSuccess: (buffer) => {
					try {
						return {
							_tag: "payload",
							payload: decodeProtobuf(new Uint8Array(buffer)),
						}
					} catch {
						return invalid(invalidMessage)
					}
				},
			})
		: Effect.match(request.text, {
				onFailure: () => invalid(invalidMessage),
				onSuccess: (text) => decodeJsonPayload(text, invalidMessage),
			})
}

export const otlpSuccessResponse = (
	encoding: OtlpEncoding,
	count: IngestCount,
	protobufBody: () => Uint8Array,
): HttpServerResponse.HttpServerResponse => {
	const headers = { [count.name]: String(count.value) }
	return encoding.kind === "protobuf"
		? HttpServerResponse.uint8Array(protobufBody(), {
				contentType: encoding.mediaType,
				headers,
			})
		: HttpServerResponse.jsonUnsafe({}, { headers })
}

export const otlpErrorResponse = (
	encoding: OtlpEncoding,
	status: number,
	code: number,
	message: string,
): HttpServerResponse.HttpServerResponse =>
	encoding.kind === "protobuf"
		? HttpServerResponse.uint8Array(encodeProtobufStatus(code, message), {
				status,
				contentType: encoding.mediaType,
			})
		: HttpServerResponse.jsonUnsafe({ code, message }, { status })

// The request encoding is unknown at this point, so no body can be
// encoding-matched; the reference collector answers 415 in text/plain.
export const unsupportedMediaTypeResponse = (
	contentType: string | undefined,
): HttpServerResponse.HttpServerResponse =>
	HttpServerResponse.text(
		`Unsupported Content-Type: ${normalizeMediaType(contentType) || "(missing)"}. Expected application/json, application/x-protobuf, or application/protobuf.`,
		{ status: 415, contentType: "text/plain" },
	)
