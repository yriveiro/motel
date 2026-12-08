# UsefulSoftwareCo/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/UsefulSoftwareCo/motel
- created 2026-06-12 · last push 2026-11-12
- unique commits vs upstream `3118621`: **35**
- logical changes: **26**
- areas: `ingest`, `platform`, `query`, `release`, `store`, `tests`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Deep-copy query worker results; republish as @executor-js/motel

- **diff-id:** `ecc8fa05bf` · **area:** `query` · **upstream check:** likely-present (58% of added lines already in upstream tree)
- **commits (1):**
  - `5ae4219af4aa34e91e274f9e4be99a6b20bda3ce` · 2026-06-11 · Fix trace/span detail endpoints 500ing; republish as @executor-js/motel · [diff](https://github.com/UsefulSoftwareCo/motel/commit/5ae4219af4aa34e91e274f9e4be99a6b20bda3ce)
- **implements:** Adds `unshare`, a recursive deep-copy that rebuilds objects and `Date` instances, in `src/services/telemetryQueryWorker.ts` and wires it as `Effect.map(unshare)` before every RPC result leaves the query worker. `package.json` is renamed to `@executor-js/motel` 0.2.5-executor.1 with the fork's repository, homepage and bugs URLs.
- **solves:** `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` page answered 500 "Expected JSON value" because the RPC success channel is `Schema.Unknown` and its wire guard rejects object graphs that visit the same span/event object twice.
- **candidates:** `query-worker-rpc` `shared-object-wire-guard` `fork-package-rename`
- **labels:** `query/shared-objects` `release/identity`
- **Overlap:** [`worker-rpc-codec`](../overlaps.md#worker-rpc-codec) — also implemented in [aryasaatvik](./aryasaatvik.md)
- **port-risk:** low — touches only `src/services/telemetryQueryWorker.ts` plus the `package.json` name/version block.

## 2. Fix detail endpoints failing on shared span objects

- **diff-id:** `b6db86f3f8` · **area:** `query` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `f9ffa66f1af72e4f90e8756999f1663363d7827f` · 2026-06-11 · Fix trace/span detail endpoints failing on shared span objects · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f9ffa66f1af72e4f90e8756999f1663363d7827f)
- **implements:** Adds a recursive `unshare` copier in `src/services/telemetryQueryWorker.ts` and pipes every `QueryRpcs` success value through `Effect.map(unshare)`; it rebuilds arrays, plain objects and `Date` instances (`new Date(getTime())`) so no object is referenced twice in the result graph.
- **solves:** The RPC success channel is `Schema.Unknown`, whose wire guard (`SchemaAST isJson`) rejects graphs that visit the same object twice; `getTrace`/`getSpan` share span and event objects across the tree, so `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` web page returned 500 "Expected JSON value".
- **candidates:** `query-worker` `shared-object-serialization` `span-detail-endpoints`
- **labels:** `query/shared-objects`
- **port-risk:** low — self-contained to `src/services/telemetryQueryWorker.ts`; a plain `JSON.stringify` round-trip would break `httpListPolicy` pagination, which calls `getTime()` on summaries' `startedAt`.

## 3. Merge upstream Motel 0.2.8 into the fork

- **diff-id:** `4616222642` · **area:** `release` · **upstream check:** likely-present (94% of added lines already in upstream tree)
- **commits (1):**
  - `f1789ad24b16604d8556f71c85bac34617db4951` · 2026-09-23 · Update the fork to Motel 0.2.8 · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f1789ad24b16604d8556f71c85bac34617db4951)
- **implements:** Merge of upstream `3118621` (v0.2.8) whose combined diff carries the upstream delta into the fork: new `src/otlpProtobuf.ts` and `readOtlpBody` in `src/localServer.ts` for `application/x-protobuf` exports, `normalizeOtlpBinaryId` in `src/otlp.ts` applied on ingest in `src/services/TelemetryStore.ts`, a `COLLATE NOCASE` severity index, `config.explicitServiceName`, `MOTEL_VERSION` read from `package.json`, `.github/workflows/ci.yml`, `scripts/validate-release.ts`, and the `TelemetryStoreReadonly` service tag replacing `.asEffect()` in `src/ui/loaders.ts` and `src/localServer.ts`. Version becomes `0.2.8-executor.1`.
- **solves:** The fork was pinned to 0.2.5 and could not ingest protobuf OTLP or run the 0.2.6–0.2.8 test/CI/Effect-service API changes; this brings the fork level with the last upstream release before the workerd work starts.
- **candidates:** `upstream-sync` `otlp-protobuf` `effect-service-reference` `release-validation` `binary-id-normalization`
- **labels:** `merge/upstream-sync`
- **port-risk:** high — rewrites `package.json`, `bun.lock`, `src/services/TelemetryStore.ts`, `src/localServer.ts` and `src/otlp.ts`; anything already ported from upstream collides.

