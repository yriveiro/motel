# chiefnoah — chiefnoah

input-commits: 2
logical-changes: 2
sha-check: 2/2

## 1. Keep the ingest worker pool alive for the whole service lifetime

diff-id: 3a61e9774e
area: ingest
commits:
- `b5c0029be0b2aaee823ef8cba8b6f5bbf00bafe3` · 2026-04-19 · Fix AsyncIngest worker scope closing prematurely
implements: Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts`: allocates its own `Scope.make()`, ties that scope to the layer scope with `Scope.addFinalizer(outerScope, Scope.close(workerScope, ...))`, builds the `WorkerProtocol` layer through `Layer.buildWithScope(WorkerProtocol, workerScope)`, and hands the resulting context to `RpcClient.make(IngestRpcs)` in place of `Effect.provide(WorkerProtocol)`. The `Effect.cached` lazy-client and `withScope` helper are kept, with `withScope` now injecting the outer scope.
solves: `POST /v1/traces` and `POST /v1/logs` returned 503 with `InterruptError: All fibers interrupted` because `Effect.provide(WorkerProtocol)` built the worker pool in a temporary scope that closed as soon as the client was constructed, finalizing the pool before any RPC could run (fork issue #5).
overlap-candidates: async-ingest-scope, worker-pool-lifetime, otlp-ingest-503, lazy-rpc-client
port-risk: high — collides with `src/services/AsyncIngest.ts`; upstream v0.2.8 already rewrote `AsyncIngestLive` to build `WorkerProtocol` in a `Scope.fork(scope, "sequential")` child scope with `Effect.cachedInvalidateWithTTL` and an eager warm-up, so the defect this commit fixes is already absent upstream and the patch will not apply.

## 2. Persist an empty OTLP parent span id as NULL

diff-id: 54ef730991
area: store
commits:
- `57244c97176953362287924bdb747e3b714c497a` · 2026-04-19 · Fix missing parent span errors
implements: One-line change in the `ingestTraces` transaction inside `makeTelemetryStoreLayer` in `src/services/TelemetryStore.ts`: the `insertSpan.run(...)` argument `span.parentSpanId ?? null` becomes `span.parentSpanId || null`, so a falsy (empty-string) `parentSpanId` is written to `spans.parent_span_id` as SQL `NULL` instead of `''`.
solves: `buildTrace` in the same file treats every non-null `parentSpanId` missing from the trace's `spanIds` set as a dangling reference and synthesises an error-status `[missing parent …]` span plus a `missing span  (1 child)` trace warning, inflating `errorCount` and `spanCount`; exporters that emit root spans with `parentSpanId: ""` rather than omitting it hit that path on every root span. Writing NULL restores the correct root detection (`rootSpan` lookup and `orderTraceSpans`). Note the fix only covers falsy ids, not all-zero hex ids.
overlap-candidates: missing-parent-span, synthetic-parent-span, otlp-id-normalization, trace-tree-build
port-risk: low — one line in `src/services/TelemetryStore.ts`, but upstream v0.2.8 routes ids through `normalizeOtlpBinaryId` (which returns `null` for falsy values) before the insert, so the line no longer matches verbatim and the behaviour is largely already present upstream.

STATUS: DONE
VERIFIED: sha-check 2/2
OUTCOME: 2 logical changes cataloged
