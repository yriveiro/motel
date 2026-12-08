# jyecusch/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/jyecusch/motel
- created 2026-09-24 · last push 2026-09-24
- unique commits vs upstream `3118621`: **2**
- changes to port: **2** · removed from the working catalog: **0**
- areas: `daemon`, `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Pin LC_ALL=C when reading daemon process identity via ps

- **diff-id:** `4d0c06ca9a` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `954c8c85c673c99fbaa055efb122ce682454d95e` · 2026-09-24 · fix(daemon): read process identity in a fixed locale · [diff](https://github.com/jyecusch/motel/commit/954c8c85c673c99fbaa055efb122ce682454d95e)
- **implements:** In `src/registry.ts`, `processIdentity(pid)` now spawns `ps -p <pid> -o lstart=` with `env: { ...process.env, LC_ALL: "C" }` instead of inheriting the caller's locale; adds `src/registry.test.ts`, which spawns a child Bun process importing `registry.ts` under `LANG=en_AU.UTF-8` and `LANG=C.UTF-8` (with `LC_ALL`/`LC_TIME` cleared) and asserts `processIdentity(process.pid)` is byte-identical in both.
- **solves:** `ps` localises the `lstart` string, so a daemon registered from a shell with one `LANG` was assigned a different identity string than the one a TUI under another `LANG` computed, causing a live daemon to be pruned from the instance registry as stale.
- **candidates:** `daemon-registry` `process-identity` `instance-liveness` `locale-pinning`
- **labels:** `daemon/identity-locale`
- **Overlap:** [`daemon-registry`](../overlaps.md#daemon-registry) — also implemented in [msutkowski](./msutkowski.md)
- **port-risk:** low — self-contained in `src/registry.ts` (plus a new `src/registry.test.ts`); only collides if the target repo has restructured the registry/`processIdentity` symbol.

## 2. Pin @effect/platform-node-shared to the pinned effect beta

- **diff-id:** `b4172033f4` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `61b78ba2e11f075e83c46d1d87ee2f0e3e42dce4` · 2026-09-24 · fix(deps): pin @effect/platform-node-shared to match effect · [diff](https://github.com/jyecusch/motel/commit/61b78ba2e11f075e83c46d1d87ee2f0e3e42dce4)
- **implements:** Adds `"@effect/platform-node-shared": "4.0.0-beta.90"` to the root dependencies in `package.json` (alongside `@effect/platform-bun`, `@effect/opentelemetry`, `@effect/atom-react` at the same exact version) and regenerates `bun.lock` so the transitive edge from `@effect/platform-bun` resolves to `4.0.0-beta.90`; the lock also collapses `jiti` to a single hoisted `2.7.0` entry.
- **solves:** `@effect/platform-bun@4.0.0-beta.90` declares `^4.0.0-beta.90`, so a fresh install floats to a newer rc that requires a later `effect` than the repo pins, and motel failed at startup with `Cannot find module 'effect/ByteSize'`.
- **candidates:** `effect-upgrade` `effect-pinning` `dependency-lockfile` `beta-version-lockstep`
- **labels:** `deps/toolchain-pin`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [aryasaatvik](./aryasaatvik.md), [fbehrens](./fbehrens.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — collides with any other fork's Effect beta bump in `package.json` + `bun.lock`; the correct pinned version must be re-chosen against whatever `effect` version the target repo pins.
