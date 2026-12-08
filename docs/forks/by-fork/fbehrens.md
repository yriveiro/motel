# fbehrens/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/fbehrens/motel
- created 2026-10-05 · last push 2026-11-21
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths

- **diff-id:** `13cfe52a6a` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `d506917d2c6dcced6645dcb04cd28d867ed0d3f0` · 2026-10-05 · chore(deps): update effect to 4.0.1 · [diff](https://github.com/fbehrens/motel/commit/d506917d2c6dcced6645dcb04cd28d867ed0d3f0)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.1` in `package.json`, `web/package.json` and `bun.lock`, then rewrites the import surface: `effect/unstable/httpapi` → `effect/http-api` and `effect/unstable/http/*` → `effect/http/*` (`src/httpApi.ts`, `src/localServer.ts`), `effect/unstable/ai` → `effect/ai` (`src/mcp.ts`), `effect/unstable/rpc/*` → `effect/rpc/*` (`src/services/ingestRpc.ts`, `queryRpc.ts`, `AsyncIngest.ts`, `TelemetryQuery.ts`, both workers), `effect/unstable/workers/*` → `effect/workers/*`, `effect/unstable/reactivity*` → `effect/reactivity*` (`src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts`, the three web pages); renames `Schema.TaggedErrorClass` → `Schema.TaggedError` in `ingestRpc.ts`/`queryRpc.ts`; drops the removed `RpcSerialization.layerMsgPack` from all four worker layers now that `layerProtocolWorker`/`layerProtocolWorkerRunner` default to the JSON codec; adds `src/services/rpcSchema.ts` exporting a pass-through `StructuredClone` schema (`Schema.declare` with `toCodecJson: () => undefined`) used for the `ingestTraces`/`ingestLogs`/`query` payloads and the `query` success type so `Date`s and other non-JSON values survive unchanged over structured clone; changes `Scope.Scope` to `Scope.Closeable` in the `QueryClientEntry` type; gives `McpServer.layerStdio` the explicit `protocols` list (`McpProtocol.v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05`) and swaps `Logger.consolePretty({ stderr: true })` for `consolePretty()` plus `Layer.succeed(Logger.LogToStderr, true)`; and updates the `effect/unstable/observability` → `effect/observability` wording in `AGENTS.md` and `skills/motel-debug/references/effect.md`.
- **solves:** Upstream HEAD (`3118621`, v0.2.8) is pinned to the `4.0.0-beta.90` prerelease line; this is the migration off the beta onto stable Effect 4.0, which is the precondition for every later `@effect/*` bump and for the JSON-codec worker RPC that stable 4.0 ships.
- **candidates:** `effect-upgrade` `effect-stable-module-paths` `worker-rpc-json-codec` `mcp-stdio-protocols` `structured-clone-rpc-payload`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — collides with any local work in `src/services/AsyncIngest.ts`, `TelemetryQuery.ts`, `ingestRpc.ts`, `queryRpc.ts`, both worker files, `src/mcp.ts`, `src/httpApi.ts`, `src/localServer.ts` and every `effect/unstable` import in `web/`; the changes are mechanical renames plus one behaviour-bearing piece (`rpcSchema.ts` and the msgpack removal), so a port must be replayed file by file rather than cherry-picked.

## 2. Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5

- **diff-id:** `3c656f5356` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6ff6de6433ee83352c592e99fb7e65fa17d21c2a` · 2026-11-21 · chore(deps): update effect to 4.1.5 · [diff](https://github.com/fbehrens/motel/commit/6ff6de6433ee83352c592e99fb7e65fa17d21c2a)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.1` to `4.1.5` in `package.json` and `web/package.json`, and `@effect/language-service` from `^0.86.2` to `^0.87.5`; refreshes `bun.lock` accordingly, pulling `@effect/platform-node-shared@4.1.5` (same version as the platform bump) and resolving `@types/ws@8.18.2`, while `ws` stays pinned at `8.21.0` by the lockfile catalog. Only the three manifest/lock files change — no source edits, because the `effect/unstable` → stable path migration already happened in the 4.0.1 commit.
- **solves:** Carries the fork onto the current 4.1.5 line so it stays compatible with `@effect/atom-react`/`@effect/opentelemetry` peer ranges and gains the 0.87 language-service diagnostics; this is a straight baseline move, not a fix, and it presupposes entry 1 has landed.
- **candidates:** `effect-upgrade` `effect-language-service` `dependency-lockfile-refresh`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** low — self-contained to `package.json`, `web/package.json` and `bun.lock`; must be applied after entry 1 and re-locked, since upstream at `3118621` is still on `4.0.0-beta.90`.

