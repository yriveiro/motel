# meeladdawood/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/meeladdawood/motel
- created 2026-08-30 · last push 2026-08-30
- unique commits vs upstream `3118621`: **1**
- changes to port: **1** · removed from the working catalog: **0**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift

- **diff-id:** `a8c6221eae` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e3b6995bcc4d03996b89fe45041f656710b9e979` · 2026-08-29 · build: upgrade Effect to rc.112 · [diff](https://github.com/meeladdawood/motel/commit/e3b6995bcc4d03996b89fe45041f656710b9e979)
- **implements:** Moves `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` (and transitively `@effect/platform-node-shared`) from `4.0.0-beta.90` to `4.0.0-rc.112` in `package.json`, `web/package.json`, and `bun.lock`; Effect's own dependency set shrinks (`@standard-schema/spec`, `find-my-way-ts`, `ini`, `kubernetes-types`, `multipasta`, `toml`, `uuid` dropped, `fast-check` 4.8.0→4.9.0, `msgpackr` 2.0.4→2.1.0, `yaml` 2.9.0→2.8.3). Adapts three call sites to renamed/required APIs: `src/mcp.ts` imports `McpProtocol` and passes an explicit `protocols: [v2025_11_25, v2025_06_18, v2025_03_26, v2024_11_05]` list to `McpServer.layerStdio`; `src/services/ingestRpc.ts` `IngestError` and `src/services/queryRpc.ts` `QueryError` switch from `Schema.TaggedErrorClass<X>()(...)` to `Schema.TaggedError<X>()(...)`; `QueryRpcs`'s `query` RPC changes `payload.args` and `success` from `Schema.Unknown` to `Schema.Any` so Date/undefined survive the worker's structured-clone boundary.
- **solves:** Unblocks the codebase from the final Effect v4 pre-release line: `McpServer.layerStdio` in rc.112 requires an explicit protocol list, the `TaggedErrorClass` constructor was renamed to `TaggedError`, and `Schema.Unknown` no longer round-trips non-JSON values across the query worker RPC (previously Date/undefined results from `TelemetryQuery` calls would fail decoding).
- **candidates:** `effect-upgrade` `mcp-protocol-negotiation` `schema-tagged-error-migration` `worker-rpc-schema-any`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — bumps `package.json`/`web/package.json`/`bun.lock` repo-wide and collides with every file still on beta.90 APIs beyond the three patched here (`src/mcp.ts`, `src/services/ingestRpc.ts`, `src/services/queryRpc.ts` are the minimum, not necessarily the full blast radius of a beta.90→rc.112 jump).
