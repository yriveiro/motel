# UsefulSoftwareCo — useful-main

input-commits: 24
logical-changes: 15
sha-check: 24/24

## 1. Deep-copy query worker results; republish as @executor-js/motel

diff-id: ecc8fa05bf
area: query
commits:
- `5ae4219af4aa34e91e274f9e4be99a6b20bda3ce` · 2026-06-11 · Fix trace/span detail endpoints 500ing; republish as @executor-js/motel
implements: Adds `unshare`, a recursive deep-copy that rebuilds objects and `Date` instances, in `src/services/telemetryQueryWorker.ts` and wires it as `Effect.map(unshare)` before every RPC result leaves the query worker. `package.json` is renamed to `@executor-js/motel` 0.2.5-executor.1 with the fork's repository, homepage and bugs URLs.
solves: `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` page answered 500 "Expected JSON value" because the RPC success channel is `Schema.Unknown` and its wire guard rejects object graphs that visit the same span/event object twice.
overlap-candidates: query-worker-rpc, shared-object-wire-guard, fork-package-rename
port-risk: low — touches only `src/services/telemetryQueryWorker.ts` plus the `package.json` name/version block.

## 2. Merge upstream Motel 0.2.8 into the fork

diff-id: 4616222642
area: release
commits:
- `f1789ad24b16604d8556f71c85bac34617db4951` · 2026-09-23 · Update the fork to Motel 0.2.8
implements: Merge of upstream `3118621` (v0.2.8) whose combined diff carries the upstream delta into the fork: new `src/otlpProtobuf.ts` and `readOtlpBody` in `src/localServer.ts` for `application/x-protobuf` exports, `normalizeOtlpBinaryId` in `src/otlp.ts` applied on ingest in `src/services/TelemetryStore.ts`, a `COLLATE NOCASE` severity index, `config.explicitServiceName`, `MOTEL_VERSION` read from `package.json`, `.github/workflows/ci.yml`, `scripts/validate-release.ts`, and the `TelemetryStoreReadonly` service tag replacing `.asEffect()` in `src/ui/loaders.ts` and `src/localServer.ts`. Version becomes `0.2.8-executor.1`.
solves: The fork was pinned to 0.2.5 and could not ingest protobuf OTLP or run the 0.2.6–0.2.8 test/CI/Effect-service API changes; this brings the fork level with the last upstream release before the workerd work starts.
overlap-candidates: upstream-sync, otlp-protobuf, effect-service-reference, release-validation, binary-id-normalization
port-risk: high — rewrites `package.json`, `bun.lock`, `src/services/TelemetryStore.ts`, `src/localServer.ts` and `src/otlp.ts`; anything already ported from upstream collides.

## 3. Run the collector on workerd behind a Durable Object

diff-id: ba52e3bad1
area: platform
commits:
- `173a24d1029e5a36c3698d654b2b20ab0e7e5a84` · 2026-09-23 · Run the Motel collector on workerd
- `1023fa0334596582aed7f8671f506b6cdce2b8bc` · 2026-09-23 · Merge pull request #1 from UsefulSoftwareCo/workerd-runtime
implements: Moves the typed HTTP API out of `src/localServer.ts` into a runtime-neutral `src/httpServer.ts` (`motelApi({ health, docs })`), introduces the `TelemetryDatabase` interface with `src/services/TelemetryStoreBun.ts` and `src/services/TelemetryStoreWorkerd.ts` adapters, and adds `src/workerd.ts` with a `MotelCollector` Durable Object that serves the same routes over workerd SQLite with a durable alarm for retention. Ships `workerd/motel.capnp`, `scripts/build-workerd.ts` (esbuild bundle of `motel:documents`), `src/otlpSchema.ts` ingest schemas, `src/statePaths.ts`, `src/workerd.integration.test.ts`, and raises the HTTP list lookback ceiling to 7 days in `src/httpListPolicy.ts`. The merge `1023fa0` is PR #1 `workerd-runtime`, which additionally carries entries 2 and 4.
solves: Motel could only run as a Bun process with a native SQLite handle; this makes the collector deployable on workerd/Cloudflare with one Durable Object as the single writer.
overlap-candidates: workerd-runtime, durable-object-sqlite, http-api-extraction, sqlite-adapter, workerd-build
port-risk: high — splits `src/localServer.ts` and `src/services/TelemetryStore.ts` across new adapter files and rewrites `package.json` scripts plus `bun.lock`.

## 4. Build web and workerd assets before running tests