## 4. Run the collector on workerd behind a Durable Object

- **diff-id:** `ba52e3bad1` · **area:** `platform` · **upstream check:** check (45% of added lines already in upstream tree)
- **commits (2):**
  - `173a24d1029e5a36c3698d654b2b20ab0e7e5a84` · 2026-09-23 · Run the Motel collector on workerd · [diff](https://github.com/UsefulSoftwareCo/motel/commit/173a24d1029e5a36c3698d654b2b20ab0e7e5a84)
  - `1023fa0334596582aed7f8671f506b6cdce2b8bc` · 2026-09-23 · Merge pull request #1 from UsefulSoftwareCo/workerd-runtime · [diff](https://github.com/UsefulSoftwareCo/motel/commit/1023fa0334596582aed7f8671f506b6cdce2b8bc)
- **implements:** Moves the typed HTTP API out of `src/localServer.ts` into a runtime-neutral `src/httpServer.ts` (`motelApi({ health, docs })`), introduces the `TelemetryDatabase` interface with `src/services/TelemetryStoreBun.ts` and `src/services/TelemetryStoreWorkerd.ts` adapters, and adds `src/workerd.ts` with a `MotelCollector` Durable Object that serves the same routes over workerd SQLite with a durable alarm for retention. Ships `workerd/motel.capnp`, `scripts/build-workerd.ts` (esbuild bundle of `motel:documents`), `src/otlpSchema.ts` ingest schemas, `src/statePaths.ts`, `src/workerd.integration.test.ts`, and raises the HTTP list lookback ceiling to 7 days in `src/httpListPolicy.ts`. The merge `1023fa0` is PR #1 `workerd-runtime`, which additionally carries entries 2 and 4.
- **solves:** Motel could only run as a Bun process with a native SQLite handle; this makes the collector deployable on workerd/Cloudflare with one Durable Object as the single writer.
- **candidates:** `workerd-runtime` `durable-object-sqlite` `http-api-extraction` `sqlite-adapter` `workerd-build`
- **labels:** `platform/workerd`
- **port-risk:** high — splits `src/localServer.ts` and `src/services/TelemetryStore.ts` across new adapter files and rewrites `package.json` scripts plus `bun.lock`.

## 5. Build web and workerd assets before running tests

- **diff-id:** `a5f4bc7bbe` · **area:** `tests` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `03276c40113d0fdec7fe9933d5bc601eabc1a17d` · 2026-09-23 · Build collector assets before running tests · [diff](https://github.com/UsefulSoftwareCo/motel/commit/03276c40113d0fdec7fe9933d5bc601eabc1a17d)
- **implements:** Changes `package.json` `test` to `bun run web:build && bun run workerd:build && bun test` and `workerd:test` to build both assets first, and removes the separate "Build web" step from `.github/workflows/ci.yml`. `src/httpListPolicy.test.ts` is updated to the 7-day lookback with a new `lookback=6d` case.
- **solves:** The workerd integration and bounds tests read `dist/workerd/motel.mjs` and `web/dist`, so a plain `bun test` failed on a clean checkout.
- **candidates:** `test-build-pipeline` `workerd-build` `ci-workflow`
- **labels:** `platform/workerd` `test/coverage`
- **port-risk:** low — self-contained in `package.json` scripts, `ci.yml` and one test file.

## 6. Keep collector workers alive after request cancellation

- **diff-id:** `39f38aa17b` · **area:** `ingest` · **upstream check:** gap (29% of added lines already in upstream tree)
- **commits (2):**
  - `edca7f8dd4af18e70d95b81d0e0f4e9c1d208eab` · 2026-09-24 · Keep collector workers alive after request cancellation · [diff](https://github.com/UsefulSoftwareCo/motel/commit/edca7f8dd4af18e70d95b81d0e0f4e9c1d208eab)
  - `d100750a6b14661875886e9723c04ae0c49fe8bb` · 2026-09-28 · Merge pull request #2 from UsefulSoftwareCo/fix/ingest-cancellation · [diff](https://github.com/UsefulSoftwareCo/motel/commit/d100750a6b14661875886e9723c04ae0c49fe8bb)
- **implements:** Replaces `Effect.onError` with `Effect.tapError` in `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`, closing the client scope and invalidating the cached client only when the error is an `RpcClientError` or `WorkerError`; request cancellation and payload errors no longer tear down the shared worker. Merge `d100750` is PR #2 `fix/ingest-cancellation`.
- **solves:** A cancelled or invalid ingest request (client disconnect, malformed export) killed the ingest/query worker for every later request, so one bad caller could stall the collector until it respawned.
- **candidates:** `ingest-cancellation` `worker-rpc-client` `scope-invalidation`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md), [tim-smart](./tim-smart.md)
- **port-risk:** medium — `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`; both were introduced by the workerd refactor, so it lands on top of entry 3.

## 7. Verify cancelled ingestion preserves concurrent writes

- **diff-id:** `39fef0a8fb` · **area:** `tests` · **upstream check:** gap (11% of added lines already in upstream tree)
- **commits (1):**
  - `6e30aee60a9407b7b4ad016eba4cac7142bcc34b` · 2026-09-24 · Verify cancelled ingestion preserves concurrent writes · [diff](https://github.com/UsefulSoftwareCo/motel/commit/6e30aee60a9407b7b4ad016eba4cac7142bcc34b)
- **implements:** Adds `src/fixtures/collector.ts`, a `BunRuntime.runMain` process that mounts `ServerLive`, prints `{"port":…}` from the `TcpAddress` and then never exits, plus `src/ingest-cancellation.integration.test.ts`, which spawns it, takes `BEGIN IMMEDIATE` on the SQLite file from the test process, aborts one `/v1/traces` POST with an `AbortController`, releases the lock and asserts two concurrent and one later POST each store their span.
- **solves:** Pins that a cancelled request does not kill the shared ingest worker or block other callers' writes, and leaves a reusable real-collector fixture for transport integration tests.
- **candidates:** `ingest-cancellation` `collector-fixtures` `concurrent-writes`
- **labels:** `test/coverage` `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md), [tim-smart](./tim-smart.md)
- **port-risk:** low — two new files; needs `ServerLive`/`localServer.ts` as it exists in the fork.

## 8. Bound collector memory, ingest queue and stored spans

- **diff-id:** `c0f8eae19a` · **area:** `ingest` · **upstream check:** gap (13% of added lines already in upstream tree)
- **commits (2):**
  - `89fbfd3e2d6f4fcee1df040cad036eca2ec42782` · 2026-09-27 · Bound the workerd collector's memory, ingest queue and stored spans · [diff](https://github.com/UsefulSoftwareCo/motel/commit/89fbfd3e2d6f4fcee1df040cad036eca2ec42782)
  - `e59404f080bcfdeef80cdf5ec2f10f106af85b25` · 2026-09-28 · Merge pull request #5 from UsefulSoftwareCo/fix/bounded-collector-memory · [diff](https://github.com/UsefulSoftwareCo/motel/commit/e59404f080bcfdeef80cdf5ec2f10f106af85b25)
- **implements:** Adds `MOTEL_OTEL_MAX_SPANS`, `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS`, `MOTEL_OTEL_MAX_PENDING_INGEST` and `MOTEL_OTEL_MAX_INGEST_BYTES` to `src/config.ts`; rewrites the retention pass (`cleanupExpired`) in `src/services/TelemetryStore.ts` to loop bounded delete batches inside a time budget until the age, span-count and size targets all hold; and in `src/workerd.ts` builds the router once per actor, tracks `pending`, reads undeclared bodies through `boundedText`, answers 429 with `Retry-After` / 413, and exposes `GET /api/ingest`. Merge `e59404f` is PR #5 `fix/bounded-collector-memory`, which also carries entry 7.
- **solves:** The workerd collector buffered unlimited exports and stored unlimited spans, so a burst or a large bound could exhaust the worker's memory and the store's disk without any bound holding.
- **candidates:** `ingest-queue-bounding` `size-eviction` `span-count-bound` `retention-pass-budget` `ingest-status-endpoint`
- **labels:** `ingest/queue-bound`
- **port-risk:** medium — `src/services/TelemetryStore.ts` retention block and `src/workerd.ts`; the store hunk overlaps entries 9, 11, 12 and 15.

## 9. Count every unstored export and hold the size bound per export

- **diff-id:** `7326fc04fc` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c9422c309fbef813450d58b7d94bbd1a7bf85aa2` · 2026-09-27 · Count every export the collector does not store and hold its size bound per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c9422c309fbef813450d58b7d94bbd1a7bf85aa2)
- **implements:** Replaces the two-counter `refused` field in `src/workerd.ts` with `LossCounts` (`queueFull`, `tooLarge`, `invalid`, `storeFailed`, plus `refusedBytes` and `lastRefusedAt`) persisted in Durable Object storage under `motel:ingest-losses`, splits malformed payloads (400) from store failures (500/503 with `Retry-After`), and adds `holdSizeBound` to `src/services/TelemetryStore.ts`, run after every stored export.
- **solves:** Refusals and store failures were invisible after a restart and a failed store was reported as a 400, so exporters dropped data instead of retrying.
- **candidates:** `ingest-loss-counters` `ingest-status-endpoint` `size-bound-per-export` `export-retry-semantics`
- **labels:** `ingest/queue-bound`
- **Overlap:** [`ingest-http-body`](../overlaps.md#ingest-http-body) — also implemented in [Actabl](./actabl.md), [femitubosun](./femitubosun.md), [phall1](./phall1.md)
- **port-risk:** medium — depends on the `pending`/`refuse`/`ingestStatus` shape added by entry 6 in `src/workerd.ts`, plus one service member in `src/services/TelemetryStore.ts`.

## 10. Test workerd memory, queue and retention bounds

- **diff-id:** `571a36d974` · **area:** `tests` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (3):**
  - `04c1d7156df4fd8f38fca8b3b163e5615f6ad6c8` · 2026-09-27 · Test the workerd collector's memory, queue and retention bounds · [diff](https://github.com/UsefulSoftwareCo/motel/commit/04c1d7156df4fd8f38fca8b3b163e5615f6ad6c8)
  - `25cabff78c518abd2d787e1722619c73cb3aad4a` · 2026-09-27 · Test the collector's heap before collection, its file size and its loss counts · [diff](https://github.com/UsefulSoftwareCo/motel/commit/25cabff78c518abd2d787e1722619c73cb3aad4a)
  - `9eeda59ba3810ce84ae393d202bff629c4d29232` · 2026-09-28 · Merge pull request #6 from UsefulSoftwareCo/test/bounded-collector-memory · [diff](https://github.com/UsefulSoftwareCo/motel/commit/9eeda59ba3810ce84ae393d202bff629c4d29232)
- **implements:** Adds `src/workerd.bounds.test.ts`, which starts a real workerd process over a temp data directory and asserts sustained ingest holds the memory and retention bounds, queue/size refusals are counted, the database file stays within the size bound between retention passes, and malformed exports are counted as final refusals whose counts survive a restart. Merge `9eeda59` is PR #6 `test/bounded-collector-memory` (commits `04c1d71` and `25cabff`).
- **solves:** Entries 6 and 7 shipped bounds with no test proving them, so a later change could silently return to unbounded buffering or per-pass over-eviction.
- **candidates:** `workerd-bounds-tests` `retention-tests` `loss-counter-tests`
- **labels:** `platform/workerd` `test/coverage`
- **port-risk:** low — a single new test file, though it needs the `workerd:build`-before-test wiring from entry 4.

## 11. Bind SQL lists as one JSON parameter

- **diff-id:** `901c0cee29` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `ce0c446fd7bbb2bacf319d158ff3d6d1bbfa6fdd` · 2026-09-29 · Bind SQL lists as one JSON parameter · [diff](https://github.com/UsefulSoftwareCo/motel/commit/ce0c446fd7bbb2bacf319d158ff3d6d1bbfa6fdd)
  - `b94957cbfa2282a617b7fcabddda62cc7cc705c2` · 2026-09-30 · Merge pull request #7 from UsefulSoftwareCo/fix/workerd-sql-param-limit · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b94957cbfa2282a617b7fcabddda62cc7cc705c2)
- **implements:** Adds the `jsonValues` / `jsonPairs` fragments (`SELECT value FROM json_each(?)`) in `src/services/TelemetryStore.ts` and rewrites every list-valued statement to bind one JSON string: span/log attribute bulk inserts, `span_operation_fts` and `log_body_fts` writes, trace-id deletes in the retention pass, `loadTracesByIds`, span search, stats attribute lookup and `loadSpanAttrValues`, deleting the per-length placeholder query caches. Merge `b94957c` is PR #7 `fix/workerd-sql-param-limit`.
- **solves:** workerd binds at most 100 parameters per statement, so exports and result sets beyond that limit failed to store or to load on the workerd collector.
- **candidates:** `workerd-sql-param-limit` `json-parameter-binding` `bulk-insert`
- **labels:** `store/sql-param-limit`
- **port-risk:** medium — most of `src/services/TelemetryStore.ts` query construction; conflicts textually with entries 11 and 15 in the same region.

## 12. Test exports larger than one statement's parameters

- **diff-id:** `0c6335734f` · **area:** `tests` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (2):**
  - `15bcdea051ac7b1d9722aa68db5dd0f7ad3951d4` · 2026-09-29 · Test workerd exports larger than one statement's parameters · [diff](https://github.com/UsefulSoftwareCo/motel/commit/15bcdea051ac7b1d9722aa68db5dd0f7ad3951d4)
  - `7cbec5a9244858114b4b7f7825ad768ddb61738b` · 2026-09-30 · Merge pull request #8 from UsefulSoftwareCo/test/workerd-sql-param-limit · [diff](https://github.com/UsefulSoftwareCo/motel/commit/7cbec5a9244858114b4b7f7825ad768ddb61738b)
- **implements:** Extracts `prepareCollector` in `src/workerd.integration.test.ts` and adds a second test that posts 60 spans (one with 41 attributes) and 120 fan-out traces against a real workerd process, then asserts the spans and their attributes are inserted and searchable past the 100-parameter limit. Merge `7cbec5a` is PR #8 `test/workerd-sql-param-limit`.
- **solves:** Nothing proved entry 9's JSON binding works at the export and result sizes that used to exceed the workerd parameter limit.
- **candidates:** `workerd-sql-param-limit` `integration-tests` `bulk-insert`
- **labels:** `store/sql-param-limit` `test/coverage`
- **port-risk:** low — one test file, but shares `prepareCollector` with the original workerd integration test.

## 13. Evict down to a low-water mark instead of once per export

- **diff-id:** `2e8c933ba3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `e65842b8776e9de34040f11dcae1078f85fcb224` · 2026-10-07 · Evict down to a low-water mark instead of once per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/e65842b8776e9de34040f11dcae1078f85fcb224)
  - `c1902da5f1f876b0f6fafec5ae9042201da98f1d` · 2026-11-02 · Merge pull request #15 from UsefulSoftwareCo/test/cap-churn · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c1902da5f1f876b0f6fafec5ae9042201da98f1d)
- **implements:** Adds `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT` (default 90) to `src/config.ts`; `src/services/TelemetryStore.ts` gains a `draining` flag with `lowWaterBytes` / `lowWaterSpans` targets that `cleanupExpired` evicts toward, an `evictions()` counter on the service, and `holdSizeBound` keeps running while draining; `src/workerd.ts` `GET /api/ingest` reports `evictions` and `README.md` documents the setting. Merge `c1902da` is PR #15 `test/cap-churn`, which also carries entries 13 and 14.
- **solves:** A pass evicted only back to the bound, leaving the store full so the next export crossed it again and every single export paid for another eviction pass.
- **candidates:** `size-eviction` `low-water-mark` `eviction-metrics`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — `src/services/TelemetryStore.ts` retention pass and a `src/workerd.ts` status route; entry 13 edits the same `draining` variable.

## 14. Rewrite a span's attribute rows only on re-export

- **diff-id:** `d32bd8d653` · **area:** `store` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (1):**
  - `11225cd49af635c76c1ef0e815351336f0e3df3e` · 2026-10-07 · Replace a span's attribute rows and search entry only when an export repeats it · [diff](https://github.com/UsefulSoftwareCo/motel/commit/11225cd49af635c76c1ef0e815351336f0e3df3e)
- **implements:** In `ingestTraces` (`src/services/TelemetryStore.ts`) probes `spans` by primary key (`spanExists`); only a pre-existing span gets `DELETE FROM span_attributes` and a `span_operation_fts` delete. Attribute rows are collected as `[traceId, spanId, key, value]` tuples and written by `insertSpanAttributeRows` through `json_each` in 2000-row chunks, and a span listed twice in one export keeps only its last listing (earlier attribute/operation rows are filtered out).
- **solves:** Every export deleted and re-inserted attribute rows and the search entry for spans it had never stored, so ingest cost and index churn grew with store size; now only an exporter resend pays for replacement.
- **candidates:** `indexed-span-replacement` `attribute-row-batching` `span-upsert`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [msutkowski](./msutkowski.md), [notkadez](./notkadez.md)
- **port-risk:** medium — restructures the `ingestTraces` transaction in `src/services/TelemetryStore.ts` and is an unmerged alternative to the narrower `988e2d6` variant whose patch is already on UsefulSoftwareCo main.

## 15. Test spans an export sends again

- **diff-id:** `588c16fe56` · **area:** `tests` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (1):**
  - `57427ceb62eb098e9e8432f18bdc57655f4a5688` · 2026-10-07 · Test spans an export sends again · [diff](https://github.com/UsefulSoftwareCo/motel/commit/57427ceb62eb098e9e8432f18bdc57655f4a5688)
- **implements:** Appends a case to `src/workerd.integration.test.ts` that POSTs the same trace/span id twice with different name and `stage` attribute, and one export listing a span twice, then asserts `/api/spans/search?operation=` and `?attr.stage=` return only the last listing.
- **solves:** Covers the re-export replacement semantics of `11225cd` end-to-end through the workerd collector and the span search API.
- **candidates:** `indexed-span-replacement` `span-replay-tests` `workerd-integration-tests`
- **labels:** `store/index-churn` `test/coverage`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [msutkowski](./msutkowski.md), [notkadez](./notkadez.md)
- **port-risk:** low — one appended test in `src/workerd.integration.test.ts`; needs the workerd collector (absent from upstream v0.2.8).

## 16. Test that eviction stops at the low-water mark

- **diff-id:** `b69891b4e8` · **area:** `tests` · **upstream check:** gap (5% of added lines already in upstream tree)
- **commits (1):**
  - `92c9ee42dcd3041bd53cb14fb3928922914e1719` · 2026-10-07 · Test that eviction stops at the low-water mark · [diff](https://github.com/UsefulSoftwareCo/motel/commit/92c9ee42dcd3041bd53cb14fb3928922914e1719)
- **implements:** Adds a case to `src/workerd.bounds.test.ts` that starts the collector with `MOTEL_OTEL_MAX_DB_SIZE_MB=4` and `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT=50`, posts 120 100-span exports, and asserts `/api/ingest.evictions.passes` is above 0 and at most exports/4 while the file stays within 4 MiB; extends `startCollector`'s settings type with the new env var.
- **solves:** Proves a pass drains below the bound, so later exports do not each re-cross it and pay for another pass.
- **candidates:** `size-bound-hysteresis` `eviction-low-water` `retention-tests`
- **labels:** `store/size-eviction` `test/coverage`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** low — test-only edit to `src/workerd.bounds.test.ts`; depends on `373a47e` and the fork-only workerd collector.

## 17. Evict down to a low-water mark instead of once per export

- **diff-id:** `2e8c933ba3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `373a47e2520117ac6ed04b089d5b62272cc71bd8` · 2026-10-07 · Evict down to a low-water mark instead of once per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/373a47e2520117ac6ed04b089d5b62272cc71bd8)
- **implements:** Adds `evictionLowWaterPercent` (default 90) to `src/config.ts`; `makeTelemetryStoreEffect` derives `lowWaterBytes`/`lowWaterSpans`, latches a `draining` flag when `maxSpans` or `maxDbSizeBytes` is exceeded, uses the low-water targets in `cleanupExpired`'s excess calculation and loop breaks, clears the flag at the mark, counts passes/evicted traces in an `evictions` accessor, exposes that on `TelemetryStore` and `/api/ingest`, and makes `holdSizeBound` run while draining; README documents the new env var.
- **solves:** Evicting only back to the bound left the store full, so the next export crossed it again and every export paid for another eviction pass.
- **candidates:** `size-bound-hysteresis` `eviction-low-water` `eviction-metrics`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — edits the `cleanupExpired` loop in `src/services/TelemetryStore.ts`, `src/config.ts` and `src/workerd.ts`; the exact patch is already on UsefulSoftwareCo main as `e65842b8776e9de34040f11dcae1078f85fcb224`, which is the commit to port.

## 18. Delete operation index rows only for re-exported spans

- **diff-id:** `9643c0b975` · **area:** `store` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` · 2026-10-10 · Delete operation index rows only for re-exported spans (#13) · [diff](https://github.com/UsefulSoftwareCo/motel/commit/45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26)
- **implements:** Splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany` in `src/services/TelemetryStore.ts` and only queues a delete when a `spanExists` probe finds the span already stored; new spans are inserted into `span_operation_fts` without a delete. Adds a re-export test in `src/telemetry.test.ts`.
- **solves:** `span_operation_fts` names its span only in UNINDEXED columns, so deleting by span scanned the whole index on every ingest and made each export cost time proportional to everything already stored.
- **candidates:** `operation-index` `fts-search-index` `re-export-handling`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [msutkowski](./msutkowski.md), [notkadez](./notkadez.md)
- **port-risk:** medium — `src/services/TelemetryStore.ts` ingest transaction; entry 15 rewrites the same `spanExists` probe into a full row read.

## 19. Delete operation index rows only for re-exported spans

- **diff-id:** `9643c0b975` · **area:** `store` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `988e2d6becb3d0df14698ac4e8fb16d6d1f99334` · 2026-10-10 · Delete operation index rows only for re-exported spans · [diff](https://github.com/UsefulSoftwareCo/motel/commit/988e2d6becb3d0df14698ac4e8fb16d6d1f99334)
- **implements:** In `src/services/TelemetryStore.ts` splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany`; a `spanExists` probe records only already-stored spans in `replacedSpans`, their rows are deleted from `span_operation_fts`, and all touched spans are inserted; adds a `telemetry.test.ts` case for a re-sent then renamed span.
- **solves:** `span_operation_fts` names its trace/span only in UNINDEXED columns, so deleting for every span scanned the whole index and made each export cost time proportional to everything already stored; almost every span is new and needs only the insert.
- **candidates:** `fts-reingest` `operation-index` `span-upsert`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [msutkowski](./msutkowski.md), [notkadez](./notkadez.md)
- **port-risk:** low — narrow change to `src/services/TelemetryStore.ts` plus one test; the identical patch is already on UsefulSoftwareCo main as `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` (#13), which is the commit to port.

## 20. Persist the drain flag so a full store keeps draining

- **diff-id:** `27fc48590e` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `f9f6d1baf0a09c59f7e9cda438f0c9e1f235a134` · 2026-11-01 · Keep draining a full store after the collector restarts · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f9f6d1baf0a09c59f7e9cda438f0c9e1f235a134)
- **implements:** Replaces the in-memory `draining` boolean in `src/services/TelemetryStore.ts` with lazily read `isDraining` / `setDraining` helpers backed by the `motel_maintenance` table row `key = 'size_drain'`, so a drain that takes several passes resumes after the collector unloads; `holdSizeBound` consults the persisted flag.
- **solves:** At a large bound a drain spans several passes, and a restarted or reloaded collector forgot it was draining and went back to evicting once per export.
- **candidates:** `size-eviction` `drain-persistence` `maintenance-table`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — same `cleanupExpired` region as entry 12 and reads the `motel_maintenance` table, which must already exist.

## 21. Test a full store through an idle trickle of exports

- **diff-id:** `787cb7ef1a` · **area:** `tests` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `c17e619e26bf4e1c58c5502284913b09fd081e63` · 2026-11-01 · Test that a full store keeps its traces through an idle trickle of exports · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c17e619e26bf4e1c58c5502284913b09fd081e63)
- **implements:** Adds a case to `src/workerd.bounds.test.ts` that fills the collector to its size bound, then sends a slow trickle of exports and asserts the stored traces survive without an eviction per export.
- **solves:** Entry 12's low-water behaviour had no regression test, so a return to per-export eviction would only show up as throughput loss.
- **candidates:** `size-eviction` `workerd-bounds-tests`
- **labels:** `store/size-eviction` `test/coverage`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** low — one test appended to `src/workerd.bounds.test.ts`.

## 22. Store a resent span once instead of rewriting it

- **diff-id:** `fc88b01f03` · **area:** `store` · **upstream check:** gap (8% of added lines already in upstream tree)
- **commits (2):**
  - `b1783f4d344fd2e0fa584ef00b3e71838a8a1e03` · 2026-11-11 · Store a resent span once instead of rewriting it · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b1783f4d344fd2e0fa584ef00b3e71838a8a1e03)
  - `b4638ef6be9bef35ac484a32ca3fcd13eb988721` · 2026-11-12 · Merge pull request #18 from UsefulSoftwareCo/fix/store-resends-once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b4638ef6be9bef35ac484a32ca3fcd13eb988721)
- **implements:** Replaces the `spanExists` probe in `src/services/TelemetryStore.ts` with a `storedSpan` read of 11 columns and a `sameStoredSpan` comparison; an export whose values are identical skips the insert, attribute rewrite and index delete while still counting as `insertedSpans`, and a changed re-export still becomes `replacedSpans`. Adds the resend case to `src/telemetry.test.ts`. Merge `b4638ef` is PR #18 `fix/store-resends-once`.
- **solves:** An exporter retrying an unacknowledged export made the store delete and rewrite every span row, attribute row and index entry; on a full store one resent 1,000-span export took 16.6 s, so a collector already too slow to answer got slower with each resend.
- **candidates:** `resend-idempotency` `span-upsert` `ingest-throughput`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [msutkowski](./msutkowski.md), [notkadez](./notkadez.md)
- **port-risk:** medium — the ingest transaction in `src/services/TelemetryStore.ts` where entries 11 and 9 already edited.

## 23. Bound eviction batches by spans and skip identical resends

- **diff-id:** `6646fda79c` · **area:** `store` · **upstream check:** gap (10% of added lines already in upstream tree)
- **commits (1):**
  - `15d8fbd0a8f54d83fde8ae8d28b73d391cf1f28f` · 2026-11-11 · Bound eviction batches by spans and store identical resent exports once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/15d8fbd0a8f54d83fde8ae8d28b73d391cf1f28f)
- **implements:** Adds `retentionSpanBatch` (default 1000) to `src/config.ts`; `cleanupExpired` fills each batch through a `take` closure that stops before a trace would exceed that span count (a batch's first trace is always taken whole), moves the `span_operation_fts` delete and both log-orphan sweeps out of the batch loop to once per pass, and `ingestTraces` compares a re-sent span's eleven stored columns (`storedSpanColumns`/`sameStoredSpan`) with the incoming row and skips the write while still counting `insertedSpans`; tests in `telemetry.test.ts` and `workerd.bounds.test.ts`.
- **solves:** A full store evicted its 100 oldest traces in one uninterrupted multi-second batch that held every export behind it; exports timed out, were resent, and each resend rewrote every row and index entry, slowing the collector further.
- **candidates:** `eviction-span-batch` `store-resend-dedup` `retention-budget`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** high — rewrites the `cleanupExpired` accounting and `ingestTraces` write path in `src/services/TelemetryStore.ts`; needs the fork-only `draining`/low-water state and duplicates main's `b1783f4` resend-dedup in a different shape.

## 24. Refuse exports while over the bound and commit each pass at once

- **diff-id:** `57af25cec9` · **area:** `store` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `5d94641077e50d67d6dcc8d7ac8ea1cd76257468` · 2026-11-11 · Refuse exports while the store is over its bound and commit each eviction pass at once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/5d94641077e50d67d6dcc8d7ac8ea1cd76257468)
- **implements:** Extracts `cleanupExpired`'s body into a `pass()` closure executed as `db.transaction(pass)()` so all of a pass's deletes commit or roll back together (resetting the cached `draining` flag on failure), tracks logs deleted by a trace batch, adds a `makeRoom` accessor (run one pass if `usedBytes()` is over `maxDbSizeBytes`, then report room), and adds `overBound` to workerd's `Loss` union so `MotelCollector.ingest` answers 429 with `retry-after: 1` and counts `/api/ingest.refused.overBound`; adds rollback and refusal tests.
- **solves:** Capped passes could fall behind ingest while every export was still stored, letting the store grow past its size bound without limit; a failure between deleting spans and their index rows could also orphan index rows.
- **candidates:** `over-bound-refusal` `retention-transaction` `size-eviction`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** high — large `cleanupExpired` restructure in `src/services/TelemetryStore.ts` plus refusal paths in the fork-only `src/workerd.ts`; depends on `15d8fbd`.

## 25. Sweep log orphans inside each log-deleting eviction batch

- **diff-id:** `d37691cdeb` · **area:** `store` · **upstream check:** check (33% of added lines already in upstream tree)
- **commits (1):**
  - `770fe2cccc9ead5387f46e89cc276f0074bea81f` · 2026-11-11 · Sweep log orphans in each eviction batch that deletes logs · [diff](https://github.com/UsefulSoftwareCo/motel/commit/770fe2cccc9ead5387f46e89cc276f0074bea81f)
- **implements:** Moves the `log_attributes` and `log_body_fts` orphan deletes into a `sweepOrphans` closure in the `cleanupExpired` pass; a batch that deleted logs (`deletedLogsNow`, now also set by the traced-log delete) sweeps before the pass re-reads `db.usedBytes()`, and a pass that swept nothing sweeps once at the end.
- **solves:** A deleted log's attribute and body-index rows are most of its bytes and only the orphan sweeps remove them, so sweeping after the batches made each batch measure no space freed and a size-bound pass deleted every log, newest included.
- **candidates:** `log-orphan-sweep` `size-eviction` `log-retention`
- **labels:** `store/orphan-sweep`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [aryasaatvik](./aryasaatvik.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — localized to the `cleanupExpired` pass in `src/services/TelemetryStore.ts`, but built on `15d8fbd` and `5d94641`.

## 26. Hold the bound for every ingest route and never wedge on running traces

- **diff-id:** `de92a11e5e` · **area:** `store` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `b8993a48b3c6ee49942a4c90212b994d31c13752` · 2026-11-11 · Hold the size bound in the store for every ingest route and never wedge on running traces · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b8993a48b3c6ee49942a4c90212b994d31c13752)
- **implements:** Adds `refuseOverBound` to `TelemetryStoreOptions` and a `StoreOverBound` error; `ingestTraces`/`ingestLogs` run `makeRoom` then re-check `usedBytes()` inside the same synchronous step as the write and fail with `StoreOverBound` (removing the `makeRoom` accessor); eviction falls back to `trace_summaries` rows with running spans when no completed trace can be evicted; replaces the swallowed errors around the `span_operation_fts` delete and `log_body_fts` sweep with a `hasFts` check so a failure fails and rolls back the pass; workerd gains `ingestPath()` (percent-decode, lowercase, collapse repeated/trailing slashes) for its bounded route and counts `StoreOverBound` as an `overBound` 429 on typed routes, with three new tests.
- **solves:** The over-bound check sat on exact `/v1/traces` and `/v1/logs`, so `/v1/traces/`, `//v1/traces`, `/v1/Traces` and `/v1/%74races` bypassed it; and a store whose traces all still had running spans evicted nothing and refused every export forever.
- **candidates:** `over-bound-refusal` `ingest-path-normalization` `running-trace-eviction`
- **labels:** `ingest/queue-bound`
- **port-risk:** high — changes store options and both ingest functions in `src/services/TelemetryStore.ts` plus most of the fork-only `src/workerd.ts`; depends on the whole `15d8fbd`→`5d94641`→`770fe2c` stack.

