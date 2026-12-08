# notkadez/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/notkadez/motel
- created 2026-05-15 · last push 2026-05-19
- unique commits vs upstream `3118621`: **14**
- logical changes: **10**
- areas: `deps`, `docs`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Port Effect 4.0.0-beta.66 service-tag access

- **diff-id:** `6c1f2af65d` · **area:** `deps` · **upstream check:** likely-present (51% of added lines already in upstream tree)
- **commits (1):**
  - `00e107acfa774968603e13abf7011d78c52153f3` · 2026-05-15 · fix(effect): support beta 66 service access · [diff](https://github.com/notkadez/motel/commit/00e107acfa774968603e13abf7011d78c52153f3)
- **implements:** Bumps `effect`, `@effect/atom-react` and `@effect/opentelemetry` from `^4.0.0-beta.49` and `@effect/platform-bun` from `^4.0.0-beta.50` to exact `4.0.0-beta.66` in `package.json`, `web/package.json` and the corresponding `bun.lock` entries (the `@effect/opentelemetry` lock entry also gains `@opentelemetry/api-logs` as an optional peer). Then replaces 73 `Effect.flatMap(Tag.asEffect(), f)` call sites with `Effect.flatMap(Tag, f)` — `Tag` itself is the Effect in beta.66 — across `src/cli.ts`, `src/localServer.ts` (`withStore`/`withTraceQuery`/`withLogQuery`, the OTLP ingest handlers), `src/ui/loaders.ts`, `src/ui/aiState.ts`, `src/telemetry.test.ts`, `src/ui/{traceSortNav,waterfallNav}.repro.seed.ts` and `scripts/bench-{ingest-logs,ingest-traces,search-spans}.ts`.
- **solves:** Upstream was pinned to `beta.49`/`beta.50`; beta.66 removed the `Service.asEffect()` accessor, so the tree no longer typechecked or ran against current Effect betas. Porting this is the prerequisite for any other Effect-era change from this fork.
- **candidates:** `effect-upgrade` `effect-service-access` `dependency-pinning`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** high — rewrites `bun.lock`, `package.json`, `web/package.json` and touches every host of a service tag (`src/cli.ts`, `src/localServer.ts`, `src/telemetry.test.ts`, `src/ui/loaders.ts`, `src/ui/aiState.ts`); it only compiles together with the exact beta.66 bump, so it collides with any other dependency change and with `yriveiro/motel`'s current Effect pin.

## 2. Document the AI text-search key alias and pin it with a test

- **diff-id:** `e4882042f4` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `2773e6ee16e744f745d1e6096f9569d69b95cd05` · 2026-05-18 · docs(domain): clarify AI text search keys · [diff](https://github.com/notkadez/motel/commit/2773e6ee16e744f745d1e6096f9569d69b95cd05)
  - `2d90a5d9a8fad26cade37a26c273ee88d5d772cd` · 2026-05-18 · docs(domain): clarify AI text search keys · [diff](https://github.com/notkadez/motel/commit/2d90a5d9a8fad26cade37a26c273ee88d5d772cd)
- **implements:** Rewrites two doc comments in `src/domain.ts` — `AI_FTS_KEYS` is now described as the single source of truth for AI content indexing, AI-span detection and text-search fallback predicates (and as the input to the search-index version), and `AI_TEXT_SEARCH_KEYS` is described as a public compatibility alias for package consumers rather than a second key list — and adds a `describe("AI text search keys")` case to `src/domain.test.ts` asserting `expect(AI_TEXT_SEARCH_KEYS).toBe(AI_FTS_KEYS)`. No executable code changes: the alias binding `export const AI_TEXT_SEARCH_KEYS = AI_FTS_KEYS` already existed on the base.
- **solves:** The old comments claimed FTS indexing came from SQL triggers and that removing a key left orphan FTS rows, and left it ambiguous which list a consumer should import. This states the canonical list and locks the alias identity so a future edit cannot silently fork the two names.
- **candidates:** `ai-text-search-keys` `ai-fts-keys-alias` `domain-docs`
- **labels:** `docs`
- **Overlap:** [`ai-call-index`](../overlaps.md#ai-call-index) — also implemented in [aryasaatvik](./aryasaatvik.md)
- **port-risk:** low — comment-only edits in `src/domain.ts` plus one test in `src/domain.test.ts`; collides only with a rewrite of those two comments or of the `AI_FTS_KEYS` block.

## 3. Repair and version the FTS search indexes

- **diff-id:** `13a22ee251 (c1b5b79d) / 1152abeccb (fe7c610)` · **area:** `store` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (2):**
  - `c1b5b79de5b47217a2ed4e036e4210952daa117e` · 2026-05-18 · perf(telemetry): repair search indexes · [diff](https://github.com/notkadez/motel/commit/c1b5b79de5b47217a2ed4e036e4210952daa117e)
  - `fe7c61092b1fe235d68e87c068989480b978bb1a` · 2026-05-18 · perf(telemetry): repair search indexes · [diff](https://github.com/notkadez/motel/commit/fe7c61092b1fe235d68e87c068989480b978bb1a)
- **implements:** Rewrites `src/services/TelemetryStore.ts` (+893/−254) and adds `src/services/searchIndexRepairWorker.ts`. New `telemetry_store_meta(key, value)` table stores per-index version markers (`spanOperation` → `rowid-v1`, `aiText` → `keys:<AI_FTS_KEYS joined>`, `logBody` → `rowid-v1`) with `readMetaValue`/`writeMetaValue`/`hasCurrentSearchIndex`; new `span_operation_index(trace_id, span_id, fts_rowid)` side table (unique index on `fts_rowid`) replaces the old `DELETE FROM span_operation_fts WHERE …` scan, and `updateSpanOperationSearchMany` now resolves rowids, deletes FTS rows by rowid and reinserts with `MAX(rowid)+1`. `createAiTextSearchIndexSchema` drops the `span_attr_fts_ai/ad/au` triggers and the `span_attr_fts_index(rowid)` side table is maintained by batched ingest statements (`deleteSpanAttributeFtsRowsBySpanKeys`, `insertSpanAttributeFtsRowsBySpanKeys`, 400-row batches, guarded by `hasAiAttributeRows`). It exports `repairTelemetrySearchIndexes(db)` (`rebuildSpanOperationSearchIndex`, `rebuildAiTextSearchIndex`, `rebuildLogBodySearchIndex`, each a no-op when the marker is current and otherwise a transactional DELETE+INSERT…SELECT from `spans`/`span_attributes`/`logs`). `createSearchIndexReadiness` gates every query path: `buildSpanOperationTraceFilter`, `buildSpanOperationJoinFilter` (with `LIMIT -1` to stop SQLite flattening the FTS subquery), `buildAiTextTraceFilter`, `buildAiTextSpanFilter` and the log-body branch emit `MATCH` only when the tables exist and the marker is current, else `LIKE` — replacing the `hasFts`/`hasAttrFts` booleans. Startup creates schemas, repairs synchronously only when the DB has no source rows, and otherwise spawns the Bun `Worker` for `searchIndexRepairWorker.ts` (1s settle, `PRAGMA busy_timeout = 15000`, file from `config.otel.databasePath`) and refreshes the markers on its `done` message; the old forked `backfillAttrFts` effect is deleted. `ingestTraces` now dedupes span writes in `spanWritesByKey` keyed `traceId\u0000spanId` before opening the transaction, and adds `deleteSpanAttributesMany`/`insertSpanAttributeRowsMany` batch-cached statements.
- **solves:** A stale or partially built FTS index silently returned empty search results with no way to rebuild it, index shapes changed between versions without invalidating old rows, the span-attribute triggers ran a key-list `WHEN` guard on every attribute insert (~60 per span), FTS deletes scanned by `trace_id`/`span_id` predicates, and a large rebuild on open blocked the daemon/API event loop. This makes index currency an explicit, self-healing invariant with query-time LIKE fallback while the repair runs.
- **candidates:** `fts-index-versioning` `search-index-repair` `search-index-worker` `fts-trigger-removal` `ingest-batching` `query-fallback` `ai-fts-keys`
- **labels:** `store/search-index-repair`
- **Overlap:** [`fts-search-index`](../overlaps.md#fts-search-index) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [msutkowski](./msutkowski.md)
- **port-risk:** high — a 1147-line rewrite of `src/services/TelemetryStore.ts` that every other fork touching the store collides with; the `aiText` marker is derived from `AI_FTS_KEYS`, so it must land with entry 2's canonical-list comment context, and the new `src/services/searchIndexRepairWorker.ts` depends on Bun `Worker` + `config.otel.databasePath` being importable from the store.

## 4. Drop the redundant span-attribute (trace_id, span_id) index

- **diff-id:** `9cc64f2a3a` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `e7961d435b5b91cb9e0c54dfaf23175f42cb5752` · 2026-05-18 · perf(telemetry): drop span attribute lookup index · [diff](https://github.com/notkadez/motel/commit/e7961d435b5b91cb9e0c54dfaf23175f42cb5752)
  - `fefc531b0f8c42f969f4fea5d406d75d4cb18451` · 2026-05-18 · perf(telemetry): drop span attribute lookup index · [diff](https://github.com/notkadez/motel/commit/fefc531b0f8c42f969f4fea5d406d75d4cb18451)
- **implements:** In the writer schema exec in `src/services/TelemetryStore.ts`, replaces `CREATE INDEX IF NOT EXISTS idx_span_attributes_trace_span ON span_attributes(trace_id, span_id)` with `DROP INDEX IF EXISTS idx_span_attributes_trace_span`, so existing databases lose the index on next writer open.
- **solves:** `span_attributes` already has `PRIMARY KEY (trace_id, span_id, key)`, whose btree serves any `(trace_id, span_id)` prefix lookup, so the extra index only duplicated storage and added a second write per attribute row on every ingest; dropping it removes that ingest cost and the on-disk footprint.
- **candidates:** `span-attribute-index` `index-footprint` `ingest-write-cost`
- **labels:** `store/attribute-index`
- **Overlap:** [`attribute-index`](../overlaps.md#attribute-index) — also implemented in [aryasaatvik](./aryasaatvik.md)
- **port-risk:** low — one line inside the `db.exec` schema block of `src/services/TelemetryStore.ts`; self-contained, though that block is rewritten wholesale by entry 3's lineage and any store schema change must keep the `DROP` ordering after the table creation.

## 5. Drop the redundant log-attribute (log_id) index

- **diff-id:** `cd6620aff3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `54d96264bc66004114cb288e481d0e4c433b3778` · 2026-05-18 · perf(telemetry): drop log attribute lookup index · [diff](https://github.com/notkadez/motel/commit/54d96264bc66004114cb288e481d0e4c433b3778)
  - `288ece960a90143e559037304c61c5db8256defe` · 2026-05-18 · perf(telemetry): drop log attribute lookup index · [diff](https://github.com/notkadez/motel/commit/288ece960a90143e559037304c61c5db8256defe)
- **implements:** In the same writer schema exec in `src/services/TelemetryStore.ts`, replaces `CREATE INDEX IF NOT EXISTS idx_log_attributes_log_id ON log_attributes(log_id)` with `DROP INDEX IF EXISTS idx_log_attributes_log_id`, so existing databases drop the index on next writer open.
- **solves:** `log_attributes` has `PRIMARY KEY (log_id, key)`, whose btree already covers `log_id`-only lookups (retention deletes and `listTraceLogs`/`getLog` attribute fetches), so the separate index was pure write amplification on log ingest; dropping it removes that cost.
- **candidates:** `log-attribute-index` `index-footprint` `ingest-write-cost`
- **labels:** `store/attribute-index`
- **Overlap:** [`attribute-index`](../overlaps.md#attribute-index) — also implemented in [aryasaatvik](./aryasaatvik.md)
- **port-risk:** low — one line in the `src/services/TelemetryStore.ts` schema block, adjacent to entry 4's line; self-contained, same schema-block caveat.

## 6. Merge origin/main (beta-66) into ai-search-key-alias-main

- **diff-id:** `EMPTY` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `a34213fdfb728d6aadab273b5c07840f20aa0896` · 2026-05-18 · Merge remote-tracking branch 'origin/main' into kayden/ai-search-key-alias-main · [diff](https://github.com/notkadez/motel/commit/a34213fdfb728d6aadab273b5c07840f20aa0896)
- **implements:** Two-parent merge of `00e107ac` (branch `origin/main`, entry 1) into `2d90a5d` (branch `kayden/ai-search-key-alias-main`, entry 2). Carries no diff of its own: `git show` emits no patch, and its first-parent diff `2d90a5d..a34213f` has patch-id `6c1f2af65d…` — exactly entry 1.
- **solves:** Nothing on its own; it is where the beta-66 bump entered the fork's AI-search line so entries 3-5 could build on it.
- **candidates:** `effect-upgrade` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entry 1 directly.

## 7. Merge ai-search-key-alias-main into search-index-repair-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** likely-present (100% of added lines already in upstream tree)
- **commits (1):**
  - `e93644350fe98da5d8aecc47bfa2c00448cb5ec1` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/ai-search-key-alias-main' into kayden/search-index-repair-main · [diff](https://github.com/notkadez/motel/commit/e93644350fe98da5d8aecc47bfa2c00448cb5ec1)
- **implements:** Two-parent merge of `a34213f` (branch `kayden/ai-search-key-alias-main`, entries 1-2) into `fe7c610` (branch `kayden/search-index-repair-main`, entry 3). No patch of its own; first-parent diff `fe7c610..e936443` has patch-id `6c1f2af65d…` (entry 1), meaning the repair branch already carried entry 2's domain text and only gained the beta-66 delta.
- **solves:** Nothing on its own; it aligns the search-index-repair branch with the beta-66 API before the index drops stack on top.
- **candidates:** `effect-upgrade` `search-index-repair` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-3.

## 8. Merge search-index-repair-main into drop-span-attribute-index-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e84a3e767786ab2b06d7496903633ff8a9ab8d48` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/search-index-repair-main' into kayden/drop-span-attribute-index-main · [diff](https://github.com/notkadez/motel/commit/e84a3e767786ab2b06d7496903633ff8a9ab8d48)
- **implements:** Two-parent merge of `e936443` (branch `kayden/search-index-repair-main`, entries 1-3) into `fefc531` (branch `kayden/drop-span-attribute-index-main`, entry 4). No patch of its own; first-parent diff `fefc531..e84a3e7` has patch-id `6c1f2af65d…` (entry 1), so the span-index drop already sat on entry 3 and only the beta-66 delta was integrated.
- **solves:** Nothing on its own; it makes the span-index drop a descendant of the index-repair change.
- **candidates:** `effect-upgrade` `span-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-4.

## 9. Merge drop-span branch into kayden/drop-log-attribute-index-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `86b9f47741c6cded6be5b740bf5f0f632e011e14` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/drop-span-attribute-index-main' into kayden/drop-log-attribute-index-main · [diff](https://github.com/notkadez/motel/commit/86b9f47741c6cded6be5b740bf5f0f632e011e14)
- **implements:** Two-parent merge of `e84a3e7` (branch `kayden/drop-span-attribute-index-main`, entries 1-4) into `288ece9` (branch `kayden/drop-log-attribute-index-main`, entry 5). No patch of its own; first-parent diff `288ece9..86b9f47` has patch-id `6c1f2af65d…` (entry 1).
- **solves:** Nothing on its own; it makes the log-index drop a descendant of the span-index drop, which is the lineage the PR #8 merge then lands.
- **candidates:** `effect-upgrade` `log-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-5.

## 10. Merge PR #8 (drop log attribute index) onto the fork mainline

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9295a9c6c370e9197dff671b4d3db0499f7e2551` · 2026-05-18 · perf(telemetry): drop log attribute lookup index (#8) · [diff](https://github.com/notkadez/motel/commit/9295a9c6c370e9197dff671b4d3db0499f7e2551)
- **implements:** Two-parent PR merge: first parent `e84a3e7` (entries 1-4), second parent `86b9f47` (branch `kayden/drop-log-attribute-index-main`, entry 5). Its tree is identical to the second parent's, `git show` emits no patch, and its first-parent diff `e84a3e7..9295a9c` has patch-id `cd6620aff3…` — exactly entry 5. The subject carries the backported change's message because GitHub labeled the merge after PR #8.
- **solves:** Nothing on its own; it is the integration point where the drop-log-attribute-index change joins the effect-66 + index-repair + drop-span lineage.
- **candidates:** `log-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entry 5 directly.

