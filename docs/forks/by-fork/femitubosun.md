# femitubosun/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/femitubosun/motel
- created 2026-04-18 · last push 2026-04-18
- unique commits vs upstream `3118621`: **2**
- changes to port: **1** · removed from the working catalog: **1**
- areas: `ingest`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Accept gzip-compressed OTLP ingest bodies

- **diff-id:** `e0b4986bd8` · **area:** `ingest` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (1):**
  - `9a79d602a6ddd3676cdb05da2e8a11e1ec7b437c` · 2026-04-18 · feat: allow gzip-compressed trace payloads · [diff](https://github.com/femitubosun/motel/commit/9a79d602a6ddd3676cdb05da2e8a11e1ec7b437c)
- **implements:** Adds a `parseJsonBody(request)` helper in `src/localServer.ts` that reads `request.arrayBuffer`, wraps it in a `Buffer`, and calls `gunzipSync` only when `request.headers["content-encoding"]` is exactly `"gzip"`, then `JSON.parse`s the UTF-8 result; errors are re-failed as `Failed to parse request body: …`. Both `handleRaw("ingestTraces")` and `handleRaw("ingestLogs")` swap `request.json` for `parseJsonBody(request)`. `src/daemon.test.ts` gains an `OTLP ingest` suite that spawns the daemon via `makeHarness` and POSTs a `gzipSync`-ed `resourceSpans` payload with `Content-Encoding: gzip`, asserting HTTP 200.
- **solves:** OTLP/HTTP exporters (including the OTel SDK's default JSON/gzip exporter path) send `Content-Encoding: gzip` bodies, which previously reached `JSON.parse` as binary and were rejected, so gzipped traces and logs never ingested.
- **candidates:** `gzip-ingest` `content-encoding` `otlp-json-ingest` `http-body-decompression`
- **labels:** `ingest/gzip`
- **Overlap:** [`ingest-http-body`](../overlaps.md#ingest-http-body) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [phall1](./phall1.md)
- **port-risk:** medium — collides with `src/localServer.ts`, where upstream now routes ingest through `readOtlpBody()` (JSON *or* `application/x-protobuf`); the decompression belongs before that branch, not in a JSON-only helper. Also note the fork only matches the literal `"gzip"` (no case folding, no `x-gzip`) and decompresses synchronously with no size cap, which conflicts with this repo's stated goal of keeping `localServer.ts` off the event loop for heavy work.

<!-- removed-start -->
## Removed from the working catalog

Not port work: already in the base tree `3118621`, superseded by it, or dropped by request. Each row keeps its SHA and links to the evidence.

| sha | change | why removed |
| --- | --- | --- |
| `01eb5299f8` | Fix daemon spawn to resolve server entry from repo root | base spawns the daemon with the resolved repo workdir |

<!-- removed-end -->