diff-id: a5f4bc7bbe
area: tests
commits:
- `03276c40113d0fdec7fe9933d5bc601eabc1a17d` · 2026-09-23 · Build collector assets before running tests
implements: Changes `package.json` `test` to `bun run web:build && bun run workerd:build && bun test` and `workerd:test` to build both assets first, and removes the separate "Build web" step from `.github/workflows/ci.yml`. `src/httpListPolicy.test.ts` is updated to the 7-day lookback with a new `lookback=6d` case.
solves: The workerd integration and bounds tests read `dist/workerd/motel.mjs` and `web/dist`, so a plain `bun test` failed on a clean checkout.
overlap-candidates: test-build-pipeline, workerd-build, ci-workflow
port-risk: low — self-contained in `package.json` scripts, `ci.yml` and one test file.

## 5. Keep collector workers alive after request cancellation

diff-id: 39f38aa17b
area: ingest
commits:
- `edca7f8dd4af18e70d95b81d0e0f4e9c1d208eab` · 2026-09-24 · Keep collector workers alive after request cancellation
- `d100750a6b14661875886e9723c04ae0c49fe8bb` · 2026-09-28 · Merge pull request #2 from UsefulSoftwareCo/fix/ingest-cancellation
implements: Replaces `Effect.onError` with `Effect.tapError` in `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`, closing the client scope and invalidating the cached client only when the error is an `RpcClientError` or `WorkerError`; request cancellation and payload errors no longer tear down the shared worker. Merge `d100750` is PR #2 `fix/ingest-cancellation`.
solves: A cancelled or invalid ingest request (client disconnect, malformed export) killed the ingest/query worker for every later request, so one bad caller could stall the collector until it respawned.
overlap-candidates: ingest-cancellation, worker-rpc-client, scope-invalidation
port-risk: medium — `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`; both were introduced by the workerd refactor, so it lands on top of entry 3.

## 6. Bound collector memory, ingest queue and stored spans

diff-id: c0f8eae19a
area: ingest
commits:
- `89fbfd3e2d6f4fcee1df040cad036eca2ec42782` · 2026-09-27 · Bound the workerd collector's memory, ingest queue and stored spans
- `e59404f080bcfdeef80cdf5ec2f10f106af85b25` · 2026-09-28 · Merge pull request #5 from UsefulSoftwareCo/fix/bounded-collector-memory
implements: Adds `MOTEL_OTEL_MAX_SPANS`, `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS`, `MOTEL_OTEL_MAX_PENDING_INGEST` and `MOTEL_OTEL_MAX_INGEST_BYTES` to `src/config.ts`; rewrites the retention pass (`cleanupExpired`) in `src/services/TelemetryStore.ts` to loop bounded delete batches inside a time budget until the age, span-count and size targets all hold; and in `src/workerd.ts` builds the router once per actor, tracks `pending`, reads undeclared bodies through `boundedText`, answers 429 with `Retry-After` / 413, and exposes `GET /api/ingest`. Merge `e59404f` is PR #5 `fix/bounded-collector-memory`, which also carries entry 7.
solves: The workerd collector buffered unlimited exports and stored unlimited spans, so a burst or a large bound could exhaust the worker's memory and the store's disk without any bound holding.
overlap-candidates: ingest-queue-bounding, size-eviction, span-count-bound, retention-pass-budget, ingest-status-endpoint
port-risk: medium — `src/services/TelemetryStore.ts` retention block and `src/workerd.ts`; the store hunk overlaps entries 9, 11, 12 and 15.

## 7. Count every unstored export and hold the size bound per export

diff-id: 7326fc04fc
area: ingest
commits:
- `c9422c309fbef813450d58b7d94bbd1a7bf85aa2` · 2026-09-27 · Count every export the collector does not store and hold its size bound per export
implements: Replaces the two-counter `refused` field in `src/workerd.ts` with `LossCounts` (`queueFull`, `tooLarge`, `invalid`, `storeFailed`, plus `refusedBytes` and `lastRefusedAt`) persisted in Durable Object storage under `motel:ingest-losses`, splits malformed payloads (400) from store failures (500/503 with `Retry-After`), and adds `holdSizeBound` to `src/services/TelemetryStore.ts`, run after every stored export.
solves: Refusals and store failures were invisible after a restart and a failed store was reported as a 400, so exporters dropped data instead of retrying.
overlap-candidates: ingest-loss-counters, ingest-status-endpoint, size-bound-per-export, export-retry-semantics
port-risk: medium — depends on the `pending`/`refuse`/`ingestStatus` shape added by entry 6 in `src/workerd.ts`, plus one service member in `src/services/TelemetryStore.ts`.

