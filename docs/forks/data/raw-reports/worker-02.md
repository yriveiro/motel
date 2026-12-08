# DomiR — domir

input-commits: 1
logical-changes: 1
sha-check: 1/1

## 1. Accept OTLP/HTTP protobuf ingest and normalize base64 IDs

diff-id: 3fb7e22a2d
area: ingest
commits:
- `0df85ff68ce56b51b5145b6ea410629a9c1490c2` · 2026-06-20 · feat(ingest): accept OTLP/HTTP protobuf and tolerate base64 binary IDs
implements: Adds `src/otlpProtobuf.ts`, which imports the protobufjs root from `@opentelemetry/otlp-transformer/build/esm/generated/root.js`, grabs `opentelemetry.proto.collector.trace.v1.ExportTraceServiceRequest` and `…logs.v1.ExportLogsServiceRequest`, and returns `Type.toObject(Type.decode(bytes), { bytes: String, longs: String, defaults: false, enums: Number, arrays: true, objects: true })` — i.e. `bytes` IDs as base64 strings and `uint64` times as strings, the same plain shape JSON ingest already produces. `src/localServer.ts` gains `readOtlpBody(request, decodeProtobuf)`, which lowercases `content-type` and routes to `request.arrayBuffer` + the protobuf decoder when it contains `application/x-protobuf` or `application/protobuf`, otherwise falls back to `request.json`, and both `handleRaw("ingestTraces")` / `handleRaw("ingestLogs")` now go through it (the `payload: Schema.Unknown` endpoint definitions in `src/httpApi.ts` are untouched). `src/otlp.ts` adds `normalizeOtlpBinaryId(value, 8 | 16)`: null/empty → `null`, exact-length lowercase hex passes through, exact-length mixed-case hex is lowercased, otherwise it tries `Buffer.from(value, "base64")` and accepts the result only if `bytes.length === expectedBytes` AND `bytes.toString("base64") === value` (canonical round-trip), anything else is stored verbatim. `src/services/TelemetryStore.ts` calls it for `span.traceId`/`span.spanId`/`span.parentSpanId` before `insertSpan`/`deleteSpanAttributes`/`insertSpanAttributesMany`, `continue`s on a span with no usable trace or span ID, and uses it on log trace/span IDs sourced from `attributes.traceId | trace_id | record.traceId`. `src/otlp.test.ts` (new, 87 lines) covers null/empty, hex passthrough, mixed-case lowercasing, base64→hex, the `ai-stream-1` / `ai-stream-2` / `trace-ai` collision case, unknown-shape passthrough, and encode→decode round-trips for traces and logs. `@opentelemetry/otlp-transformer` `^0.214.0` is promoted from transitive to a direct dependency in `package.json`/`bun.lock` so the deep `build/esm/generated/root.js` import is declared rather than relying on hoisting.
solves: Motel's `POST /v1/traces` and `/v1/logs` only spoke OTLP/JSON, so SDKs whose default transport is OTLP/HTTP+protobuf had their bodies fed to `request.json` and failed; and JSON exporters built on `google.protobuf.json_format` emit base64 `bytes` (proto3 JSON default) where the OTLP/JSON spec mandates hex, producing ID-shaped garbage in the store. This accepts both wire formats without changing the downstream pipeline, and converts base64 IDs to hex at insert time so trace/span correlation keeps working across mixed exporter fleets.
overlap-candidates: otlp-protobuf, otlp-content-negotiation, base64-binary-ids, otlp-ingest, binary-id-normalization
port-risk: low — self-contained to `src/otlpProtobuf.ts` + `src/otlp.ts` (+ `src/otlp.test.ts`), with small call-site edits in `src/localServer.ts` (`readOtlpBody` around `handleRaw`) and `src/services/TelemetryStore.ts` (span/log ID resolution in `ingestTraces`/`ingestLogs`); the `bun.lock` hunk means deps must be re-resolved. Note: this exact code already exists in the local `yriveiro/motel` checkout (`src/otlpProtobuf.ts`, `src/otlp.ts` `normalizeOtlpBinaryId`, `src/localServer.ts` content-type branch, and a `daemon.test.ts` x-protobuf case the fork commit does not have), so porting is a verify-and-reconcile rather than a re-apply.

STATUS: DONE
VERIFIED: sha-check 1/1
OUTCOME: 1 logical change cataloged
