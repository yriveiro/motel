# UsefulSoftwareCo — useful-branches

input-commits: 11
logical-changes: 11
sha-check: 11/11

## 1. Fix detail endpoints failing on shared span objects

diff-id: b6db86f3f8
area: query
commits:
- `f9ffa66f1af72e4f90e8756999f1663363d7827f` · 2026-06-11 · Fix trace/span detail endpoints failing on shared span objects
implements: Adds a recursive `unshare` copier in `src/services/telemetryQueryWorker.ts` and pipes every `QueryRpcs` success value through `Effect.map(unshare)`; it rebuilds arrays, plain objects and `Date` instances (`new Date(getTime())`) so no object is referenced twice in the result graph.
solves: The RPC success channel is `Schema.Unknown`, whose wire guard (`SchemaAST isJson`) rejects graphs that visit the same object twice; `getTrace`/`getSpan` share span and event objects across the tree, so `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` web page returned 500 "Expected JSON value".
overlap-candidates: query-worker, shared-object-serialization, span-detail-endpoints
port-risk: low — self-contained to `src/services/telemetryQueryWorker.ts`; a plain `JSON.stringify` round-trip would break `httpListPolicy` pagination, which calls `getTime()` on summaries' `startedAt`.

## 2. Verify cancelled ingestion preserves concurrent writes

diff-id: 39fef0a8fb
area: tests
commits:
- `6e30aee60a9407b7b4ad016eba4cac7142bcc34b` · 2026-09-24 · Verify cancelled ingestion preserves concurrent writes
implements: Adds `src/fixtures/collector.ts`, a `BunRuntime.runMain` process that mounts `ServerLive`, prints `{"port":…}` from the `TcpAddress` and then never exits, plus `src/ingest-cancellation.integration.test.ts`, which spawns it, takes `BEGIN IMMEDIATE` on the SQLite file from the test process, aborts one `/v1/traces` POST with an `AbortController`, releases the lock and asserts two concurrent and one later POST each store their span.
solves: Pins that a cancelled request does not kill the shared ingest worker or block other callers' writes, and leaves a reusable real-collector fixture for transport integration tests.
overlap-candidates: ingest-cancellation, collector-fixtures, concurrent-writes
port-risk: low — two new files; needs `ServerLive`/`localServer.ts` as it exists in the fork.

## 3. Rewrite a span's attribute rows only on re-export

diff-id: d32bd8d653
area: store
commits:
- `11225cd49af635c76c1ef0e815351336f0e3df3e` · 2026-10-07 · Replace a span's attribute rows and search entry only when an export repeats it
implements: In `ingestTraces` (`src/services/TelemetryStore.ts`) probes `spans` by primary key (`spanExists`); only a pre-existing span gets `DELETE FROM span_attributes` and a `span_operation_fts` delete. Attribute rows are collected as `[traceId, spanId, key, value]` tuples and written by `insertSpanAttributeRows` through `json_each` in 2000-row chunks, and a span listed twice in one export keeps only its last listing (earlier attribute/operation rows are filtered out).
solves: Every export deleted and re-inserted attribute rows and the search entry for spans it had never stored, so ingest cost and index churn grew with store size; now only an exporter resend pays for replacement.
overlap-candidates: indexed-span-replacement, attribute-row-batching, span-upsert
port-risk: medium — restructures the `ingestTraces` transaction in `src/services/TelemetryStore.ts` and is an unmerged alternative to the narrower `988e2d6` variant whose patch is already on UsefulSoftwareCo main.

## 4. Test spans an export sends again

diff-id: 588c16fe56
area: tests
commits:
- `57427ceb62eb098e9e8432f18bdc57655f4a5688` · 2026-10-07 · Test spans an export sends again
implements: Appends a case to `src/workerd.integration.test.ts` that POSTs the same trace/span id twice with different name and `stage` attribute, and one export listing a span twice, then asserts `/api/spans/search?operation=` and `?attr.stage=` return only the last listing.
solves: Covers the re-export replacement semantics of `11225cd` end-to-end through the workerd collector and the span search API.
overlap-candidates: indexed-span-replacement, span-replay-tests, workerd-integration-tests
port-risk: low — one appended test in `src/workerd.integration.test.ts`; needs the workerd collector (absent from upstream v0.2.8).

