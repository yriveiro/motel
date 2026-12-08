# timothy-taylor/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/timothy-taylor/motel
- created 2026-10-19 · last push 2026-11-12
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface

- **diff-id:** `13cfe52a6a` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `fd73df118807a8162bf3ceeaf44069954c021c46` · 2026-10-05 · chore(deps): update effect to 4.0.1 · [diff](https://github.com/timothy-taylor/motel/commit/fd73df118807a8162bf3ceeaf44069954c021c46)
- **implements:** Bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.1` in `package.json` and `web/package.json`, then rewrites every `effect/unstable/*` import to the promoted stable path (`effect/unstable/httpapi` → `effect/http-api`, `effect/unstable/http/*` → `effect/http/*`, `effect/unstable/rpc/*` → `effect/rpc/*`, `effect/unstable/workers/WorkerError` → `effect/workers/WorkerError`, `effect/unstable/reactivity` → `effect/reactivity`, `effect/unstable/ai` → `effect/ai`). Renames `Schema.TaggedErrorClass` to `Schema.TaggedError` in `src/services/ingestRpc.ts` and `src/services/queryRpc.ts`, drops the now-deleted `RpcSerialization.layerMsgPack` provider from `src/services/AsyncIngest.ts`, `src/services/TelemetryQuery.ts`, `src/services/telemetryWorker.ts` and `src/services/telemetryQueryWorker.ts`, and adds `src/services/rpcSchema.ts` exporting a pass-through `StructuredClone` schema (`Schema.declare(..., { toCodecJson: () => undefined })`) that replaces `Schema.Unknown` in both RPC groups so the JSON codec no longer rejects `Date`/`undefined`/non-finite values crossing the worker boundary. `src/mcp.ts` gains an explicit `protocols` list (`v2025_11_25` … `v2024_11_05`) for `McpServer.layerStdio` and switches pretty logs to stderr via `Logger.LogToStderr` instead of `Logger.consolePretty({ stderr: true })`; `Scope.Scope` becomes `Scope.Closeable` in the `QueryClientEntry` type.
- **solves:** Upstream v0.2.8 is pinned to a pre-release Effect beta, so the codebase is stuck on `effect/unstable/*` paths that the stable 4.x line renames or removes. This lands the whole tree on published `4.0.1`, including the two real behavioural fixes the beta hid: worker RPC values containing `Date`/`undefined` now pass through the JSON codec intact via `StructuredClone`, and MCP stdio advertises explicit protocol versions.
- **candidates:** `effect-upgrade` `effect-stable-import-paths` `rpc-json-codec` `worker-rpc-serialization` `mcp-stdio-protocols` `tagged-error-rename`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md)
- **port-risk:** medium — touches the shared seams `src/httpApi.ts`, `src/localServer.ts`, `src/mcp.ts`, `src/services/{ingestRpc,queryRpc,AsyncIngest,TelemetryQuery,telemetryWorker,telemetryQueryWorker}.ts`, `src/ui/{atoms,aiState}.ts`, `web/src/api.ts` and the three `web/src/pages/*.tsx` imports, so any local edit to those files collides; the commit applies cleanly onto upstream `3118621` otherwise.

## 2. Bump Effect 4.0.1 to 4.0.5

- **diff-id:** `ba7db6d08d` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `8949aa0f690b90a5cb3d93d157ac9c7853786830` · 2026-10-19 · chore(deps): bump effect to 4.0.5 · [diff](https://github.com/timothy-taylor/motel/commit/8949aa0f690b90a5cb3d93d157ac9c7853786830)
- **implements:** Version-only bump of `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.1` to `4.0.5` across `package.json`, `web/package.json` and `bun.lock`; the lockfile also drags `@effect/platform-node-shared` to `4.0.5` and `@types/ws` to `8.18.2`. No source file changes — no import paths, schemas or runtime layers are touched.
- **solves:** Picks up four patch releases of the stable 4.x line past the migration landing point, and widens the `@effect/atom-react` scheduler peer range to `<0.29.0`, which unblocks `scheduler ^0.27.0` without a peer warning.
- **candidates:** `effect-upgrade` `dependency-bump` `lockfile-refresh`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md)
- **port-risk:** low — self-contained to `package.json`, `web/package.json` and `bun.lock`; depends on entry 1 having landed first, otherwise the lockfile and the `effect/unstable/*` imports disagree.

