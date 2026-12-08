# aryasaatvik — arya-ingest-store

input-commits: 18
logical-changes: 6
sha-check: 18/18

## 1. Expose cached ingest readiness and contention diagnostics

diff-id: 6e09ddde81
area: ingest
commits:
- `c4f21cd66ad1d29ed8b6cde94f9136dc0f8f3d7b` · 2026-09-07 · feat: expose cached ingestion readiness and contention diagnostics
- `663fb0bdb1353dc330c399471a883cd477bb9dc9` · 2026-09-07 · test: cover failed writer readiness and fixed contention workloads
- `ebd1908c5b3e15670ce9c56b51a215e2c8a8c892` · 2026-09-07 · fix: preserve shared startup ownership and active maintenance diagnostics
- `02a2e9f728f363cb8a473bfc1a2d60ac62be3e3c` · 2026-09-07 · feat: expose cached ingestion readiness and contention diagnostics (#15)
implements: Adds `src/ingestReadiness.ts` (`IngestReadiness` schema, `IngestProgress` counters, `WriterEvent` tagged union, `WriterDiagnostics` context reference) and publishes `ready`/`commit`/`maintenance`/`checkpoint` events from `telemetryWorker.ts` and `TelemetryStore.ts` over a per-process `BroadcastChannel` named via `MOTEL_INGEST_DIAGNOSTICS_CHANNEL`, consumed in `AsyncIngest.ts` to serve a dependency-free `readiness` effect. `localServer.ts` exposes `GET /api/readiness` (200 only for `ready`, else 503) with `readOtlpBody` now returning `{ payload, bytes }` so `ingestRpc`/`AsyncIngest` can track outstanding bytes, and `daemon.ts` folds the snapshot into `motel status` while `acquireStartupLock` publishes a complete lock via `fsp.link` plus a `.recovery` mkdir guard and `awaitExistingIngest` preserves (instead of stopping) a live-but-slow daemon. Refinements in the same squash: `IngestProgress` keeps a map of active maintenance operations and reports the oldest active one first, and `maintenance` events are emitted around the retention, reclaim and planner loops.
solves: Liveness (`/api/health`, pid handshake) could not distinguish a healthy HTTP process from a wedged or overloaded SQLite writer, and concurrent `ensure()` starts could stop a daemon that was merely slow to ingest. This gives operators a cache-only readiness signal with queue age/bytes, commit progress, maintenance timing and checkpoint contention, plus atomic shared-lock startup.
overlap-candidates: ingest-readiness, contention-diagnostics, writer-diagnostics, startup-lock, daemon-status
port-risk: medium — rewrites `src/daemon.ts` startup/status paths and the `AsyncIngest.ts` client construction, which upstream 0.2.8 differs on (`Effect.cachedInvalidateWithTTL` vs `Effect.cached`), plus `localServer.ts`/`httpApi.ts`.

## 2. Bound retention work and defer checkpoints for readers

diff-id: a44c426a27
area: store
commits:
- `d9aec4cb1e45cb2a1441f62a869aa8452206ef1b` · 2026-09-07 · fix: bound retention work and defer checkpoints for readers
- `17c9c7075fa0b1314a4ad4cf5bfe2a0335a1077a` · 2026-09-07 · test: capture maintenance timing during shared workload benchmarks
- `b0b73461e19b45dd78666294f60fcc39c6fdec7d` · 2026-09-07 · fix: verify active spans before eviction and finish legacy repair
- `9ed236aba848e591dfdf4ae20a42e3d2a0b37228` · 2026-09-07 · fix: retain repair high-water marks for newly encountered rows
- `4980d5ad2b0ec4cb3fbf759760e040b6f8f51cf6` · 2026-09-07 · fix: bound retention and avoid blocking writer checkpoints (#16)
implements: Adds `src/services/retention.ts`: `installRetentionSchema` creates `retention_traces`/`retention_logs` markers, `span_search_rows`/`log_search_rows` identity maps, `retained_spans`/`retained_trace_summaries`/`retained_logs` views and partial indexes; `retainBatch` marks whole traces/logs atomically then drains dependent rows under a split row budget; `repairSearchRows` cursor-walks legacy orphan/FTS rows; `checkpointPassive` + `mergeFts` replace the old RESTART/TRUNCATE checkpoint and swallowing `merge` loop. `TelemetryStore.ts` rewrites `cleanupExpired`/`reclaimSpace` on top of it, routes every read through the `retained_*` views, returns early from reclaim when `checkpoint().deferred`, and replaces the fixed `Schedule.spaced` loop with a self-scheduling loop that retries at 100 ms while work is pending; new `MOTEL_OTEL_RETENTION_ROW_BATCH` (default 1000) in `config.ts`. The `(#16)` squash also carries `b0b7346` (partial index + `NOT EXISTS` span check so upgrade-era summaries cannot evict active spans, and `repairSearchRows` marks a table `complete`) and `9ed236a` (repair only scans rowids above its high-water mark so idle passes write nothing), plus benchmark maintenance sampling in `scripts/bench-shared-daemon.ts`.
solves: Retention deleted in large unbounded transactions and forced `wal_checkpoint(RESTART/TRUNCATE)`, blocking on readers and starving the writer, while a fixed vacuum budget leaked freelist pages and half-deleted traces were visible mid-eviction. Bounded, crash-resumable eviction with hidden in-progress markers and PASSIVE checkpoints keeps writers responsive under a held reader.
overlap-candidates: bounded-retention, size-eviction, wal-checkpoint, maintenance-batching, retention-repair, schema-views
port-risk: medium — introduces `src/services/retention.ts` and rewrites ~300 lines of `TelemetryStore.ts` query paths plus `config.ts`; no other fork slice touches `retention.ts`, but any `TelemetryStore.ts` change collides.

## 3. Bound query work and terminate cancelled SQLite readers

diff-id: 88db0bb2a0
area: query
commits:
- `ac8dde6d025200e0a0ef5cc83b1afc363ddece13` · 2026-09-07 · perf: bound telemetry queries and cancel executing readers
- `22c701b79b543a430f353a59b7044091a9f1d397` · 2026-09-07 · perf: bound query work and terminate cancelled SQLite readers (#18)
implements: Adds `src/services/queryScheduler.ts` (FIFO admission with `capacity` from `MOTEL_OTEL_QUERY_CAPACITY`, per-request `MOTEL_OTEL_QUERY_DEADLINE_MS`, abort/deadline → `SIGKILL` of the readonly child process) and `src/services/telemetryQueryProcess.ts` (Bun.spawn IPC shim owning a worker so a native SQLite call can be interrupted). `queryRpc.ts` drops the RPC group for `QueryRequest`/`QueryReply` schemas plus `QueryOverloaded`/`QueryDeadlineExceeded`/`QueryUnavailable`; `telemetryQueryWorker.ts` becomes a raw `postMessage` loop over `TelemetryStoreReadonly`; `TelemetryQuery.ts` drives the scheduler through `Effect.tryPromise`. `httpApi.ts` adds `QueryFailures` (503 overloaded/unavailable, 504 deadline) to every query endpoint, `localServer.ts` maps them via `queryErrorResponse` and sets `idleTimeout`, and the TUI loaders abort in-flight fetches on refresh/cancel.
solves: A single long SQLite query in the readonly worker blocked the event loop and could not be cancelled, so one expensive search stalled every other request and a dead worker stayed dead. This bounds concurrency, enforces a deadline, and lets cancellation actually reclaim the process and its WAL snapshot.
overlap-candidates: query-bounding, query-deadline, reader-cancellation, query-capacity, query-worker
port-risk: medium — replaces the RPC-based `queryRpc.ts`/`telemetryQueryWorker.ts`/`TelemetryQuery.ts` triple and touches `httpApi.ts`, `localServer.ts`, `config.ts`, and TUI loader/cache files.

## 4. Wait for the worker handshake before closing the writer

diff-id: 33a293edea
area: ingest
commits:
- `a77d4efa3a7ad019eafbc9a950b217c0d16f9fa1` · 2026-09-24 · fix(ingest): wait for the writer handshake before closing it
implements: In `src/services/AsyncIngest.ts`, adds a `Latch` per spawned ingest worker that opens on the worker's first `message` (or `error`/`close`) and registers `Scope.addFinalizer(clientScope, handshake.await |> Effect.timeoutOption("5 seconds"))` after the RPC protocol's own finalizers so shutdown runs before them.
solves: Effect's worker close message is only delivered after the platform handshake, so a shutdown during worker startup dropped it and the finalizer waited five seconds before killing the worker. Shutdown now waits for the handshake and closes the writer gracefully.
overlap-candidates: writer-handshake, worker-shutdown, graceful-stop
port-risk: low — a single `AsyncIngest.ts` edit, though that file already diverges upstream in the same function.

## 5. Bound span search replacement and legacy mapping repair

diff-id: 5a81d12b6f
area: search
commits:
- `61f8bca79f9c02060d4c678ad58e279ea0c4ad5a` · 2026-10-21 · fix(telemetry): bound span search replacement by batch size
- `893a297f42072e43204e52cf6fca21ba24a42c3f` · 2026-10-21 · fix(retention): bound initial span mapping repair
- `876376b7539aec1cb154efa665d9e73acb119949` · 2026-10-22 · fix(telemetry): bound span search replacement by batch size (#25)
implements: `src/services/retention.ts` gains `SPAN_SEARCH_MAPPING_READY_KEY` and a `spanMappingTarget` parser; `installRetentionSchema` seeds the marker as `complete` or `repairing:<last span_operation_fts rowid>`, and `repairSearchRows` scans only up to that fixed target row, advancing `repairing:<n>` and returning whether the span mapping is still pending. `TelemetryStore.ts` wraps operation-search replacement in a single `updateSpanOperationSearch` transaction chunked at 500, and when the marker is `complete` deletes FTS rows through `span_search_rows` (`deleteMappedSpanOperationSearch`) instead of scanning `span_operation_fts` by `(trace_id, span_id)`; the retention loop switches to the 100 ms cadence while `spanMappingPending`.
solves: Replacing an operation name scanned retained FTS history, so ingest slowed as history grew, and a large backfill could roll back only part of a batch. Fixed-range, resumable repair plus rowid-mapped deletes keeps ingestion O(rows touched) and makes the FTS row and its mapping update atomic.
overlap-candidates: span-search-mapping, fts-batching, retention-repair, search-index
port-risk: medium — extends `src/services/retention.ts` and the ingest/`updateSpanOperationSearchMany` path in `TelemetryStore.ts`; depends on change 2 landing first.

## 6. Evict the oldest telemetry first under size pressure

diff-id: c7580e6ed8
area: store
commits:
- `8406402b5321293d3fef3319342cd2afa824edc1` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure
- `3a9da822223fcc5cb2ec1ca89ef14b7b11ed305b` · 2026-10-31 · test(retention): pin age order across interleaved partial size passes
- `624c3139bd9cbfd9c209c54eafe07776e500102a` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure (#32)
implements: In `retainBatch` (`src/services/retention.ts`), size-only trace selection is gated by the timestamp of the oldest unmarked log, and a new `sizeCutoff()` returns one millisecond past the newest marked trace or the oldest eligible trace so log marking under `oversized` uses `Math.max(cutoff, sizeCutoff())` instead of `Number.MAX_SAFE_INTEGER`. The added test interleaves 20 traces of 8 spans with 20 logs, runs partial size passes, and asserts no unseen older telemetry of either kind is hidden while newer telemetry stays visible.
solves: When the DB exceeded `MOTEL_OTEL_MAX_DB_SIZE_MB`, every log became eligible at once, so fresh logs were deleted within milliseconds while older spans kept the file full. Eviction now advances a shared age frontier across traces and logs.
overlap-candidates: size-eviction, oldest-first-eviction, retention-ordering
port-risk: low — a self-contained patch to `retainBatch` in `src/services/retention.ts`; requires change 2.

STATUS: DONE
VERIFIED: sha-check 18/18
OUTCOME: 6 logical changes cataloged
