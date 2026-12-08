# maxandron/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/maxandron/motel
- created 2026-10-16 · last push 2026-10-16
- unique commits vs upstream `3118621`: **1**
- changes to port: **1** · removed from the working catalog: **0**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*`

- **diff-id:** `ab28ef1104` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `7a24896e2c2768585f348f138033bee7d074f36e` · 2026-10-16 · chore(deps): upgrade Effect to 4.0.5 · [diff](https://github.com/maxandron/motel/commit/7a24896e2c2768585f348f138033bee7d074f36e)
- **implements:** Bumps `effect` and `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.5` in `package.json` and `web/package.json`, plus `@effect/language-service` to `^0.87.4` and a regenerated `bun.lock`; rewrites every `effect/unstable/*` import to its promoted path (`httpapi`→`effect/http-api` in `src/httpApi.ts` and `src/localServer.ts`, `effect/unstable/http/*`→`effect/http/*`, `effect/unstable/rpc/*`→`effect/rpc/*`, `effect/unstable/workers/WorkerError`→`effect/workers/WorkerError` across `src/services/{ingestRpc,queryRpc,AsyncIngest,TelemetryQuery,telemetryWorker,telemetryQueryWorker}.ts`, `effect/unstable/reactivity*`→`effect/reactivity*` in `src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts` and `web/src/pages/{Traces,Logs,AiCalls}Page.tsx`, `effect/unstable/ai`→`effect/ai` in `src/mcp.ts`) and flips `Schema.TaggedErrorClass`→`Schema.TaggedError` in the `IngestError` and `QueryError` classes; adds the three behavioural fixes the bump forces — an explicit `protocols` list (`McpProtocol.v2026_07_28` … `v2024_11_05`) on `McpServer.layerStdio` with `Logger.consolePretty()` and `Layer.succeed(Logger.LogToStderr, true)` so MCP stdout stays clean, removal of `RpcSerialization.layerMsgPack` from all four worker layers (worker protocols now use structured clone), and a new `src/services/workerSchema.ts` exporting `StructuredCloneable = Schema.declare((_): _ is unknown => true, { toCodecJson: () => undefined })` that replaces `Schema.Unknown` in the `ingestTraces`/`ingestLogs`/`query` RPC payloads and the `query` success type so `Date` values survive the JSON codec; `TelemetryQuery.ts`'s client-cache entry type moves from `Scope.Scope` to `Scope.Closeable`, and `AGENTS.md` plus `skills/motel-debug/references/effect.md` rename `effect/unstable/observability` to `effect/observability`.
- **solves:** Closes the gap between motel and a released Effect 4.0.x line — everything pinned at `4.0.0-beta.90` is otherwise frozen out of upstream fixes, and once the pre-release `unstable` namespace was dissolved, bumping any `@effect/*` package alone broke typecheck on removed module paths and on `RpcSerialization.layerMsgPack`, which the worker RPC boundary had been relying on for payload encoding.
- **candidates:** `effect-upgrade` `effect-import-paths` `worker-rpc-serialization` `structured-clone-schema` `mcp-protocol-versions` `mcp-stderr-logging`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [meeladdawood](./meeladdawood.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — the fork's parent is exactly `3118621` (upstream head) and the target tree is identical there, so the patch applies without conflict, but it spans 22 files over the whole Effect surface (`src/httpApi.ts`, `src/localServer.ts`, both RPC groups and all four worker layers, `src/mcp.ts`, `src/ui/atoms.ts`, `web/src/api.ts`, three web pages) plus both `package.json` files and `bun.lock`, and it is a beta→stable jump that must be re-verified with `bun run typecheck` and `bun run test` rather than cherry-picked blind; `src/services/ingestRpc.ts` imports `./workerSchema.ts` while `queryRpc.ts` imports `./workerSchema.js` (harmless under Bun, worth normalising on port).