## 8. Test workerd memory, queue and retention bounds

diff-id: 571a36d974
area: tests
commits:
- `04c1d7156df4fd8f38fca8b3b163e5615f6ad6c8` · 2026-09-27 · Test the workerd collector's memory, queue and retention bounds
- `25cabff78c518abd2d787e1722619c73cb3aad4a` · 2026-09-27 · Test the collector's heap before collection, its file size and its loss counts
- `9eeda59ba3810ce84ae393d202bff629c4d29232` · 2026-09-28 · Merge pull request #6 from UsefulSoftwareCo/test/bounded-collector-memory
implements: Adds `src/workerd.bounds.test.ts`, which starts a real workerd process over a temp data directory and asserts sustained ingest holds the memory and retention bounds, queue/size refusals are counted, the database file stays within the size bound between retention passes, and malformed exports are counted as final refusals whose counts survive a restart. Merge `9eeda59` is PR #6 `test/bounded-collector-memory` (commits `04c1d71` and `25cabff`).
solves: Entries 6 and 7 shipped bounds with no test proving them, so a later change could silently return to unbounded buffering or per-pass over-eviction.
overlap-candidates: workerd-bounds-tests, retention-tests, loss-counter-tests
port-risk: low — a single new test file, though it needs the `workerd:build`-before-test wiring from entry 4.

## 9. Bind SQL lists as one JSON parameter

diff-id: 901c0cee29
area: store
commits:
- `ce0c446fd7bbb2bacf319d158ff3d6d1bbfa6fdd` · 2026-09-29 · Bind SQL lists as one JSON parameter
- `b94957cbfa2282a617b7fcabddda62cc7cc705c2` · 2026-09-30 · Merge pull request #7 from UsefulSoftwareCo/fix/workerd-sql-param-limit
implements: Adds the `jsonValues` / `jsonPairs` fragments (`SELECT value FROM json_each(?)`) in `src/services/TelemetryStore.ts` and rewrites every list-valued statement to bind one JSON string: span/log attribute bulk inserts, `span_operation_fts` and `log_body_fts` writes, trace-id deletes in the retention pass, `loadTracesByIds`, span search, stats attribute lookup and `loadSpanAttrValues`, deleting the per-length placeholder query caches. Merge `b94957c` is PR #7 `fix/workerd-sql-param-limit`.
solves: workerd binds at most 100 parameters per statement, so exports and result sets beyond that limit failed to store or to load on the workerd collector.
overlap-candidates: workerd-sql-param-limit, json-parameter-binding, bulk-insert
port-risk: medium — most of `src/services/TelemetryStore.ts` query construction; conflicts textually with entries 11 and 15 in the same region.

## 10. Test exports larger than one statement's parameters

diff-id: 0c6335734f
area: tests
commits:
- `15bcdea051ac7b1d9722aa68db5dd0f7ad3951d4` · 2026-09-29 · Test workerd exports larger than one statement's parameters
- `7cbec5a9244858114b4b7f7825ad768ddb61738b` · 2026-09-30 · Merge pull request #8 from UsefulSoftwareCo/test/workerd-sql-param-limit
implements: Extracts `prepareCollector` in `src/workerd.integration.test.ts` and adds a second test that posts 60 spans (one with 41 attributes) and 120 fan-out traces against a real workerd process, then asserts the spans and their attributes are inserted and searchable past the 100-parameter limit. Merge `7cbec5a` is PR #8 `test/workerd-sql-param-limit`.
solves: Nothing proved entry 9's JSON binding works at the export and result sizes that used to exceed the workerd parameter limit.
overlap-candidates: workerd-sql-param-limit, integration-tests, bulk-insert
port-risk: low — one test file, but shares `prepareCollector` with the original workerd integration test.

## 11. Delete operation index rows only for re-exported spans

