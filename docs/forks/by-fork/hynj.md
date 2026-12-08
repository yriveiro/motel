# hynj/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/hynj/motel
- created 2026-04-20 · last push 2026-04-26
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `ingest`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Add debug logging across the worker RPC ingest paths

- **diff-id:** `b56e2f1f1d` · **area:** `ingest` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `6f00b71a1ddfee6f0e5f168f57696eac216edd98` · 2026-04-20 · Fix scoped worker RPC ingest · [diff](https://github.com/hynj/motel/commit/6f00b71a1ddfee6f0e5f168f57696eac216edd98)
- **implements:** In `src/services/AsyncIngest.ts` it provides an `RpcClient.ConnectionHooks` layer (onConnect/onDisconnect `Effect.logInfo`/`logWarning`), rewrites `ingestTraces`/`ingestLogs` as `Effect.gen` generators that log a dispatch line carrying `summarizeTracePayload`/`summarizeLogPayload` counts (resourceSpans/resourceLogs, span/log counts) and a `tapCause` error line with `Cause.pretty`, and builds the service with `AsyncIngest.of`. In `src/services/telemetryWorker.ts` it adds the same two summarizers and wraps `IngestHandlers.ingestTraces`/`ingestLogs` in `Effect.gen` that log a worker-entry line and a `tapCause` line before the existing `Effect.mapError(... new IngestError ...)`. Every annotation is a `debug: { session: "motel-ingest-503-2026-04-20", hypothesis, step, label }` object around `// #region motel debug` blocks.
- **solves:** Makes ingest-time 503s traceable: the logs show whether the RPC protocol connected, whether the main thread dispatched a payload (and how big), whether the worker received it, and the pretty-printed cause at each failure site. Note the diff adds no scoping or functional fix despite the subject line — it is instrumentation only.
- **candidates:** `ingest-rpc-diagnostics` `worker-rpc-connection-hooks` `otlp-payload-summary` `debug-log-annotations`
- **labels:** `ingest/diagnostics`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [tim-smart](./tim-smart.md)
- **port-risk:** medium — `src/services/AsyncIngest.ts` at upstream `3118621` has since replaced the `Effect.cached` lazy client with `Effect.cachedInvalidateWithTTL` plus per-call `Scope.fork`/`invalidateClient` handling, so the main-thread half needs rework; `src/services/telemetryWorker.ts` is byte-identical to upstream, so that half applies as-is.

## 2. Expose the Vite web dev server on all interfaces

- **diff-id:** `b93c88e5fd` · **area:** `web` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `97589cbbec56478659270ad1b6e64cc30ee3a14e` · 2026-04-26 · Expose web dev server on host · [diff](https://github.com/hynj/motel/commit/97589cbbec56478659270ad1b6e64cc30ee3a14e)
- **implements:** Changes the `web:dev` script in `package.json` from `bun run --cwd web dev` to `bun run --cwd web dev --host`, so Vite binds 0.0.0.0 instead of localhost on the port 5173 set in `web/vite.config.ts`. The proxy entries for `/api`, `/v1` and `/openapi.json` still target `http://127.0.0.1:27686`, i.e. the proxy hop stays local to the dev machine.
- **solves:** Lets a browser outside the dev machine (container, VM, phone or another host on the LAN) open the web UI during development, without changing the production `web:build` path or the server-side proxy target.
- **candidates:** `web-dev-host-binding` `vite-dev-server-lan`
- **labels:** `ui/lan-access`
- **Overlap:** [`http-api-surface`](../overlaps.md#http-api-surface) — also implemented in [tim-smart](./tim-smart.md)
- **port-risk:** low — one line in the `scripts` block of `package.json`; upstream `3118621` still carries the unmodified `"web:dev": "bun run --cwd web dev"`.

