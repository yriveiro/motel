# sms-swe/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/sms-swe/motel
- created 2026-04-24 · last push 2026-04-24
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `ingest`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Accept OTLP protobuf bodies on the ingest endpoints

- **diff-id:** `21e783fada` · **area:** `ingest` · **upstream check:** gap (15% of added lines already in upstream tree)
- **commits (1):**
  - `06663d3955adad5e28758a9bd8f37ffdcbc46386` · 2026-04-23 · Add OTLP protobuf ingest support · [diff](https://github.com/sms-swe/motel/commit/06663d3955adad5e28758a9bd8f37ffdcbc46386)
- **implements:** Adds `src/otlpProtobuf.ts` exporting `decodeTraceProtobuf` / `decodeLogProtobuf`, which run the generated `ExportTraceServiceRequest` / `ExportLogsServiceRequest` descriptors from `@opentelemetry/otlp-transformer/build/esm/generated/root.js` through `decode` + `toObject({ bytes: Array, longs: String })`, then pass the result through a recursive `normalizeProtobufJson` that hex-encodes `traceId`/`spanId`/`parentSpanId` byte arrays and base64-encodes `bytesValue` arrays into protobuf-JSON shape. `src/localServer.ts` gains `isProtobufContentType` (matches `application/x-protobuf` and `application/protobuf`, ignoring parameters/case), an `OtlpHttpRequest` type and `otlpRequestBody()`, and the `ingestTraces` / `ingestLogs` `handleRaw` handlers now call `otlpRequestBody(request, decodeTrace|LogProtobuf)` instead of `request.json`. Pins `@opentelemetry/otlp-transformer` at `0.214.0` in `package.json`/`bun.lock`, updates the OpenAPI descriptions in `src/httpApi.ts`, and documents the second content type in `README.md`, `src/instructions.ts` and `skills/motel-debug/SKILL.md`. `src/otlpProtobuf.test.ts` encodes a trace and a log request with the generated encoders and asserts hex ids, string longs and base64 `bytesValue`.
- **solves:** OTLP/HTTP exporters that emit `Content-Type: application/x-protobuf` (the default for several OTel SDK HTTP exporters) were fed through `request.json` and failed to ingest on `/v1/traces` and `/v1/logs`; the endpoint now dispatches on content type and accepts both protobuf-JSON and binary protobuf.
- **candidates:** `otlp-protobuf` `content-type-dispatch` `otlp-json-normalization`
- **labels:** `ingest/protobuf`
- **Overlap:** [`otlp-protobuf`](../overlaps.md#otlp-protobuf) — also implemented in [Actabl](./actabl.md), [DomiR](./domir.md), [phall1](./phall1.md)
- **port-risk:** medium — rewrites the ingest handlers in `src/localServer.ts` and adds a hard-pinned `@opentelemetry/otlp-transformer` dep in `package.json`/`bun.lock`, and upstream `3118621` already ships this capability as `decodeProtobufTraces`/`decodeProtobufLogs` + `readOtlpBody` (landed in `d449ac3`), so a port would replace that implementation rather than add to it.