## 5. Test that eviction stops at the low-water mark

diff-id: b69891b4e8
area: tests
commits:
- `92c9ee42dcd3041bd53cb14fb3928922914e1719` · 2026-10-07 · Test that eviction stops at the low-water mark
implements: Adds a case to `src/workerd.bounds.test.ts` that starts the collector with `MOTEL_OTEL_MAX_DB_SIZE_MB=4` and `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT=50`, posts 120 100-span exports, and asserts `/api/ingest.evictions.passes` is above 0 and at most exports/4 while the file stays within 4 MiB; extends `startCollector`'s settings type with the new env var.
solves: Proves a pass drains below the bound, so later exports do not each re-cross it and pay for another pass.
overlap-candidates: size-bound-hysteresis, eviction-low-water, retention-tests
port-risk: low — test-only edit to `src/workerd.bounds.test.ts`; depends on `373a47e` and the fork-only workerd collector.

## 6. Evict down to a low-water mark instead of once per export

diff-id: 2e8c933ba3
area: store
commits:
- `373a47e2520117ac6ed04b089d5b62272cc71bd8` · 2026-10-07 · Evict down to a low-water mark instead of once per export
implements: Adds `evictionLowWaterPercent` (default 90) to `src/config.ts`; `makeTelemetryStoreEffect` derives `lowWaterBytes`/`lowWaterSpans`, latches a `draining` flag when `maxSpans` or `maxDbSizeBytes` is exceeded, uses the low-water targets in `cleanupExpired`'s excess calculation and loop breaks, clears the flag at the mark, counts passes/evicted traces in an `evictions` accessor, exposes that on `TelemetryStore` and `/api/ingest`, and makes `holdSizeBound` run while draining; README documents the new env var.
solves: Evicting only back to the bound left the store full, so the next export crossed it again and every export paid for another eviction pass.
overlap-candidates: size-bound-hysteresis, eviction-low-water, eviction-metrics
port-risk: medium — edits the `cleanupExpired` loop in `src/services/TelemetryStore.ts`, `src/config.ts` and `src/workerd.ts`; the exact patch is already on UsefulSoftwareCo main as `e65842b8776e9de34040f11dcae1078f85fcb224`, which is the commit to port.

## 7. Delete operation index rows only for re-exported spans

