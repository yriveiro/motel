# femitubosun — femitubosun

input-commits: 2
logical-changes: 2
sha-check: 2/2

## 1. Fix daemon spawn to resolve server entry from repo root

diff-id: a8b37e8448
area: daemon
commits:
- `01eb5299f854d0f98e813cdef73d21f1f13a6e6f` · 2026-04-18 · fix: configure repo root in Bun.spawn
implements: Rewrites the `Bun.spawn` call inside `createDaemonManager().ensure()` in `src/daemon.ts`. `cmd` changes from `[process.execPath, "run", "src/server.ts"]` to `[process.execPath, "run", path.join(config.repoRoot, "src/server.ts")]`, and `cwd` changes from `config.repoRoot` to `process.cwd()`; the surrounding block is also re-indented one tab shallower. Nothing else in the file changes.
solves: `bun run src/server.ts` resolved the script relative to the spawn cwd, so a daemon started from any directory other than the repo root could fail to find `src/server.ts` (or run the wrong one); an absolute entry path makes startup cwd-independent.
overlap-candidates: daemon-spawn, daemon-startup, repo-root-resolution
port-risk: low — only `src/daemon.ts` collides, and upstream already superseded it: commit 5d50816 ("Harden daemon startup and shutdown") added `config.serverEntry = path.join(repoRoot, "src/server.ts")` and spawns with `cwd: config.workdir`, which is strictly better than this fork's `cwd: process.cwd()`.

## 2. Accept gzip-compressed OTLP ingest bodies

diff-id: e0b4986bd8
area: ingest
commits:
- `9a79d602a6ddd3676cdb05da2e8a11e1ec7b437c` · 2026-04-18 · feat: allow gzip-compressed trace payloads
implements: Adds a `parseJsonBody(request)` helper in `src/localServer.ts` that reads `request.arrayBuffer`, wraps it in a `Buffer`, and calls `gunzipSync` only when `request.headers["content-encoding"]` is exactly `"gzip"`, then `JSON.parse`s the UTF-8 result; errors are re-failed as `Failed to parse request body: …`. Both `handleRaw("ingestTraces")` and `handleRaw("ingestLogs")` swap `request.json` for `parseJsonBody(request)`. `src/daemon.test.ts` gains an `OTLP ingest` suite that spawns the daemon via `makeHarness` and POSTs a `gzipSync`-ed `resourceSpans` payload with `Content-Encoding: gzip`, asserting HTTP 200.
solves: OTLP/HTTP exporters (including the OTel SDK's default JSON/gzip exporter path) send `Content-Encoding: gzip` bodies, which previously reached `JSON.parse` as binary and were rejected, so gzipped traces and logs never ingested.
overlap-candidates: gzip-ingest, content-encoding, otlp-json-ingest, http-body-decompression
port-risk: medium — collides with `src/localServer.ts`, where upstream now routes ingest through `readOtlpBody()` (JSON *or* `application/x-protobuf`); the decompression belongs before that branch, not in a JSON-only helper. Also note the fork only matches the literal `"gzip"` (no case folding, no `x-gzip`) and decompresses synchronously with no size cap, which conflicts with this repo's stated goal of keeping `localServer.ts` off the event loop for heavy work.
