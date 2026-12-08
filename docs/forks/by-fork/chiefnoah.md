# chiefnoah/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/chiefnoah/motel
- created 2026-04-19 · last push 2026-04-19
- unique commits vs upstream `3118621`: **2**
- changes to port: **1** · removed from the working catalog: **1**
- areas: `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Persist an empty OTLP parent span id as NULL

- **diff-id:** `54ef730991` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `57244c97176953362287924bdb747e3b714c497a` · 2026-04-19 · Fix missing parent span errors · [diff](https://github.com/chiefnoah/motel/commit/57244c97176953362287924bdb747e3b714c497a)
- **implements:** One-line change in the `ingestTraces` transaction inside `makeTelemetryStoreLayer` in `src/services/TelemetryStore.ts`: the `insertSpan.run(...)` argument `span.parentSpanId ?? null` becomes `span.parentSpanId || null`, so a falsy (empty-string) `parentSpanId` is written to `spans.parent_span_id` as SQL `NULL` instead of `''`.
- **solves:** `buildTrace` in the same file treats every non-null `parentSpanId` missing from the trace's `spanIds` set as a dangling reference and synthesises an error-status `[missing parent …]` span plus a `missing span  (1 child)` trace warning, inflating `errorCount` and `spanCount`; exporters that emit root spans with `parentSpanId: ""` rather than omitting it hit that path on every root span. Writing NULL restores the correct root detection (`rootSpan` lookup and `orderTraceSpans`). Note the fix only covers falsy ids, not all-zero hex ids.
- **candidates:** `missing-parent-span` `synthetic-parent-span` `otlp-id-normalization` `trace-tree-build`
- **labels:** `query/missing-parent`
- **port-risk:** low — one line in `src/services/TelemetryStore.ts`, but upstream v0.2.8 routes ids through `normalizeOtlpBinaryId` (which returns `null` for falsy values) before the insert, so the line no longer matches verbatim and the behaviour is largely already present upstream.

<!-- removed-start -->
## Removed from the working catalog

Not port work: already in the base tree `3118621`, superseded by it, or dropped by request. Each row keeps its SHA and links to the evidence.

| sha | change | why removed |
| --- | --- | --- |
| `b5c0029be0` | Keep the ingest worker pool alive for the whole service lifetime | base keeps the worker for the service lifetime |

<!-- removed-end -->