diff-id: 9643c0b975
area: store
commits:
- `988e2d6becb3d0df14698ac4e8fb16d6d1f99334` · 2026-10-10 · Delete operation index rows only for re-exported spans
implements: In `src/services/TelemetryStore.ts` splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany`; a `spanExists` probe records only already-stored spans in `replacedSpans`, their rows are deleted from `span_operation_fts`, and all touched spans are inserted; adds a `telemetry.test.ts` case for a re-sent then renamed span.
solves: `span_operation_fts` names its trace/span only in UNINDEXED columns, so deleting for every span scanned the whole index and made each export cost time proportional to everything already stored; almost every span is new and needs only the insert.
overlap-candidates: fts-reingest, operation-index, span-upsert
port-risk: low — narrow change to `src/services/TelemetryStore.ts` plus one test; the identical patch is already on UsefulSoftwareCo main as `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` (#13), which is the commit to port.

## 8. Bound eviction batches by spans and skip identical resends

diff-id: 6646fda79c
area: store
commits:
- `15d8fbd0a8f54d83fde8ae8d28b73d391cf1f28f` · 2026-11-11 · Bound eviction batches by spans and store identical resent exports once
implements: Adds `retentionSpanBatch` (default 1000) to `src/config.ts`; `cleanupExpired` fills each batch through a `take` closure that stops before a trace would exceed that span count (a batch's first trace is always taken whole), moves the `span_operation_fts` delete and both log-orphan sweeps out of the batch loop to once per pass, and `ingestTraces` compares a re-sent span's eleven stored columns (`storedSpanColumns`/`sameStoredSpan`) with the incoming row and skips the write while still counting `insertedSpans`; tests in `telemetry.test.ts` and `workerd.bounds.test.ts`.
solves: A full store evicted its 100 oldest traces in one uninterrupted multi-second batch that held every export behind it; exports timed out, were resent, and each resend rewrote every row and index entry, slowing the collector further.
overlap-candidates: eviction-span-batch, store-resend-dedup, retention-budget
port-risk: high — rewrites the `cleanupExpired` accounting and `ingestTraces` write path in `src/services/TelemetryStore.ts`; needs the fork-only `draining`/low-water state and duplicates main's `b1783f4` resend-dedup in a different shape.

## 9. Refuse exports while over the bound and commit each pass at once

diff-id: 57af25cec9
area: store
commits:
- `5d94641077e50d67d6dcc8d7ac8ea1cd76257468` · 2026-11-11 · Refuse exports while the store is over its bound and commit each eviction pass at once
implements: Extracts `cleanupExpired`'s body into a `pass()` closure executed as `db.transaction(pass)()` so all of a pass's deletes commit or roll back together (resetting the cached `draining` flag on failure), tracks logs deleted by a trace batch, adds a `makeRoom` accessor (run one pass if `usedBytes()` is over `maxDbSizeBytes`, then report room), and adds `overBound` to workerd's `Loss` union so `MotelCollector.ingest` answers 429 with `retry-after: 1` and counts `/api/ingest.refused.overBound`; adds rollback and refusal tests.
solves: Capped passes could fall behind ingest while every export was still stored, letting the store grow past its size bound without limit; a failure between deleting spans and their index rows could also orphan index rows.
overlap-candidates: over-bound-refusal, retention-transaction, size-eviction
port-risk: high — large `cleanupExpired` restructure in `src/services/TelemetryStore.ts` plus refusal paths in the fork-only `src/workerd.ts`; depends on `15d8fbd`.

## 10. Sweep log orphans inside each log-deleting eviction batch

diff-id: d37691cdeb
area: store
commits:
- `770fe2cccc9ead5387f46e89cc276f0074bea81f` · 2026-11-11 · Sweep log orphans in each eviction batch that deletes logs
implements: Moves the `log_attributes` and `log_body_fts` orphan deletes into a `sweepOrphans` closure in the `cleanupExpired` pass; a batch that deleted logs (`deletedLogsNow`, now also set by the traced-log delete) sweeps before the pass re-reads `db.usedBytes()`, and a pass that swept nothing sweeps once at the end.
solves: A deleted log's attribute and body-index rows are most of its bytes and only the orphan sweeps remove them, so sweeping after the batches made each batch measure no space freed and a size-bound pass deleted every log, newest included.
overlap-candidates: log-orphan-sweep, size-eviction, log-retention
port-risk: medium — localized to the `cleanupExpired` pass in `src/services/TelemetryStore.ts`, but built on `15d8fbd` and `5d94641`.

## 11. Hold the bound for every ingest route and never wedge on running traces

diff-id: de92a11e5e
area: store
commits:
- `b8993a48b3c6ee49942a4c90212b994d31c13752` · 2026-11-11 · Hold the size bound in the store for every ingest route and never wedge on running traces
implements: Adds `refuseOverBound` to `TelemetryStoreOptions` and a `StoreOverBound` error; `ingestTraces`/`ingestLogs` run `makeRoom` then re-check `usedBytes()` inside the same synchronous step as the write and fail with `StoreOverBound` (removing the `makeRoom` accessor); eviction falls back to `trace_summaries` rows with running spans when no completed trace can be evicted; replaces the swallowed errors around the `span_operation_fts` delete and `log_body_fts` sweep with a `hasFts` check so a failure fails and rolls back the pass; workerd gains `ingestPath()` (percent-decode, lowercase, collapse repeated/trailing slashes) for its bounded route and counts `StoreOverBound` as an `overBound` 429 on typed routes, with three new tests.
solves: The over-bound check sat on exact `/v1/traces` and `/v1/logs`, so `/v1/traces/`, `//v1/traces`, `/v1/Traces` and `/v1/%74races` bypassed it; and a store whose traces all still had running spans evicted nothing and refused every export forever.
overlap-candidates: over-bound-refusal, ingest-path-normalization, running-trace-eviction
port-risk: high — changes store options and both ingest functions in `src/services/TelemetryStore.ts` plus most of the fork-only `src/workerd.ts`; depends on the whole `15d8fbd`→`5d94641`→`770fe2c` stack.

STATUS: DONE
VERIFIED: sha-check 11/11
OUTCOME: 11 logical changes cataloged
