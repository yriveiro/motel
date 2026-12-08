# endalk200/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/endalk200/motel
- created 2026-06-03 · last push 2026-06-03
- unique commits vs upstream `3118621`: **2**
- changes to port: **2** · removed from the working catalog: **0**
- areas: `store`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Normalize log severity casing across store queries and web badges

- **diff-id:** `f2a948f418` · **area:** `store` · **upstream check:** likely-present (50% of added lines already in upstream tree)
- **commits (1):**
  - `170809b32592d317e15e5e947606b8acada91cb3` · 2026-06-03 · fix: normalize log severity casing · [diff](https://github.com/endalk200/motel/commit/170809b32592d317e15e5e947606b8acada91cb3)
- **implements:** In `src/services/TelemetryStore.ts` the log search severity clause becomes `severity_text = ? COLLATE NOCASE` (param still uppercased via `input.severity.toUpperCase()`), the in-memory `logStats` severity grouping maps `log.severityText.toUpperCase()`, the SQL `logStats` group expression becomes `UPPER(severity_text)`, and the log facets severity branch selects `UPPER(severity_text) AS value` grouped by that alias. In `web/src/components/shared.tsx` `SeverityBadge` uppercases the incoming value once into `normalizedSeverity` and uses it for both the `SEVERITY_STYLES` lookup and the rendered label. `src/telemetry.test.ts` changes the seeded log record to `severityText: "Info"` and adds the test "filters logs by stored severity casing case-insensitively" asserting the returned `severityText` stays `"Info"`.
- **solves:** OTLP severity text arrives with provider-specific casing (`Info`) while the API filter, stats grouping, facet list, and web filter pills all use uppercase (`INFO`), so severity filters dropped visible rows, stats/facets split the same level into multiple buckets, and badges fell through to the unknown gray style even for known levels.
- **candidates:** `log-severity-casing` `severity-filter-nocase` `log-facets-uppercase` `severity-badge-normalization`
- **labels:** `ui/severity-casing`
- **Overlap:** [`log-severity`](../overlaps.md#log-severity) — also implemented in [phall1](./phall1.md)
- **port-risk:** low — self-contained edits in `src/services/TelemetryStore.ts` (`searchLogs` params, both `logStats` group paths, the log facets query) plus `web/src/components/shared.tsx` and one test case; only collides if `logStats` or the facet SQL has been restructured.

## 2. Rework web trace/log detail views into an expandable log table and bottom span inspector

- **diff-id:** `daee0077f8` · **area:** `web` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (1):**
  - `bf426b54a019cf203eca04f46fb871a369c70fcd` · 2026-06-03 · feat(web): overhaul trace and log detail views · [diff](https://github.com/endalk200/motel/commit/bf426b54a019cf203eca04f46fb871a369c70fcd)
- **implements:** Adds `web/src/components/LogTable.tsx` — a shared table with a `LogRecord` interface (id, timestamp, serviceName, severityText, body, traceId, spanId, scopeName, attributes), a `traceScoped` flag that hides the Service column, controlled/uncontrolled expansion via `expandedId`/`initialExpandedId`/`onExpandedIdChange`, and a `LogDetail` sub-row (Context dl with Log ID/Scope/Trace/Span plus an "Open in trace" `Link` to `/trace/<id>?span=<spanId>`, and an attributes dl). `LogsPage.tsx` drops its inline table and renders `<LogTable logs={logs} className="h-full" />` via a renamed `LogsResult` component. `TraceDetailPage.tsx` adds `useSearchParams()`-backed state for `span`, `tab`, and `log` query params (`selectSpan`, `selectTab`, `openLogDetail`, `closeLogDetail`, all `setSearchParams(..., { replace: true })`) wired through effects, and routes the trace logs tab through `LogTable` with `traceScoped`. `SpanDetail.tsx` changes `SpanDetailPanel` from a fixed 440px right rail (`w-[440px] min-w-80 border-l`) to a bottom inspector (`max-h-[46vh] min-h-64 border-t ... shadow-[0_-24px_80px_...]`) laid out as a responsive 3-column grid (Overview / Attributes / Events+Logs), moves service/status/duration/kind/log-count/event-count into header badges, and takes a new `onOpenLog` callback so each span log renders as a clickable button. `Waterfall.tsx` replaces the fixed `LABEL_WIDTH = 440` with `MIN_LABEL_WIDTH = 260` / `MAX_LABEL_WIDTH = 440` and a `labelWidth` derived from a `ResizeObserver`-tracked container width (`Math.max(MIN, Math.min(MAX, containerWidth * 0.46))`), used by the wheel handler, drag-pan, gridlines, and row label columns.
- **solves:** In the old web UI the log body itself was the trace link, so inspecting a log and jumping to its trace could not be told apart, trace detail competed with a narrow fixed side rail for horizontal waterfall space, and selected span/tab/log state was lost on reload or deep link. This makes log inspection expandable in place with an explicit "Open in trace" action, makes span/tab/log selection URL-backed and reloadable, and gives the waterfall a responsive label column with span detail in a bottom inspector that keeps overview, attributes, events, and correlated logs visible.
- **candidates:** `expandable-log-table` `trace-detail-url-state` `span-bottom-inspector` `responsive-waterfall-label` `log-deep-link`
- **labels:** `ui/detail-layout`
- **port-risk:** medium — rewrites `web/src/components/SpanDetail.tsx` and the body layout of `web/src/pages/TraceDetailPage.tsx`, edits `web/src/components/Waterfall.tsx` layout constants and `web/src/pages/LogsPage.tsx`, and adds `web/src/components/LogTable.tsx`; any other change to those four files (e.g. the fork's preceding Waterfall/react-hooks edits) conflicts textually. It depends on the pre-existing `@motel/domain` `TraceSpanItem` type, which upstream already has.
