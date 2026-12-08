# phall1/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/phall1/motel
- created 2026-04-22 · last push 2026-06-03
- unique commits vs upstream `3118621`: **7**
- changes to port: **5** · removed from the working catalog: **2**
- areas: `ingest`, `platform`, `search`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Return typed HTTP statuses on OTLP ingest failures

- **diff-id:** `77561b3f5b` · **area:** `ingest` · **upstream check:** gap (1% of added lines already in upstream tree)
- **commits (1):**
  - `77a674e6d54b56ed41d4d31fc5623ea8fde1f602` · 2026-04-22 · Return typed HTTP statuses on OTLP ingest errors · [diff](https://github.com/phall1/motel/commit/77a674e6d54b56ed41d4d31fc5623ea8fde1f602)
- **implements:** Adds `src/otlpIngestResponse.ts` with `classifyContentType`, `isJsonParseError`, `classifyIngestError` and `respondOtlpIngest` (plus `src/otlpIngestResponse.test.ts`). `src/localServer.ts`'s `ingestTraces` / `ingestLogs` `handleRaw` branches now call `respondOtlpIngest(request, ingest)` instead of inlining `request.json` + `respondRaw`, so a non-`application/json` `Content-Type` returns 415 with a hint naming `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/json`, a JSON-parse-shaped message returns 400, and everything else stays 500 with `{ error }`.
- **solves:** A caller whose SDK defaults to `application/x-protobuf` previously got an empty 500 indistinguishable from a motel crash; the response now says "wrong protocol, here is the knob" or "your body is not JSON".
- **candidates:** `ingest-status-codes` `otlp-content-type-negotiation` `ingest-error-typing`
- **labels:** `ingest/status-codes`
- **port-risk:** high — the commit is cut from v0.2.5 era `src/localServer.ts` (branch `better-500-errors-on-ingest` is 13 commits behind `3118621`); upstream handlers now go through `parseListParams`/`readOtlpBody`/`respondRaw` and already accept protobuf, so only the 415/400 classification survives and it has to be re-expressed around `readOtlpBody`.

## 2. Support OTel GenAI semconv in AI call queries

- **diff-id:** `fe780b3ff6` · **area:** `store` · **upstream check:** gap (1% of added lines already in upstream tree)
- **commits (1):**
  - `997eb27c66252e37d9a90c9f3e28b94ea5130d5c` · 2026-06-03 · feat(ai-calls): support OTel GenAI semconv alongside Vercel AI SDK · [diff](https://github.com/phall1/motel/commit/997eb27c66252e37d9a90c9f3e28b94ea5130d5c)
- **implements:** Adds `AI_FIELD_KEYS` (ordered candidate attribute keys per normalized field, `ai.*` first then `gen_ai.*` including legacy `gen_ai.usage.prompt_tokens`/`completion_tokens`), `GEN_AI_MARKER_KEYS`, `GEN_AI_OPERATION_KEY`, `GEN_AI_EXECUTE_TOOL` and `GEN_AI_TOOL_NAME_KEY` to `src/domain.ts`. In `src/services/TelemetryStore.ts` it widens the `searchAiCalls` span predicate to `(ai.% span not ai.%.do%) OR (span has a gen_ai marker AND is not an execute_tool child)`, matches `operation`/`sessionId`/`functionId`/`provider`/`model` filters across all candidate keys, resolves summary fields through `firstAttr`/`fNum` over `AI_FIELD_KEYS`, drops the `operation_name LIKE 'ai.%'` gate in `getAiCall` in favour of an `isAiCallSpan` check, counts `execute_tool` children as tool calls (name from `gen_ai.tool.name`), and rewrites `aiCallStats` attribute grouping and token aggregation as a `coalesceAttrSql` COALESCE of correlated `span_attributes` subqueries.
- **solves:** Only Vercel AI SDK spans appeared in `/api/ai/calls`, `/api/ai/stats` and the AI detail view; spans instrumented with OTel GenAI semconv (Logfire, OpenLLMetry, OTel-native SDKs) were invisible and their token/model fields read null.
- **candidates:** `gen-ai-semconv` `ai-call-convention-normalization` `ai-call-detection`
- **labels:** `query/ai-semconv`
- **Overlap:** [`ai-call-detection`](../overlaps.md#ai-call-detection) — also implemented in [julianarchila](./julianarchila.md)
- **port-risk:** high — `src/services/TelemetryStore.ts` is the fork's most-diverged file relative to upstream (which kept `AI_ATTR_MAP` at `main:src/domain.ts:121` and still filters on `operation_name LIKE 'ai.%'`), so this needs a careful re-apply rather than a cherry-pick.

## 3. Fix clipboard, ID-scoped log lookback and severity fallback

- **diff-id:** `0af84abaa8` · **area:** `platform` · **upstream check:** gap (10% of added lines already in upstream tree)
- **commits (1):**
  - `8614cc21332282e29cd5aaae70d863b3193fc19c` · 2026-06-03 · fix: Linux clipboard, ID-scoped log lookback, severity_number fallback · [diff](https://github.com/phall1/motel/commit/8614cc21332282e29cd5aaae70d863b3193fc19c)
- **implements:** Three independent fixes. (a) `src/ui/format.ts`: `copyToClipboard` walks `CLIPBOARD_BACKENDS` — `wl-copy`, `xclip -selection clipboard`, `xsel --clipboard --input`, `pbcopy`, `clip.exe` — and returns on the first exit 0, collecting per-backend stderr into the thrown error. (b) `src/localServer.ts`: new `parseOptionalLookbackMinutes` returns `undefined` when `lookback` is absent, `traceLogs`/`spanLogs` use it instead of `parseBoundedLookbackMinutes(..., LOG_DEFAULT_LOOKBACK, ...)`, and `listMeta` reports `lookback: "all"` for an unbounded window. (c) `src/otlp.ts`: adds `severityNumber` to `OtlpLogRecord` and `severityTextFromNumber` mapping 1-24 into the spec buckets TRACE/DEBUG/INFO/WARN/ERROR/FATAL; `TelemetryStore` log ingest now uses `record.severityText ?? severityTextFromNumber(record.severityNumber) ?? "INFO"`. Tests in `src/otlp.severity.test.ts`.
- **solves:** `y`/`c` copy failed on Linux, Wayland and WSL because only `pbcopy` was spawned; logs belonging to traces older than 60 minutes were silently dropped by `/api/traces/:id/logs` and `/api/spans/:id/logs`; emitters that send only `severityNumber` all collapsed to INFO.
- **candidates:** `clipboard-cross-platform` `id-scoped-log-lookback` `severity-number-fallback`
- **labels:** `ui/clipboard` `query/log-lookback` `ui/severity-casing`
- **Overlap:** [`log-severity`](../overlaps.md#log-severity) — also implemented in [endalk200](./endalk200.md)
- **port-risk:** medium — `src/ui/format.ts` and `src/otlp.ts` are still near-identical upstream, but the log handlers were refactored into `loadLogsPage(params, filters)` + `parseListParams`, so part (b) needs re-siting while (a) and (c) apply almost verbatim.

## 4. Add duration filter and sort to span search

- **diff-id:** `b8b589533f` · **area:** `search` · **upstream check:** check (36% of added lines already in upstream tree)
- **commits (1):**
  - `dbe302d29a189e45afa79c918e3d2b001c02020c` · 2026-06-03 · feat(spans): add minDurationMs filter + duration sort to span search · [diff](https://github.com/phall1/motel/commit/dbe302d29a189e45afa79c918e3d2b001c02020c)
- **implements:** Threads `minDurationMs` and `sort: "duration_desc" | "start_desc"` through `searchSpans`: `src/httpApi.ts` (query schema + OpenAPI description), `src/localServer.ts` (parse and pass), `src/mcp.ts` (`motel_search_spans` tool args), `src/motelClient.ts`, `src/services/TraceQueryService.ts` and `SpanSearch` in `src/services/TelemetryStore.ts`. The store appends `s.duration_ms >= ?` and replaces the candidate query's fixed `ORDER BY s.start_time_ms DESC` with `duration_ms DESC, start_time_ms DESC` for `duration_desc`, so the slowest spans survive the `candidateLimit` cap before slicing to `limit`. Covered by a new `src/telemetry.test.ts` case.
- **solves:** Span search was always newest-first, so `GET /api/spans/search` could not answer "the slowest spans in this trace or service" — the top-N cap could discard them entirely.
- **candidates:** `span-duration-search` `span-search-sort` `query-filters`
- **labels:** `query/span-filters`
- **port-risk:** medium — the store predicate/ORDER BY change is small, but upstream now decodes span query params through `src/httpListPolicy.ts` (`parseListParams`, `SPAN_LIST`), a file this commit predates, so the new params and their OpenAPI annotations have to move there.

## 5. Accept gzip-compressed OTLP bodies

- **diff-id:** `637ac6d17d` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `634e074e370c9c193b7086e202de3a250d4e5397` · 2026-06-03 · feat(ingest): accept gzip-compressed OTLP bodies · [diff](https://github.com/phall1/motel/commit/634e074e370c9c193b7086e202de3a250d4e5397)
- **implements:** In `src/localServer.ts`, adds `isGzipEncoding` (substring `gzip` in `Content-Encoding`) and `decodeOtlpBytes` (protobuf decoder, or `JSON.parse(new TextDecoder().decode(bytes))`), and changes `otlpRequestBody` so a gzip-encoded body is read as `arrayBuffer`, passed through `Bun.gunzipSync`, then decoded per `Content-Type`; the non-gzip path stays `request.json` / direct protobuf.
- **solves:** OTLP exporters and the OTel Collector gzip export bodies by default (Go SDK, Collector `sending_queue` configs), and those requests were rejected as unparseable.
- **candidates:** `gzip-ingest` `otlp-compression` `ingest-content-encoding`
- **labels:** `ingest/gzip`
- **Overlap:** [`ingest-http-body`](../overlaps.md#ingest-http-body) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [femitubosun](./femitubosun.md)
- **port-risk:** high — it is written against the fork's own `otlpRequestBody`/`decodeOtlpBytes` from entry 2; upstream's equivalent seam is `readOtlpBody` in `src/localServer.ts` (which has no `Content-Encoding` handling at all), so the change must be re-shaped around that function.

<!-- removed-start -->
## Removed from the working catalog

Not port work: already in the base tree `3118621`, superseded by it, or dropped by request. Each row keeps its SHA and links to the evidence.

| sha | change | why removed |
| --- | --- | --- |
| `b07e851d70` | Decode OTLP protobuf bodies on ingest | protobuf body decode and dispatch are in the base |
| `a300751b97` | Support Effect beta 66 service access | the base no longer uses beta-66 service-tag access |

<!-- removed-end -->
