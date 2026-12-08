# Actabl/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/Actabl/motel
- created 2026-04-18 · last push 2026-04-18
- unique commits vs upstream `3118621`: **6**
- logical changes: **6**
- areas: `ingest`, `tests`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Keep AsyncIngest worker in a dedicated child scope

- **diff-id:** `a3603c0ed7` · **area:** `ingest` · **upstream check:** gap (24% of added lines already in upstream tree)
- **commits (1):**
  - `ed26859eb55f079dff7f4f267fb871d399c7a33f` · 2026-04-18 · Fix AsyncIngest worker scope lifetime · [diff](https://github.com/Actabl/motel/commit/ed26859eb55f079dff7f4f267fb871d399c7a33f)
- **implements:** Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts`: instead of `Effect.cached(RpcClient.make(IngestRpcs).pipe(Effect.provide(WorkerProtocol)))` plus a per-call `Effect.provideService(Scope.Scope, scope)` wrapper (`withScope`), it caches an `Effect.gen` that creates a dedicated `Scope.make()` child scope, builds `WorkerProtocol` with `Layer.buildWithScope(WorkerProtocol, workerScope)`, hands that same scope to `RpcClient.make` via `Effect.provideService(Scope.Scope, workerScope)`, registers `Scope.addFinalizer(serviceScope, closeWorkerScope)` so the worker lives until AsyncIngest shuts down, and closes the child scope on construction failure via `Effect.catchCause`. `ingestTraces`/`ingestLogs` now call the cached client directly with no scope juggling. Adds `src/services/AsyncIngest.test.ts`, which imports the layer behind a cache-busting query suffix under a fresh `MOTEL_OTEL_DB_PATH` and asserts `ingestTraces` returns `insertedSpans: 1`.
- **solves:** The lazily created RPC client and the worker protocol's background fibers were being attached to the caller's scope, so the worker (and its SQLite connection) died with whichever request happened to create it, breaking subsequent ingests. Gives the worker one lifetime tied to the service instead of to a request.
- **candidates:** `async-ingest-worker-scope` `ingest-worker-lifecycle` `worker-scope`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md), [tim-smart](./tim-smart.md)
- **port-risk:** medium — collides with `src/services/AsyncIngest.ts`, which upstream `main` has already restructured (forked scope + TTL cache + `RpcClient.FromGroup` error types + `ingestRpc.ts`); the test file is the only part with no upstream counterpart.

## 2. Merge PR #1 from Actabl/fix/async-ingest-worker-scope

- **diff-id:** `EMPTY` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `20d38afd89515e2dd15b0d24811de84f74cc235d` · 2026-04-18 · Merge pull request #1 from Actabl/fix/async-ingest-worker-scope · [diff](https://github.com/Actabl/motel/commit/20d38afd89515e2dd15b0d24811de84f74cc235d)
- **implements:** Merge of branch `fix/async-ingest-worker-scope` into the fork's base (`5d50816`, first parent) landing `ed26859` (second parent). Carries no diff of its own: its tree is identical to `ed26859` and `git show` produces an empty patch (hence `EMPTY`).
- **solves:** Nothing on its own; it is the integration point that put entry 1 on the fork's mainline before the protobuf work branched from it.
- **candidates:** `async-ingest-worker-scope` `pr-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; skip it and port entry 1 directly.

## 3. Decode OTLP trace and log exports from protobuf

- **diff-id:** `15cfb2c190` · **area:** `ingest` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `48019f56391941ec8b3722515fd17a037a28eb1e` · 2026-04-18 · Add OTLP protobuf decoder for trace and log payloads · [diff](https://github.com/Actabl/motel/commit/48019f56391941ec8b3722515fd17a037a28eb1e)
- **implements:** Adds `src/otlpProtobuf.ts` with `decodeTraceExportRequestFromProtobuf`/`decodeLogExportRequestFromProtobuf`, which `require` `@opentelemetry/otlp-transformer/build/src/generated/root` (via `import x = require(...)`), call the generated `ExportTraceServiceRequest.decode` / `ExportLogsServiceRequest.decode`, then walk the message in hand-written normalizers (`normalizeResourceSpans`→`normalizeScopeSpans`→`normalizeSpan`→`normalizeSpanEvent`, and the log-side equivalents) that hex-encode `traceId`/`spanId` bytes (`bytesToHex`), stringify long fields (`normalizeLong`), and map `AnyValue` to Motel's `OtlpAnyValue` (base64 `bytesValue`, recursive `arrayValue`/`kvlistValue`). Adds `@opentelemetry/otlp-transformer@0.214.0` to `package.json` dependencies and `bun.lock`, plus `src/otlpProtobuf.test.ts`, which encodes fixtures with the generated types and asserts the normalized output, including `intValue` becoming the string `"42"` and dropped empty fields not appearing.
- **solves:** Motel's `/v1/traces` and `/v1/logs` only understood JSON, so any OTLP exporter configured for `application/x-protobuf` (the default for several SDKs and collectors) could not deliver telemetry at all.
- **candidates:** `otlp-protobuf` `otlp-transformer-dependency` `protobuf-normalization`
- **labels:** `ingest/protobuf`
- **Overlap:** [`otlp-protobuf`](../overlaps.md#otlp-protobuf) — also implemented in [DomiR](./domir.md), [phall1](./phall1.md), [sms-swe](./sms-swe.md)
- **port-risk:** medium — `src/otlpProtobuf.ts` and the `package.json`/`bun.lock` dependency already exist on upstream `main` with a different design (ESM import of `build/esm`, `toObject` with `bytes`/`longs` string options, exported names `decodeProtobufTraces`/`decodeProtobufLogs`, plus a `protobufjs` override); only the `require`-based build path and the explicit normalizer are unique here.

## 4. Negotiate protobuf vs JSON on OTLP HTTP ingest

- **diff-id:** `4e0e4f8c2a` · **area:** `ingest` · **upstream check:** gap (8% of added lines already in upstream tree)
- **commits (1):**
  - `05c61ca1a8b5e95a4265f71ce69af97e192985ce` · 2026-04-18 · Add OTLP HTTP content-type negotiation for traces and logs · [diff](https://github.com/Actabl/motel/commit/05c61ca1a8b5e95a4265f71ce69af97e192985ce)
- **implements:** In `src/localServer.ts` adds `parseMediaType`/`detectOtlpEncoding` (empty or `application/json` → json, `application/x-protobuf`/`application/protobuf` → protobuf, anything else → unsupported), `decodeTraceRequest`/`decodeLogRequest` dispatching to `request.json` or `request.arrayBuffer` + the new decoders, `protobufResponse` helper (`HttpServerResponse.uint8Array` with `content-type: application/x-protobuf`), and rewrites the `ingestTraces`/`ingestLogs` `handleRaw` handlers to answer 415 for unknown media types, 400 for malformed payloads (protobuf-encoded error when the request was protobuf), and an encoding-matched success body. Extends `src/otlpProtobuf.ts` with `encodeTraceExportSuccessResponseToProtobuf`/`encodeLogExportSuccessResponseToProtobuf` and a hand-rolled `encodeRpcStatusToProtobuf` (varint + length-delimited `message` field 2) for error bodies, and adds `src/otlpHttpIngest.test.ts`, which spawns `src/server.ts` on port 27697 against a temp DB and covers missing Content-Type, protobuf traces + protobuf success body, 415 on `text/plain`, 400 on junk bytes, and protobuf logs.
- **solves:** Makes the decoder from entry 3 reachable over HTTP and keeps the response body in the caller's wire format, so a protobuf-only OTLP exporter gets a valid `ExportTraceServiceResponse` instead of a JSON body it cannot parse; also replaces the catch-all 500 on a bad payload with OTLP-shaped 400/415 answers.
- **candidates:** `otlp-protobuf` `otlp-content-negotiation` `otlp-http-ingest`
- **labels:** `ingest/protobuf`
- **Overlap:** [`ingest-http-body`](../overlaps.md#ingest-http-body) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [femitubosun](./femitubosun.md), [phall1](./phall1.md)
- **port-risk:** medium — rewrites the `ingestTraces`/`ingestLogs` `handleRaw` handlers and `respondRaw`-adjacent helpers in `src/localServer.ts`, which upstream `main` has since refactored around `readOtlpBody(..., decodeProtobuf)`; the 415/400 status mapping and protobuf error bodies have no upstream equivalent.

## 5. Test protobuf and JSON ingest equivalence end to end

- **diff-id:** `7dc07d33a4` · **area:** `tests` · **upstream check:** gap (22% of added lines already in upstream tree)
- **commits (1):**
  - `f5b856eec6db396e9d635a3fecf9577563cfb554` · 2026-04-18 · Add protobuf ingest equivalence tests for storage and worker paths · [diff](https://github.com/Actabl/motel/commit/f5b856eec6db396e9d635a3fecf9577563cfb554)
- **implements:** Extends `src/services/AsyncIngest.test.ts` with a case that protobuf-decodes a trace and a log fixture and pushes both through the worker client in one run, asserting `insertedLogs: 1`. Extends `src/telemetry.test.ts` with a case that ingests a JSON trace/log pair and a protobuf trace/log pair into one store, then compares `listTraceSummaries`, `getTrace` (span id, `tags["equivalence.kind"]`) and `searchLogs` (trace id, span id, attributes) across both, proving the protobuf path reaches the same SQLite rows and tag/attribute tables as JSON.
- **solves:** Nothing verified that the new protobuf path produced identical stored, queryable telemetry rather than merely decoding without throwing — this pins equivalence at both the store and the worker boundaries.
- **candidates:** `protobuf-equivalence-tests` `otlp-protobuf` `ingest-test-coverage`
- **labels:** `ingest/protobuf` `test/coverage`
- **Overlap:** [`otlp-protobuf`](../overlaps.md#otlp-protobuf) — also implemented in [DomiR](./domir.md), [phall1](./phall1.md), [sms-swe](./sms-swe.md)
- **port-risk:** low — test-only edits to `src/telemetry.test.ts` and `src/services/AsyncIngest.test.ts`; the latter does not exist on upstream `main`, and the assertions depend on the decoder API from entry 3.

## 6. Merge PR #2 from Actabl/feature/http-protobuf-ingest

- **diff-id:** `EMPTY` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6ab03c85aabaa69a3f30c09e22fe22a4d1a27981` · 2026-04-18 · Merge pull request #2 from Actabl/feature/http-protobuf-ingest · [diff](https://github.com/Actabl/motel/commit/6ab03c85aabaa69a3f30c09e22fe22a4d1a27981)
- **implements:** Merge of branch `feature/http-protobuf-ingest` into `20d38af` (first parent) landing `48019f`, `05c61ca`, `f5b856e` (second parent, unchanged). Carries no diff of its own — the combined diff is empty and the patch-id is blank, so `EMPTY`.
- **solves:** Nothing on its own; it is where the fork's protobuf ingest line (entries 3-5) became `Actabl/main`, which is the fork's current head.
- **candidates:** `otlp-protobuf` `otlp-content-negotiation` `pr-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; the three landed commits are entries 3-5.