diff-id: 9643c0b975
area: store
commits:
- `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` · 2026-10-10 · Delete operation index rows only for re-exported spans (#13)
implements: Splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany` in `src/services/TelemetryStore.ts` and only queues a delete when a `spanExists` probe finds the span already stored; new spans are inserted into `span_operation_fts` without a delete. Adds a re-export test in `src/telemetry.test.ts`.
solves: `span_operation_fts` names its span only in UNINDEXED columns, so deleting by span scanned the whole index on every ingest and made each export cost time proportional to everything already stored.
overlap-candidates: operation-index, fts-search-index, re-export-handling
port-risk: medium — `src/services/TelemetryStore.ts` ingest transaction; entry 15 rewrites the same `spanExists` probe into a full row read.

## 12. Evict down to a low-water mark instead of once per export

diff-id: 2e8c933ba3
area: store
commits:
- `e65842b8776e9de34040f11dcae1078f85fcb224` · 2026-10-07 · Evict down to a low-water mark instead of once per export
- `c1902da5f1f876b0f6fafec5ae9042201da98f1d` · 2026-11-02 · Merge pull request #15 from UsefulSoftwareCo/test/cap-churn
implements: Adds `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT` (default 90) to `src/config.ts`; `src/services/TelemetryStore.ts` gains a `draining` flag with `lowWaterBytes` / `lowWaterSpans` targets that `cleanupExpired` evicts toward, an `evictions()` counter on the service, and `holdSizeBound` keeps running while draining; `src/workerd.ts` `GET /api/ingest` reports `evictions` and `README.md` documents the setting. Merge `c1902da` is PR #15 `test/cap-churn`, which also carries entries 13 and 14.
solves: A pass evicted only back to the bound, leaving the store full so the next export crossed it again and every single export paid for another eviction pass.
overlap-candidates: size-eviction, low-water-mark, eviction-metrics
port-risk: medium — `src/services/TelemetryStore.ts` retention pass and a `src/workerd.ts` status route; entry 13 edits the same `draining` variable.

## 13. Persist the drain flag so a full store keeps draining

diff-id: 27fc48590e
area: store
commits:
- `f9f6d1baf0a09c59f7e9cda438f0c9e1f235a134` · 2026-11-01 · Keep draining a full store after the collector restarts
implements: Replaces the in-memory `draining` boolean in `src/services/TelemetryStore.ts` with lazily read `isDraining` / `setDraining` helpers backed by the `motel_maintenance` table row `key = 'size_drain'`, so a drain that takes several passes resumes after the collector unloads; `holdSizeBound` consults the persisted flag.
solves: At a large bound a drain spans several passes, and a restarted or reloaded collector forgot it was draining and went back to evicting once per export.
overlap-candidates: size-eviction, drain-persistence, maintenance-table
port-risk: medium — same `cleanupExpired` region as entry 12 and reads the `motel_maintenance` table, which must already exist.

## 14. Test a full store through an idle trickle of exports

diff-id: 787cb7ef1a
area: tests
commits:
- `c17e619e26bf4e1c58c5502284913b09fd081e63` · 2026-11-01 · Test that a full store keeps its traces through an idle trickle of exports
implements: Adds a case to `src/workerd.bounds.test.ts` that fills the collector to its size bound, then sends a slow trickle of exports and asserts the stored traces survive without an eviction per export.
solves: Entry 12's low-water behaviour had no regression test, so a return to per-export eviction would only show up as throughput loss.
overlap-candidates: size-eviction, workerd-bounds-tests
port-risk: low — one test appended to `src/workerd.bounds.test.ts`.

## 15. Store a resent span once instead of rewriting it

diff-id: fc88b01f03
area: store
commits:
- `b1783f4d344fd2e0fa584ef00b3e71838a8a1e03` · 2026-11-11 · Store a resent span once instead of rewriting it
- `b4638ef6be9bef35ac484a32ca3fcd13eb988721` · 2026-11-12 · Merge pull request #18 from UsefulSoftwareCo/fix/store-resends-once
implements: Replaces the `spanExists` probe in `src/services/TelemetryStore.ts` with a `storedSpan` read of 11 columns and a `sameStoredSpan` comparison; an export whose values are identical skips the insert, attribute rewrite and index delete while still counting as `insertedSpans`, and a changed re-export still becomes `replacedSpans`. Adds the resend case to `src/telemetry.test.ts`. Merge `b4638ef` is PR #18 `fix/store-resends-once`.
solves: An exporter retrying an unacknowledged export made the store delete and rewrite every span row, attribute row and index entry; on a full store one resent 1,000-span export took 16.6 s, so a collector already too slow to answer got slower with each resend.
overlap-candidates: resend-idempotency, span-upsert, ingest-throughput
port-risk: medium — the ingest transaction in `src/services/TelemetryStore.ts` where entries 11 and 9 already edited.

STATUS: DONE
VERIFIED: sha-check 24/24
OUTCOME: 15 logical changes cataloged
