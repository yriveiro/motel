# aryasaatvik — arya-query-search

input-commits: 11
logical-changes: 4
sha-check: 11/11

## 1. List services with an index skip-scan

diff-id: 2a7bd000b1
area: query
commits:
- `f756be90a0c0576649c5fafa4b865d2e5a25adf0` · 2026-10-31 · fix(query): list services with an index skip-scan
- `9dc681312016b4544ee87675bf4471769ed0a4fc` · 2026-10-31 · fix(query): list services with an index skip-scan (#35)
implements: Adds `listServicesSql(hasRetention)` in `src/services/TelemetryStore.ts`: two `WITH RECURSIVE` CTEs (`span_services`, `log_services`) walk distinct `service_name` values upward with `MIN(service_name)`, and each candidate is kept only if an `EXISTS` probe hits `spans INDEXED BY idx_spans_service_time` / `logs INDEXED BY idx_logs_service_time` with `start_time_ms`/`timestamp_ms >= ?`. Because `INDEXED BY` cannot name a view, the probes re-apply the `retention_traces` / `retention_logs` `NOT EXISTS` filters inline, replacing the old `SELECT service_name FROM retained_spans … UNION … retained_logs` scan in `listServices`. Tests assert log-only activity is listed, stale-only is not, and an `EXPLAIN QUERY PLAN` shows the two index seeks and no `SCAN spans|logs`.
solves: `listServices` read every span and log row in the lookback window through the retention views — 5 s+ on a 4.3 GB store — so `/api/services` and the TUI 5 s auto-refresh blew `QUERY_DEADLINE` through Motel's single serial query lane, delaying every queued search.
overlap-candidates: service-list-skip-scan, query-bounding, serial-query-lane, sqlite-query-plan, retention-views
port-risk: medium — rewrites `listServices` in `src/services/TelemetryStore.ts` and hard-codes the existing `idx_spans_service_time` / `idx_logs_service_time` index names and retention table names, so it collides with any other TelemetryStore service-discovery or schema change.

## 2. Keep the query process warm on caller aborts

diff-id: c9116d8840
area: query
commits:
- `d50de2a066a09f5b50249e0a2a9e3368c3a0df7a` · 2026-10-31 · fix(query): keep the query process warm on caller aborts
- `5c5d7beb4981e197d899d456a24b98cd2c855ec8` · 2026-10-31 · test(query): cover aborts during query process startup (greptile)
- `88612b3cdfba9942ae4133e252a341dd632b2b56` · 2026-10-31 · fix(query): keep the query process warm on caller aborts (#37)
implements: Adds an `abandoned` flag to `Pending` in `src/services/queryScheduler.ts`. `QueryScheduler.cancel` now, for the active entry and any error other than `QueryDeadlineExceeded` while not closed, rejects the caller immediately and marks the entry abandoned instead of SIGKILLing the worker; the dispatch loop returns early after `generation.ready` when `entry.abandoned` is set, so the query keeps its admission slot and deadline and only a deadline overrun retires the process. `queryScheduler.test.ts` gains a `medium`/`pid` worker method, a test that an abort releases the caller in <100 ms while the reader stays held until the deadline, a warm-pid reuse test, and a slow-start worker test proving an abort during startup is never dispatched yet the process stays warm. The `(greptile)` commit is the startup-abort test, folded into #37.
solves: Any caller abort (client disconnect, short client timeout) SIGKILLed the sole readonly query process, so the next request paid a cold respawn that could itself outlast a short timeout — a self-sustaining cascade where every following search timed out and 3 s/5 s requests dominated the daemon.
overlap-candidates: query-process-lifecycle, query-deadline, caller-abort, query-scheduler, worker-respawn
port-risk: low — self-contained in `src/services/queryScheduler.ts` plus its own test file; no store, HTTP, or schema coupling.

## 3. Bound log-service and attribute-key facet cost

diff-id: 2f1fd7e486
area: query
commits:
- `561364e815746455f3b70bc2a575b7217488429f` · 2026-10-31 · fix(query): bound log service and attribute-key facet cost
- `1ff452fae66cee91ec7a159aa855996a64df867d` · 2026-10-31 · fix(query): read log facet totals and hidden rows in one statement (greptile)
- `0e92a564f9ad8643cffc57aa67b4a993a6b93795` · 2026-10-31 · fix(query): bound log service and attribute-key facet cost (#38)
implements: In `listFacets` (`src/services/TelemetryStore.ts`) the `logs`/`service` branch now counts `FROM logs INDEXED BY idx_logs_service_time GROUP BY service_name` and, after the `(greptile)` follow-up, subtracts eviction-hidden rows in the same statement via `LEFT JOIN (… retention_traces/retention_logs …) AS hidden`, filtering `total.count - COALESCE(hidden.count,0) > 0` and applying `LIMIT` at SQL level. The `traces`/`attribute_keys` branch wraps the trace pre-filter in `ORDER BY started_at_ms DESC, trace_id DESC LIMIT ${ATTRIBUTE_KEY_SAMPLE_TRACES}` with a new `ATTRIBUTE_KEY_SAMPLE_TRACES = 500` constant, so key ranking runs over the newest 500 in-window traces. New tests cover eviction-adjusted counts and the 500-trace sampling boundary.
solves: The log service facet read every log row in the window (5.2 s) and the attribute-key picker aggregated every span attribute on every in-window trace (9.8 s warm, 43 s cold) on a 4.3 GB store; either one held the serial query lane past its deadline.
overlap-candidates: facet-bounding, attribute-key-facet, log-service-facet, eviction-visibility, query-bounding
port-risk: medium — edits both `listFacets` branches in `src/services/TelemetryStore.ts` and depends on `idx_logs_service_time` plus the `retention_traces`/`retention_logs` tables; collides with any facet or retention work, and the 500-trace cap is a deliberate semantics change (keys only on older traces disappear from the picker).

## 4. Add a partial index for AI-call span queries

diff-id: 920ab26cb3
area: store
commits:
- `237ec7722c1f600da78ac26f6b966771f6b0c36d` · 2026-10-31 · fix(query): index AI spans for AI-call queries
- `21f7996cd9ab937e5bb3de61e1239a12e5462edb` · 2026-10-31 · fix(query): let trace-scoped AI queries use the trace index (greptile)
- `0afcd97e2e5ce127a9df7175ca22959595a0c491` · 2026-10-31 · fix(query): index AI spans for AI-call queries (#40)
implements: Writer startup in `makeTelemetryStoreEffect` creates `idx_spans_ai_time ON spans(start_time_ms DESC) WHERE operation_name LIKE 'ai.%'`; a reader that opens a store whose writer predates it detects the index in `sqlite_master` (`hasAiIndex`) and keeps the unindexed `retained_spans` source. `buildAiWhereClauses` now returns `{source, clauses, params}` and selects `spans AS s INDEXED BY idx_spans_ai_time` plus an inline `retention_traces` `NOT EXISTS` only when the index exists and the query is not trace-scoped (the `(greptile)` commit added that `!input.traceId` routing so trace lookups keep `idx_spans_trace_time`); `searchAiCalls` and both `aiCallStats` shapes consume the returned source. Tests check the index DDL, run a readonly reader on a `VACUUM INTO` copy with the index dropped to prove the fallback path, and assert trace-scoped results match the full search.
solves: AI-call search and stats filtered on `operation_name LIKE 'ai.%'`, which no index covered, so each call read every span in the lookback window — 6 s returning nothing on a 4.3 GB store — holding the serial query lane long enough to delay or time out queued searches.
overlap-candidates: ai-call-index, partial-index, schema-migration, ai-call-search, sqlite-index, query-plan
port-risk: high — a schema migration at writer startup in `src/services/TelemetryStore.ts` plus a rewrite of `buildAiWhereClauses` consumed by `searchAiCalls` and both `aiCallStats` branches; first start on a large store holds the write lock while building the index and ingest waits on its 15 s busy timeout.

STATUS: DONE
VERIFIED: sha-check 11/11
OUTCOME: 4 logical changes cataloged (3 PR groups of fork-fix + greptile follow-up + squash-merge, 1 two-commit rebase pair)
