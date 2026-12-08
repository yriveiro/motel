# msutkowski/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/msutkowski/motel
- created 2026-05-20 · last push 2026-10-10
- unique commits vs upstream `3118621`: **7**
- changes to port: **7** · removed from the working catalog: **0**
- areas: `daemon`, `search`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL

- **diff-id:** `f11709909d` · **area:** `daemon` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `7f27eaba4bb051c7af1826a8e24cc3da6fac2eac` · 2026-06-01 · feat: support protobuf, add db reset cmd and show usage, actually handle env vars for ports · [diff](https://github.com/msutkowski/motel/commit/7f27eaba4bb051c7af1826a8e24cc3da6fac2eac)
- **implements:** Env `MOTEL_OTEL_HOST`/`MOTEL_OTEL_PORT` now drive `src/daemon.ts:resolveConfig`, which defaults `host`/`port` to `config.otel.host`/`config.otel.port` instead of the hardcoded `DEFAULT_HOST`/`DEFAULT_PORT` constants. Env `MOTEL_OTEL_BASE_URL`, `MOTEL_OTEL_QUERY_URL`, `MOTEL_OTEL_PORT`, `MOTEL_OTEL_HOST` are filled at module-eval time from the live daemon registry: new `src/registry.ts:pickRegistryEntryForWorkdir` + `adoptRunningDaemonEnv` (skipped when any of BASE_URL/QUERY_URL/PORT is already set, and only when the registry URL carries an explicit port), wired through new side-effect module `src/registryEnvBootstrap.ts` imported first in `src/motel.ts` ahead of `./daemon.js` so `config.ts`'s top-level consts see the adopted env; `src/motel.importOrder.test.ts` statically guards that first-import position. Same commit adds protobuf + `Content-Encoding: gzip` OTLP ingest (`src/otlpProto.ts`, `readOtlpBody` in `localServer.ts`, `@opentelemetry/otlp-transformer` dep), a `GET /api/db-stats` endpoint (`httpApi.ts`, `TelemetryStore.databaseStats`, `TraceQueryService`, TUI `dbStatsAtom`/`loadDatabaseStats`/`formatBytes` header label reading `MOTEL_OTEL_DB_PATH`, `MOTEL_OTEL_RETENTION_HOURS`, `MOTEL_OTEL_MAX_DB_SIZE_MB`), and `motel reset` (`daemon.ts:resetManagedDaemon`, deletes `telemetry.sqlite`/`-wal`/`-shm` at `MOTEL_OTEL_DB_PATH`, then `ensure`).
- **solves:** The daemon ignored `MOTEL_OTEL_PORT`/`MOTEL_OTEL_HOST` unless a CLI option was passed, and the TUI/CLI emitted exporter URLs, `o`/`O` browser links and `c` setup snippets pointing at the default 27686 even when a daemon was running on another port from the same workdir.
- **candidates:** `port-env-honor` `registry-env-bootstrap` `daemon-port-selection` `otlp-protobuf` `gzip-content-encoding` `db-stats-endpoint` `db-reset-command`
- **labels:** `daemon/port-env`
- **port-risk:** medium — rewrites `src/daemon.ts` config resolution and `src/motel.ts` import order; adds `otlpProto.ts`, a `db-stats` route in `httpApi.ts` + `localServer.ts`, and a `databaseStats` member on the `TelemetryStore`/`TraceQueryService` service interfaces.

## 2. Survive retention SQLITE_BUSY, bound eviction, shed ingest

- **diff-id:** `1c7b0bf04f` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `56c3d5c4551420a0cb9744993297b28151ab98cc` · 2026-07-01 · Fix retention death spiral: guard maintenance loops, shed ingest load, reap idle sockets · [diff](https://github.com/msutkowski/motel/commit/56c3d5c4551420a0cb9744993297b28151ab98cc)
- **implements:** No env var is added or re-read here; the pass limits are code constants and the size cap still comes from `MOTEL_OTEL_MAX_DB_SIZE_MB`. `src/services/TelemetryStore.ts` wraps the `reclaimSpace` and `cleanupExpired` `Effect.sync` bodies in try/catch that `console.warn`s, so the `Effect.repeat` loops can no longer stop on the first `SQLITE_BUSY`; adds `EVICT_MAX_TRACES_PER_PASS = 5000` and applies `ORDER BY ended_at_ms ASC LIMIT 5000` to the age query plus `Math.min(..., 5000)` on the 20% size cut. `src/localServer.ts` adds `INGEST_SHED_TIMEOUT = Duration.seconds(30)` and pipes both `ingestTraces`/`ingestLogs` worker round-trips through `Effect.timeoutOrElse` to `shedIngestLoad` (an `IngestError`, i.e. a 500), and passes `idleTimeout: 120` to `Bun.serve`.
- **solves:** One transient `SQLITE_BUSY` silently killed retention for the life of the process (DB grew to 25GB against a 1GB cap), an unbounded eviction sweep froze the main thread, and hung/abandoned OTLP sockets accumulated until ephemeral ports ran out.
- **candidates:** `retention-resilience` `eviction-bounding` `ingest-shed-timeout` `idle-socket-reaping`
- **labels:** `store/retention-blocking`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md)
- **port-risk:** medium — edits `cleanupExpired`/`reclaimSpace` in `TelemetryStore.ts` and both ingest handlers plus the `Bun.serve` options in `localServer.ts`; superseded in part by #3.

## 3. Move retention into the ingest worker and bound each pass

- **diff-id:** `82f38efcc5` · **area:** `store` · **upstream check:** gap (19% of added lines already in upstream tree)
- **commits (1):**
  - `f2258b9766cfcb073699cd18294b4e6dfb2264ca` · 2026-10-10 · Move retention into the ingest worker and bound each pass · [diff](https://github.com/msutkowski/motel/commit/f2258b9766cfcb073699cd18294b4e6dfb2264ca)
- **implements:** No env var is added; `maxDbSizeBytes` still derives from `MOTEL_OTEL_MAX_DB_SIZE_MB`, and the ingest worker that now owns retention is built at layer construction through `AsyncIngestLive`'s `warmup`, so maintenance starts without waiting for the first OTLP POST. `src/services/TelemetryStore.ts` flips the layer presets — new `TelemetryStoreDaemonLive` (`runRetention: false`, schema only) and `TelemetryStoreWorkerLive` (`runRetention: true`) — splits `cleanupExpired` into `step()`-isolated `select`/`evict`/`checkpoint` bodies separated by `EVICT_BATCH_PAUSE = Duration.millis(5)` so ingest RPCs interleave, adds partial index `idx_trace_summaries_completed_ended_at` for the age query, and exposes `runRetentionPass`. `src/services/AsyncIngest.ts` replaces the cached/`invalidateClient` client with `makeAsyncIngest`: a single-flight `Slot` (forked `Scope` + `Deferred`) that retires the worker only on `RpcClientError`/`WorkerError`, keeps it on `IngestError`/interrupt, and warms it at layer build. `src/daemon.ts` adds `KILL_TIMEOUT_MS` and escalates `stop` from SIGTERM to SIGKILL when the daemon ignores the signal, which `resetManagedDaemon` relies on. `localServer.ts` swaps `TelemetryStoreLive` for `TelemetryStoreDaemonLive`.
- **solves:** Retention on the daemon's main thread froze HTTP for minutes per multi-GB pass (ingest timed out, the size cap never held), and the old ingest client leaked one worker thread plus SQLite connection per failed request.
- **candidates:** `retention-worker-offload` `ingest-worker-lifecycle` `daemon-sigkill-escalation` `retention-batch-yield`
- **labels:** `store/retention-blocking`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md)
- **port-risk:** high — restructures `src/services/AsyncIngest.ts` and the writer layer presets consumed by `localServer.ts`; assumes the retention code has already been reshaped by #2.

## 4. Key search indexes on rowid, migrate once, reopen after reset

- **diff-id:** `4cf03d0771` · **area:** `search` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `c9cef38daec853d3f8ed7a17b755f9432b22d87d` · 2026-10-10 · Stop search index deletes from scanning, hold the size cap · [diff](https://github.com/msutkowski/motel/commit/c9cef38daec853d3f8ed7a17b755f9432b22d87d)
- **implements:** No env var is added; it consumes `MOTEL_OTEL_DB_PATH` for connection identity and `MOTEL_OTEL_MAX_DB_SIZE_MB` for the size loop. `src/services/TelemetryStore.ts` replaces the `trace_id`/`span_id`/`log_id UNINDEXED` FTS5 tables with external-content `SEARCH_INDEXES` (`span_operation_fts` on `spans.rowid`, `log_body_fts` on `logs.id`) kept in sync by insert/delete/update triggers, adds `searchIndexLayout`/`migrateSearchIndex` (one-time `'rebuild'`, run only when `runRetention` is set) and a `searchReady()` probe that falls back to LIKE, rewrites span-operation and log-body search to join on `rowid`, drops all manual FTS writes from ingest/retention, and rebuilds the indexes after an `auto_vacuum` VACUUM renumbers rowids. Size-cap eviction becomes its own loop (`EVICT_MAX_SIZE_BATCHES_PER_PASS = 200`, `liveBytes()`, `selectOldestTraces`, per-trace `bytesPerTrace`) that stops only when live bytes fit. `TelemetryStoreReadonlyLive` becomes a self-reopening layer keyed on `dev:ino` of `config.otel.databasePath`, so the TUI picks up the new file after `motel reset`.
- **solves:** Delete/index maintenance against the old FTS layout scanned the whole index (486ms per 20-span export at 500k spans, blowing the 30s ingest timeout at 44GB), the size cap was only enforced against a pre-pass snapshot, and the TUI stayed pinned to the deleted DB with "disk I/O error" after a reset.
- **candidates:** `search-index-rowid` `fts5-external-content` `fts-schema-migration` `size-eviction-loop` `readonly-store-reopen`
- **labels:** `store/search-index-migration`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [notkadez](./notkadez.md)
- **port-risk:** high — own FTS schema and a startup migration inside `TelemetryStore.ts`, plus a rewritten `TelemetryStoreReadonlyLive`; must land before #6.

## 5. Only stop the daemon registered on our own URL

- **diff-id:** `f4c379b0b8` · **area:** `daemon` · **upstream check:** likely-present (52% of added lines already in upstream tree)
- **commits (1):**
  - `f89d77d77522abdf4097de42f1e56e1d8959c0d6` · 2026-10-10 · Only stop the daemon on our own port · [diff](https://github.com/msutkowski/motel/commit/f89d77d77522abdf4097de42f1e56e1d8959c0d6)
- **implements:** No env var is read directly, but identity comes from `config.baseUrl`, which `resolveConfig` builds from `config.otel.host`/`config.otel.port` (i.e. `MOTEL_OTEL_HOST`/`MOTEL_OTEL_PORT`, #1). `src/daemon.ts:createDaemonManager` filters `listAliveEntries()` with `entry.url === config.baseUrl` inside `readRegistryEntry`, so `pickByWorkdir` can no longer hand `stop`/`status` a daemon bound to a different port in the same workdir, and the now-redundant URL check is deleted from `getStatusFromRegistry`. `src/daemon.test.ts` gains "stop leaves a daemon registered on another port alone".
- **solves:** A daemon started on another port from the same workdir could be adopted and killed by `stop`, and every daemon test run killed the developer's real daemon.
- **candidates:** `daemon-port-identity` `registry-url-match` `daemon-stop-safety`
- **labels:** `daemon/wrong-instance-stop`
- **Overlap:** [`daemon-registry`](../overlaps.md#daemon-registry) — also implemented in [jyecusch](./jyecusch.md)
- **port-risk:** low — self-contained change in `src/daemon.ts` plus a test; depends on #1 for `config.baseUrl`.

## 6. Evict from 95% down to 90% of the size cap

- **diff-id:** `2b7727f86f` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `3d03f89082f25344989c9a2811d699575647f87e` · 2026-10-10 · Keep the DB under its size cap between passes · [diff](https://github.com/msutkowski/motel/commit/3d03f89082f25344989c9a2811d699575647f87e)
- **implements:** No env var is added; the band is computed from `maxDbSizeBytes`, which comes from `MOTEL_OTEL_MAX_DB_SIZE_MB`. `src/services/TelemetryStore.ts` adds `SIZE_EVICT_START_BYTES = maxDbSizeBytes * 0.95` and `SIZE_EVICT_STOP_BYTES = maxDbSizeBytes * 0.9` and makes the size loop start only above 95%, batch-size from `(live - STOP)`, and keep going until live bytes reach the 90% target (`retention.test.ts` expectations updated).
- **solves:** A full minute of ingest (~28MB observed) between 60s passes pushed live data back over the cap, so the database sat at or above `MOTEL_OTEL_MAX_DB_SIZE_MB` instead of under it.
- **candidates:** `size-eviction-hysteresis` `size-cap-hold`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md)
- **port-risk:** low — a constant block plus the size loop in `TelemetryStore.ts`; requires #4's `liveBytes()`/`selectOldestTraces`/`bytesPerTrace` structure.

## 7. Rebuild trace summaries in a single transaction

- **diff-id:** `23572d88d4` · **area:** `store` · **upstream check:** gap (11% of added lines already in upstream tree)
- **commits (1):**
  - `0e2ed659f70e065631a8ed19824b369716c84175` · 2026-10-10 · Rebuild trace summaries in one transaction · [diff](https://github.com/msutkowski/motel/commit/0e2ed659f70e065631a8ed19824b369716c84175)
- **implements:** No env var involved; it edits `reconcileTraceSummaries` in `src/services/TelemetryStore.ts` so the startup `DELETE FROM trace_summaries` and `rebuildTraceSummaries.run()` execute inside one `db.transaction(...).immediate()` (lock-error skip behaviour unchanged), with `src/traceSummaries.test.ts` covering it.
- **solves:** The two-step startup rebuild exposed an empty `trace_summaries` table to readers, so the TUI briefly showed no traces on every daemon start and a failed refill left the table empty.
- **candidates:** `trace-summary-rebuild` `startup-transaction`
- **labels:** `store/search-index-migration`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [notkadez](./notkadez.md)
- **port-risk:** low — self-contained 6-line change in `TelemetryStore.ts` plus a new test.
