# aryasaatvik/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/aryasaatvik/motel
- created 2026-07-23 · last push 2026-11-16
- unique commits vs upstream `3118621`: **114**
- logical changes: **71**
- areas: `cli`, `daemon`, `deps`, `docs`, `ingest`, `platform`, `query`, `release`, `search`, `store`, `tests`, `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Establish maintained fork identity as @aryasaatvik/motel

- **diff-id:** `6dd0c2c781` · **area:** `release` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (3):**
  - `db221bf9a09013a759228a8da40bc4b17aa82e40` · 2026-07-23 · chore(package): establish maintained fork identity · [diff](https://github.com/aryasaatvik/motel/commit/db221bf9a09013a759228a8da40bc4b17aa82e40)
  - `243bb375c0564f303c4108c93358899354f16bc7` · 2026-07-24 · chore(package): establish maintained fork identity (#1) · [diff](https://github.com/aryasaatvik/motel/commit/243bb375c0564f303c4108c93358899354f16bc7)
  - `7cb9737db936bf6167f404d1a8559b525dd7a617` · 2026-07-24 · chore(package): establish maintained fork identity (#1) · [diff](https://github.com/aryasaatvik/motel/commit/7cb9737db936bf6167f404d1a8559b525dd7a617)
- **implements:** Renames the npm package to `@aryasaatvik/motel` across `package.json` (name, repository, homepage, bugs, publishConfig.registry), `README.md`, `AGENTS.md` and `skills/motel-debug/SKILL.md`, and rewrites `scripts/validate-release.ts` to hard-assert the owned identity: `assertPackageIdentity` checks name/repository/homepage/bugs/publishConfig plus the exact `bin` map `{motel: "src/motel.ts", "motel-mcp": "src/mcp.ts"}`, requires a `v<version>` tag when `GITHUB_ACTIONS=true`, and replaces the `bun install` consumer dir with an isolated `npm install --prefix` tarball smoke test. `.github/workflows/publish.yml` drops `workflow_dispatch`, adds an explicit `bun run web:build` step, a `npm view @aryasaatvik/motel version` existence gate, and `--access public`. The three SHAs are the same change at different rebase bases (the pre-#1 variant still has `version: 0.2.8` in context), hence two patch-ids.
- **solves:** Without this the fork would publish over `@kitlangton/motel`, which it does not own; the validation script now makes an accidental identity regression a hard release failure instead of shipping under the wrong name or registry.
- **candidates:** `fork-identity` `package-rename` `release-validation` `npm-scoped-package` `trusted-publishing`
- **labels:** `release/identity`
- **port-risk:** medium — rewrites `scripts/validate-release.ts` and `.github/workflows/publish.yml`, both of which upstream `motel` edits independently; `package.json` identity fields collide with any port that keeps the `@kitlangton` scope.

## 2. Upgrade Effect beta.90 to 4.0.0-beta.101

- **diff-id:** `d8d00a5e69` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ff05082c52a71aede8a2ae443b174ab801df7e90` · 2026-07-23 · chore(deps): upgrade Effect beta to 4.0.0-beta.101 · [diff](https://github.com/aryasaatvik/motel/commit/ff05082c52a71aede8a2ae443b174ab801df7e90)
- **implements:** Bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.0-beta.101` and `@effect/language-service` from `^0.86.2` to pin `0.87.1`, in root and `web/package.json` plus `bun.lock`. The single source edit is `src/services/queryRpc.ts`, relaxing the RPC `success` schema from `Schema.Unknown` to `Schema.Any` because beta.101 rejects `Unknown` as an RPC success schema.
- **solves:** Keeps the fork on the beta line upstream was tracking and unblocks `Schema.Any`-typed RPC results that beta.90's schema validation refused.
- **candidates:** `effect-upgrade` `rpc-schema` `effect-language-service`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`worker-rpc-codec`](../overlaps.md#worker-rpc-codec) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md)
- **port-risk:** low — `bun.lock` and `package.json` only, plus one line in `src/services/queryRpc.ts`.

## 3. Turn src/cli.ts query commands into Effect Command leaves

- **diff-id:** `4c0dcca534` · **area:** `cli` · **upstream check:** gap (18% of added lines already in upstream tree)
- **commits (1):**
  - `e387f51250a7e86124c69b25b7f90c974ebf968c` · 2026-07-23 · refactor(cli): migrate telemetry query commands · [diff](https://github.com/aryasaatvik/motel/commit/e387f51250a7e86124c69b25b7f90c974ebf968c)
- **implements:** Rewrites `src/cli.ts` from a `process.argv` switch into `Command.make` leaves built with `Argument.string`, `Argument.integer`, `Argument.choice` and `Argument.variadic`, exported as `queryCommands`. Each handler runs a `TelemetryStoreReadonly` effect through `queryRuntime.runPromise` with `References.MinimumLogLevel = "None"`, prints JSON via `Console.log`, and disposes the runtime in `Effect.ensuring`; free-form operands are decoded by `parseSearchSpans` and `attributeFiltersFromArgs`.
- **solves:** Removes the hand-rolled argv router so query commands are declared data with per-argument validation (`trace-stats` aggregation and `facets` type become `Argument.choice`) instead of usage strings thrown at runtime.
- **candidates:** `effect-cli` `cli-command-tree` `argument-validation`
- **labels:** `tooling/cli`
- **port-risk:** low — single file (`src/cli.ts`) plus its `queryFilters.js` imports, but it deletes every existing export shape.

## 4. Route the motel executable through one Effect command tree

- **diff-id:** `ff59b2b637` · **area:** `cli` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `882e595026771f2babba9f29410fd64a003c5ab3` · 2026-07-23 · refactor(cli): compose Effect command tree · [diff](https://github.com/aryasaatvik/motel/commit/882e595026771f2babba9f29410fd64a003c5ab3)
- **implements:** Replaces the `src/motel.ts` argv switch with a root `Command.make("motel")` whose subcommands are `tui`, `daemon` (alias `start`), `status`, `stop`, `restart`, `server`, `mcp` plus `...queryCommands`, executed by `Command.run(motel, { version: packageJson.version })` under `BunServices.layer` and a `CliOutput.layer` whose `formatVersion` emits the bare version. `package.json` scripts and `AGENTS.md` now invoke `src/motel.ts`; bare `motel` and `tui` lazily import `./index.js`, and `restart` becomes daemon-only.
- **solves:** One native help/version/error surface for the published binary instead of two divergent argument parsers, and makes `motel restart` stop relaunching the TUI as a side effect.
- **candidates:** `effect-cli` `cli-command-tree` `package-bins`
- **labels:** `tooling/cli`
- **port-risk:** medium — rewrites `src/motel.ts`, all `package.json` scripts, and AGENTS.md command docs; collides with any other CLI/script work.

## 5. Reject malformed attribute-filter operands at parse time

- **diff-id:** `07d57d1233` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c0c7778eab9e2b1a923c6dff5bf22371df16c5c0` · 2026-07-23 · fix(cli): validate attribute filter operands · [diff](https://github.com/aryasaatvik/motel/commit/c0c7778eab9e2b1a923c6dff5bf22371df16c5c0)
- **implements:** Adds `searchOperand`, a `Argument.string(...).pipe(Argument.mapTryCatch(...), Argument.variadic)` that throws `attribute filters must use attr.<key>=<value>` for tokens starting with `attr.` that `isAttributeFilterToken` rejects, and applies it to the variadic args of `search-spans`, `search-traces`, `trace-stats`, `search-logs` and `log-stats` in `src/cli.ts`.
- **solves:** A typo like `attr.bad` used to be treated as a service name and silently returned nothing; it is now a parse error with the correct usage.
- **candidates:** `cli-validation` `attribute-filters` `effect-cli`
- **labels:** `query/filter-validation`
- **Overlap:** [`attribute-index`](../overlaps.md#attribute-index) — also implemented in [notkadez](./notkadez.md)
- **port-risk:** low — additive in `src/cli.ts`, depends on `queryFilters.ts` being present.

## 6. Add subprocess contract tests for the motel executable

- **diff-id:** `0dd6ba1407` · **area:** `tests` · **upstream check:** gap (13% of added lines already in upstream tree)
- **commits (1):**
  - `21dea6de80e1f42fce0cb410f2dbe199d65d6f07` · 2026-07-23 · test(cli): prove installed command contracts · [diff](https://github.com/aryasaatvik/motel/commit/21dea6de80e1f42fce0cb410f2dbe199d65d6f07)
- **implements:** New `src/motel.test.ts` spawns `bun run src/motel.ts` and asserts root/leaf `--help`, `--version`/`-v` output equals `0.2.6`, unknown-subcommand and bad-enum exit codes with usage on stdout and the message on stderr, JSON-only `endpoints` output, clean MCP startup for both `motel mcp` and `src/mcp.ts`, a foreground `server` that serves `/api/health` then dies on SIGTERM, and `bun pm pack` → temp-prefix install → installed `motel --version`/`motel-mcp`.
- **solves:** Protects the published binary's observable contract (help text, bare version, silent stdio for MCP, isolated install) rather than only unit-testing internals.
- **candidates:** `cli-contract-tests` `packed-binary-check` `mcp-stdio`
- **labels:** `tooling/cli` `test/coverage`
- **port-risk:** low — new file only, but it asserts the literal `0.2.6` version and needs `bun pm pack` to work.

## 7. Build the CLI runtime layers once per run

- **diff-id:** `2666987dd8` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `63cb3aae7558fd4c6d885b7f588782abbbeccab6` · 2026-07-23 · fix(cli): compose runner services once · [diff](https://github.com/aryasaatvik/motel/commit/63cb3aae7558fd4c6d885b7f588782abbbeccab6)
- **implements:** In `src/motel.ts`, collapses `Effect.provide(BunServices.layer)` and `Effect.provide(output)` into a single `Effect.provide(Layer.mergeAll(BunServices.layer, output))`.
- **solves:** Chained `provide` calls build each layer graph separately, which duplicated expensive Bun services and stdout/output wiring for every `Command.run`.
- **candidates:** `effect-layer-composition` `effect-cli`
- **labels:** `tooling/cli`
- **port-risk:** low — three lines in `src/motel.ts`.

## 8. Add the LaunchAgent spec, plist renderer and manager

- **diff-id:** `937d80dd4c` · **area:** `daemon` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `ae1a425c9e31125a034b7c1ca2b411904c881a5b` · 2026-07-23 · feat(service): define LaunchAgent contract · [diff](https://github.com/aryasaatvik/motel/commit/ae1a425c9e31125a034b7c1ca2b411904c881a5b)
- **implements:** New `src/launchAgent.ts` defining `buildLaunchAgentSpec` (label `dev.motel.local-server`, `gui/<uid>` domain/target, `~/Library/LaunchAgents/<label>.plist`, `programArguments` = `~/.bun/bin/bun ~/.bun/bin/motel server`, `MOTEL_*`/`PATH` environment, `RunAtLoad`/`KeepAlive`/`ProcessType: Background`), `renderLaunchAgentPlist` XML with escaping, `inspectLaunchAgentJson` + `compareLaunchAgent` field-by-field plist comparison, an injectable `LaunchAgentOperations` port, and `createLaunchAgentManager` exposing `inspect/status/install/uninstall/start/stop/restart` over `launchctl bootstrap|enable|kickstart|bootout|print` and `plutil -convert json`, writing the plist atomically via temp file + rename. `createMotelLifecycle` routes start/status/stop/restart to the agent when the definition is installed; `src/launchAgent.test.ts` (191 lines) drives every path through the operation harness.
- **solves:** Gives Motel a real per-user launchd service instead of only the detached `Bun.spawn` daemon, so telemetry ingestion survives logout/reboot and restarts on crash.
- **candidates:** `launchagent` `service-management` `macos-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** medium — two new files only, but it depends on `createDaemonManager`, `MOTEL_VERSION`/registry, and later entries rewrite it heavily.

## 9. Expose the lifecycle as `motel service` subcommands

- **diff-id:** `4e5b854039` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `70285a58cbae51e79657404fd8641bed425a59f9` · 2026-07-23 · feat(service): route daemon lifecycle through launchd · [diff](https://github.com/aryasaatvik/motel/commit/70285a58cbae51e79657404fd8641bed425a59f9)
- **implements:** In `src/motel.ts`, replaces direct `ensureManagedDaemon`/`getManagedDaemonStatus`/`stopManagedDaemon` calls with `createMotelLifecycle()`'s `start`/`status`/`stop`/`restart`, and adds a `service` command group with `install` (`Flag.boolean("replace")`), `status` and `uninstall` built from `createLaunchAgentManager()`. `src/motel.test.ts` asserts `motel service install --help` prints `--replace`.
- **solves:** Makes top-level `start/stop/status/restart` supervisor-aware and gives users an explicit install/uninstall path for the per-user agent.
- **candidates:** `launchagent` `cli-command-tree` `service-management`
- **labels:** `service/launchagent` `tooling/cli`
- **port-risk:** medium — `src/motel.ts` is also being edited by the CLI entries; depends on entry 7 existing.

## 10. Fail closed when the service definition is divergent

- **diff-id:** `6e30d27a98` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0effd1f1adfec0fbb84725bf2d62d86d01e2f635` · 2026-07-23 · fix(service): protect supervised daemon lifecycle · [diff](https://github.com/aryasaatvik/motel/commit/0effd1f1adfec0fbb84725bf2d62d86d01e2f635)
- **implements:** `readInspection` now runs `plutil` through `optional` and returns `{kind:"malformed", message}` with the stderr instead of throwing; `status` always probes `launchctl print` so `manager` is `loaded`/`not-loaded`; `uninstall` boots out a loaded orphan whose plist is already gone (target-form `bootout`) and reports `removed` from the pre-bootout state. `createMotelLifecycle` gains a `route` helper that fails with an actionable `LaunchAgentError` when the definition is divergent or an orphan job is loaded, instead of silently signalling the PID.
- **solves:** A stale or hand-edited plist used to make `motel stop` kill a KeepAlive-managed child that launchd immediately respawned; the CLI now reports drift and tells the user to `motel service install --replace`.
- **candidates:** `launchagent` `fail-closed-routing` `service-drift`
- **labels:** `service/fail-closed`
- **port-risk:** medium — concentrated in `src/launchAgent.ts`, but rewrites the routing contract that entries 11-13 build on.

## 11. Assert the Effect command tree in release validation

- **diff-id:** `acb35907af` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `eda00f30a43c947baf9df86e96b45a3b57b33cbc` · 2026-07-23 · fix(release): validate Effect CLI help · [diff](https://github.com/aryasaatvik/motel/commit/eda00f30a43c947baf9df86e96b45a3b57b33cbc)
- **implements:** `scripts/validate-release.ts` now requires the packed binary's `--help` to contain `motel <subcommand>`, `daemon, start` and `service` instead of only `motel daemon`.
- **solves:** The old assertion only passed with the hand-written usage text, so it would have failed (or passed vacuously) after the Effect command tree landed.
- **candidates:** `release-validation` `effect-cli`
- **labels:** `tooling/cli`
- **port-risk:** low — one assertion in `scripts/validate-release.ts`.

## 12. Restrict service management to macOS hosts

- **diff-id:** `a80a0e0296` · **area:** `platform` · **upstream check:** gap (2% of added lines already in upstream tree)
- **commits (1):**
  - `1b04a71f4e2c7cdeb0d1a0cda0e994df5430cd92` · 2026-07-23 · fix(service): keep detached lifecycle portable · [diff](https://github.com/aryasaatvik/motel/commit/1b04a71f4e2c7cdeb0d1a0cda0e994df5430cd92)
- **implements:** Adds `platform: process.platform` to `LaunchAgentOperations` and `available` plus a `macOnly` wrapper to `createLaunchAgentManager`, so every manager effect fails with `Motel service management is available only on macOS LaunchAgent hosts.` off darwin; `createMotelLifecycle` gates the whole launchd branch on `service.available` and falls back to the detached manager.
- **solves:** Prevents `launchctl`/`plutil` spawns and bogus plist paths on Linux/Windows, where the fork must keep working with the detached daemon.
- **candidates:** `launchagent` `cross-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** low — additive guard inside `src/launchAgent.ts`.

## 13. Require a target bootout before mutating the service

- **diff-id:** `5057a2a5c8` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `56b38617a4c58b3a80298f18d53bb078ceadc9ea` · 2026-07-23 · fix(service): require bootout before replacement · [diff](https://github.com/aryasaatvik/motel/commit/56b38617a4c58b3a80298f18d53bb078ceadc9ea)
- **implements:** In `src/launchAgent.ts`, `install`, `stop` and `uninstall` now probe `launchctl print <target>` and, when loaded, run `required(..., "bootout", spec.target)` — the target form, not `bootout <domain> <plistPath>` — before bootstrapping, unlinking or writing; `uninstall` returns `removed` from the booleans it captured before bootout.
- **solves:** `bootout <domain> <path>` silently no-ops when the plist on disk has already diverged from the loaded job, leaving a loaded job the following `bootstrap`/`unlink` could not replace; the target form always addresses the loaded job and a failed bootout now aborts the mutation.
- **candidates:** `launchagent` `launchctl-bootout` `service-drift`
- **labels:** `service/launchagent`
- **port-risk:** low — one file, but it changes install/uninstall ordering that later entries assume.

## 14. Isolate the LaunchAgent from custom runtime directories

- **diff-id:** `6cd46b9b91` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `33dc8f51dfe0f5f14f1a8211edda3e7420fc61fc` · 2026-07-23 · fix(service): isolate LaunchAgent lifecycle · [diff](https://github.com/aryasaatvik/motel/commit/33dc8f51dfe0f5f14f1a8211edda3e7420fc61fc)
- **implements:** Adds `usesLaunchAgentRuntime(runtimeDirectory)` (a custom `MOTEL_RUNTIME_DIR` never equals the spec working directory), gates `createMotelLifecycle` on `service.available && usesLaunchAgentRuntime(...)`, preflights the two `programArguments` executables in `install`, and makes `restart` bootstrap first when the job is not loaded. `StartupGate.startDaemon` becomes `lifecycle.start` and gains `src/StartupGate.test.ts`.
- **solves:** A test or packaged-release run with an isolated state directory was inspecting and controlling the user's real global LaunchAgent; it now uses the detached manager and never touches the plist.
- **candidates:** `launchagent` `runtime-isolation` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** medium — `src/launchAgent.ts`, `src/StartupGate.tsx`, two test files; the TUI entry point is shared.

## 15. Route TUI conflict recovery through the service

- **diff-id:** `d1e7a9ca8f` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `750de55667d21579c5b0a835047b5d0ccffaf66b` · 2026-07-23 · fix(tui): protect supervised conflict recovery · [diff](https://github.com/aryasaatvik/motel/commit/750de55667d21579c5b0a835047b5d0ccffaf66b)
- **implements:** `stopConflictingDaemon` in `src/StartupGate.tsx` becomes exported and takes injectable `service`/`createManager` options; when the runtime is a LaunchAgent runtime and `service.available`, it reads the service status and calls `service.stop` if the loaded job's `health.pid` matches the conflicting PID, otherwise falls through to a scoped `createDaemonManager(...).stop`. `src/StartupGate.test.ts` covers the matching and non-matching PID paths.
- **solves:** The startup conflict screen used to signal whatever PID owned the port, which for a KeepAlive-managed child meant killing a process launchd would respawn; the loaded job is now stopped through launchd.
- **candidates:** `launchagent` `tui-startup-gate` `conflict-recovery`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](../overlaps.md#daemon-startup) — also implemented in [femitubosun](./femitubosun.md)
- **port-risk:** medium — `src/StartupGate.tsx` is the TUI bootstrap path; conflicts with any StartupGate change.

## 16. Fail closed when service inspection errors

- **diff-id:** `c2c442948e` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `38623be0a9804698fbfcd92e48209e1956dff0f1` · 2026-07-23 · fix(tui): fail closed on service inspection · [diff](https://github.com/aryasaatvik/motel/commit/38623be0a9804698fbfcd92e48209e1956dff0f1)
- **implements:** Replaces `.catch(() => null)` in `stopConflictingDaemon` with a catch that throws `Refusing detached recovery until Motel LaunchAgent ownership can be inspected: …`, and adds a test asserting no `daemon:stop` event fires.
- **solves:** An unreadable plist or failing `launchctl print` used to be treated as "not supervised", so conflict recovery signalled a PID it could not prove it owned.
- **candidates:** `launchagent` `fail-closed-routing` `tui-startup-gate`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](../overlaps.md#daemon-startup) — also implemented in [femitubosun](./femitubosun.md)
- **port-risk:** low — six lines in `src/StartupGate.tsx` plus a test.

## 17. Move startup lifecycle helpers out of the TUI module

- **diff-id:** `3821e405aa` · **area:** `tui` · **upstream check:** check (39% of added lines already in upstream tree)
- **commits (1):**
  - `6576d6d51e1cac55a26e4cc734f30e7dc86033f8` · 2026-07-23 · fix(test): isolate startup lifecycle helpers · [diff](https://github.com/aryasaatvik/motel/commit/6576d6d51e1cac55a26e4cc734f30e7dc86033f8)
- **implements:** Extracts `startDaemon`, `stopConflictingDaemon`, `parsePort` and the `ConflictStatus` type from `src/StartupGate.tsx` into new `src/startupLifecycle.ts` (48 lines, no JSX), and points `src/StartupGate.test.ts` at the new module.
- **solves:** `bun test` importing a `.tsx` module pulled in `@opentui/react` and the whole App tree for four pure helpers; tests now load a JSX-free module.
- **candidates:** `tui-startup-gate` `module-split` `test-isolation`
- **labels:** `daemon/startup`
- **Overlap:** [`daemon-startup`](../overlaps.md#daemon-startup) — also implemented in [femitubosun](./femitubosun.md)
- **port-risk:** low — pure move, but any branch touching `src/StartupGate.tsx` conflicts on the deleted block.

## 18. Treat unknown launchctl state as an error

- **diff-id:** `b243a6026c` · **area:** `daemon` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `9cc8ac30e963f437ededafeaf76cbbbae3e28876` · 2026-07-23 · fix(service): fail closed on uncertain ownership · [diff](https://github.com/aryasaatvik/motel/commit/9cc8ac30e963f437ededafeaf76cbbbae3e28876)
- **implements:** Adds `launchctlState` in `src/launchAgent.ts` (exit 0 → `loaded`; exit 113 or `ESRCH`/`Could not find service`/`No such process` → `not-loaded`; anything else → `unknown`) and `requireKnownLaunchctlState`, which throws `Unable to determine Motel LaunchAgent state from launchctl…`; install/start/stop/restart/uninstall and the lifecycle `route`/`status` all go through it. `usesLaunchAgentRuntime` is widened to compare runtime dir, database path, base/query URL, host and port against the spec, honouring `XDG_STATE_HOME` and every `MOTEL_OTEL_*` override, and `startupLifecycle` refuses recovery for a loaded job belonging to another PID or an unknown state.
- **solves:** Any non-zero `launchctl print` used to mean "not loaded", so a permission error or launchd hiccup could be read as "safe to signal directly"; unknown now aborts the mutation with a diagnostic.
- **candidates:** `launchagent` `fail-closed-routing` `runtime-isolation`
- **labels:** `service/fail-closed`
- **port-risk:** medium — rewrites status derivation and every mutation entry point in `src/launchAgent.ts`; touches `src/startupLifecycle.ts`.

## 19. Refuse recovery while a service definition exists

- **diff-id:** `72b91b5484` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `54cc2faa2b6aba95510078ed0f28400c9e4c3fe9` · 2026-07-23 · fix(tui): require absent service before recovery · [diff](https://github.com/aryasaatvik/motel/commit/54cc2faa2b6aba95510078ed0f28400c9e4c3fe9)
- **implements:** `stopConflictingDaemon` in `src/startupLifecycle.ts` adds a third guard after the loaded/unknown checks: if `serviceStatus?.configuration !== "missing"` it throws `Refusing detached recovery while a Motel LaunchAgent definition is present.` The test helper `serviceStatus` gains `configuration`/`manager` overrides plus a not-loaded-but-present case.
- **solves:** A present-but-unloaded definition was still treated as absent, letting the TUI kill a detached daemon that launchd would take over on the next load.
- **candidates:** `launchagent` `conflict-recovery` `fail-closed-routing`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](../overlaps.md#daemon-startup) — also implemented in [femitubosun](./femitubosun.md)
- **port-risk:** low — three lines in `src/startupLifecycle.ts` plus tests.

## 20. Land the Effect CLI branch as PR #2 (squash merge)

- **diff-id:** `e260238c25` · **area:** `cli` · **upstream check:** gap (12% of added lines already in upstream tree)
- **commits (2):**
  - `96e8426d11a5ca4ce96934aaa7759995e100f014` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2) · [diff](https://github.com/aryasaatvik/motel/commit/96e8426d11a5ca4ce96934aaa7759995e100f014)
  - `0abff9a76744478d3124e0979986722cc587330e` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2) · [diff](https://github.com/aryasaatvik/motel/commit/0abff9a76744478d3124e0979986722cc587330e)
- **implements:** Squash-merge of the `refactor/effect-cli` branch (entries 1-5 above) onto a newer base; `src/cli.ts`, `src/motel.ts`, `src/motel.test.ts`, `package.json` scripts and `AGENTS.md` are byte-identical to the branch tip `63cb3aae`. It also carries the dependency work the branch needed: `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` 4.0.0-beta.90 → 4.0.0-beta.101, `@effect/language-service` → 0.87.1, the matching `web/package.json` and `bun.lock` entries, and `Schema.Unknown` → `Schema.Any` for the `QueryRpcs.query` success schema.
- **solves:** Puts the command tree on the base the rest of the fork builds from, and moves the fork onto the Effect beta whose `effect/unstable/cli` API the refactor depends on.
- **candidates:** `effect-cli` `effect-upgrade` `dependency-bump`
- **labels:** `tooling/cli`
- **port-risk:** medium — touches `bun.lock`, root and `web/package.json` plus `src/services/queryRpc.ts`; the Effect beta bump will collide with any other dependency work.

## 21. Load an equivalent unloaded definition instead of no-op

- **diff-id:** `b03fd2489a` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `8a6e8f10d17fe8b329fa81919f484429c01a880d` · 2026-07-24 · fix(service): reconcile linked LaunchAgent installs (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/8a6e8f10d17fe8b329fa81919f484429c01a880d)
- **implements:** In `src/launchAgent.ts`, `install` no longer returns early on `comparison.kind === "equivalent"`; it reads the manager state first, returns unchanged only when loaded, and otherwise runs `requireExecutables()` then `bootstrap`/`enable`/`kickstart` without rewriting the plist. The executable preflight moves into `requireExecutables()` and its message points at `~/.bun/bin/bun` and `bun link` for `~/.bun/bin/motel`. README gains a "macOS service from the maintained checkout" section documenting `bun install`, `web:build`, `bun link`, `motel service install`.
- **solves:** A definition written by an earlier install stayed unloaded after `motel service install` claimed success, because the equivalent check short-circuited before launchd was touched; also documents the `bun link` topology the pinned paths require.
- **candidates:** `launchagent` `service-install` `documentation`
- **labels:** `service/fail-closed`
- **port-risk:** low — one install branch plus README, though it assumes `requireExecutables` and `launchctlState` from earlier entries.

## 22. Land the LaunchAgent branch as PR #3 (squash merge)

- **diff-id:** `a8c558801b` · **area:** `daemon` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (2):**
  - `b741ae24bd1e916ee9610e4286e5c6c7723468f9` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3) · [diff](https://github.com/aryasaatvik/motel/commit/b741ae24bd1e916ee9610e4286e5c6c7723468f9)
  - `7398a29853c344ac01b9f7ae4ac88718f52d622f` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3) · [diff](https://github.com/aryasaatvik/motel/commit/7398a29853c344ac01b9f7ae4ac88718f52d622f)
- **implements:** Squash-merge of the `feat/launchagent` stack (entries 7-19) onto `96e8426d11`; `src/launchAgent.ts` (462 lines), `src/launchAgent.test.ts` (430), `src/startupLifecycle.ts`, `src/StartupGate.tsx`, `src/StartupGate.test.ts`, `src/motel.ts`, `src/motel.test.ts`, `README.md` and `scripts/validate-release.ts` end byte-identical to the branch tip `8a6e8f10d1`.
- **solves:** Lands the whole service feature on the CLI base; the commit message documents the contract — pinned `~/.bun/bin` executables, equivalent-loaded no-op, divergent/orphan/unknown states failing closed, macOS-only boundary, and exact-identity gating so packaged-release runs never control user service state.
- **candidates:** `launchagent` `service-management` `macos-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** high — nine files including the TUI entry point and release validation; it is the landed form of ten other entries and should be ported as one unit.

## 23. Adopt Tegami for changelog-driven local releases

- **diff-id:** `1e487e8f61` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `788cd16a918701d3cc70f722d908044ea15e8269` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4) · [diff](https://github.com/aryasaatvik/motel/commit/788cd16a918701d3cc70f722d908044ea15e8269)
  - `011f119e25cef10d0e8266fddf0b3cd88a0d3ddd` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4) · [diff](https://github.com/aryasaatvik/motel/commit/011f119e25cef10d0e8266fddf0b3cd88a0d3ddd)
- **implements:** Deletes `.github/workflows/publish.yml` (the tag-triggered OIDC publisher), pins `tegami@1.2.6`, adds `scripts/tegami.mts` (a `tegami()` config with `ignore: ["motel-web"]`, `npm.client: "bun"`, the `github` plugin targeting `aryasaatvik/motel` with `versionPr.branch: tegami/version-packages` / `base: dev`, and a `motelTag` post-plugin that sets `git.tag = v<version>`), adds `tegami`/`version:packages`/`release:check`/`release` npm scripts, `docs/release.md`, and the first changelog entry `.tegami/maintained-fork.md`.
- **solves:** Replaces a tag-push GitHub Action that could race or duplicate a release with an attended version-PR flow, and gives the fork a changelog source of truth (`CHANGELOG.md` generated from `.tegami/*.md`).
- **candidates:** `tegami` `release-automation` `changelog` `version-pr` `release-scripts`
- **labels:** `release/pipeline`
- **port-risk:** medium — deletes `.github/workflows/publish.yml`, which upstream owns, and adds `scripts/tegami.mts`; any port that keeps GitHub Actions publishing must drop that deletion.

## 24. Release Motel 0.3.0 (first owned publish)

- **diff-id:** `785f94b50e` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `4aa65b5b6b056f682976fc5700ab8e173a8c816e` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5) · [diff](https://github.com/aryasaatvik/motel/commit/4aa65b5b6b056f682976fc5700ab8e173a8c816e)
  - `a803adb0a2c6c1d51a74bf8500aecbb25e8ddcbf` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5) · [diff](https://github.com/aryasaatvik/motel/commit/a803adb0a2c6c1d51a74bf8500aecbb25e8ddcbf)
- **implements:** Tegami version-PR output: consumes `.tegami/maintained-fork.md` into a new `CHANGELOG.md` (`## @aryasaatvik/motel@0.3.0`) covering fork ownership, the Effect-native CLI, LaunchAgent management and the Effect upgrade; writes `.tegami/publish-lock.yaml`; bumps `package.json` `0.2.6` -> `0.3.0`.
- **solves:** Produces the first publishable version under the new scope, which the attended first `npm publish` needs before npm trusted publishing can be configured against the repo.
- **candidates:** `release-versioning` `changelog` `publish-lock`
- **labels:** `release/version-bump`
- **port-risk:** low — `package.json` version, `CHANGELOG.md`, `.tegami/*` only.

## 25. Ignore the generated pkg.tgz archive

- **diff-id:** `c915b6157a` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `78493edfa0040ca381f8fc4f51c965e159e8b101` · 2026-07-26 · chore(release): ignore generated package archive · [diff](https://github.com/aryasaatvik/motel/commit/78493edfa0040ca381f8fc4f51c965e159e8b101)
  - `610cd1b2e9d4185dd447a6f790698dc6a0607058` · 2026-07-26 · chore(release): ignore generated package archive · [diff](https://github.com/aryasaatvik/motel/commit/610cd1b2e9d4185dd447a6f790698dc6a0607058)
- **implements:** Adds `pkg.tgz` to `.gitignore`.
- **solves:** `npm pack`/`bun pm pack` scratch artifacts from a local release were showing up as untracked files in the release worktree.
- **candidates:** `gitignore` `release-hygiene`
- **labels:** `release/identity`
- **port-risk:** low — `.gitignore` only.

## 26. Release Motel 0.3.1 (daemon stop fix)

- **diff-id:** `bd7c822de3` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `17fc1ab639ea9305ab6b6fee6e5ad36b526fbe21` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8) · [diff](https://github.com/aryasaatvik/motel/commit/17fc1ab639ea9305ab6b6fee6e5ad36b526fbe21)
  - `bec77875f49044a7335bd8c710a7efa58a1556a1` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8) · [diff](https://github.com/aryasaatvik/motel/commit/bec77875f49044a7335bd8c710a7efa58a1556a1)
- **implements:** Tegami version PR: consumes `.tegami/stop-unloaded-daemon.md` ("Stop detached daemons during LaunchAgent transitions") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, bumps `0.3.0` -> `0.3.1`.
- **solves:** Publishes the patch that makes `motel stop` terminate a verified detached daemon when the LaunchAgent plist exists but is not loaded.
- **candidates:** `release-versioning` `launchagent` `daemon-stop`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 27. Derive CLI version assertions from the manifest

- **diff-id:** `7dd7f4c9db` · **area:** `tests` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `7158b39acb026c50f273e7414d34643395efb40c` · 2026-07-26 · test(cli): derive version assertions from manifest (#6) · [diff](https://github.com/aryasaatvik/motel/commit/7158b39acb026c50f273e7414d34643395efb40c)
  - `2e0822372a807be7882c99a1f18f729e619bf7de` · 2026-07-26 · test(cli): derive version assertions from manifest (#6) · [diff](https://github.com/aryasaatvik/motel/commit/2e0822372a807be7882c99a1f18f729e619bf7de)
- **implements:** `src/motel.test.ts` imports `../package.json` with `{ type: "json" }`, computes `expectedVersion = \`${rootPackage.version}\n\`` and uses it for both the `--version`/`-v` assertions and the packed-binary assertion, replacing the hardcoded `"0.2.6\n"`.
- **solves:** Every version bump broke the fork's own test suite until someone edited two literals; the tests now follow the manifest through Tegami release bumps.
- **candidates:** `cli-contract-tests` `release-versioning`
- **labels:** `tooling/cli`
- **port-risk:** low — test file only, needs `resolveJsonModule`-style JSON import support that Bun provides.

## 28. Stop a detached daemon when the service is unloaded

- **diff-id:** `b23ffaadf9` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (3):**
  - `906656e5b4fadb76a8b7f2ad01fd4bd022d07b86` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load · [diff](https://github.com/aryasaatvik/motel/commit/906656e5b4fadb76a8b7f2ad01fd4bd022d07b86)
  - `a95c2b25243e407b5ddd4370c334b10e39362a08` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load (#7) · [diff](https://github.com/aryasaatvik/motel/commit/a95c2b25243e407b5ddd4370c334b10e39362a08)
  - `5b25d8bc42094a19c99a12c4557937a0300480be` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load (#7) · [diff](https://github.com/aryasaatvik/motel/commit/5b25d8bc42094a19c99a12c4557937a0300480be)
- **implements:** In `createMotelLifecycle`, `stop` now routes to `service.stop` only when `status.manager === "loaded"` and otherwise calls `daemon.stop`; the `route` helper still fails closed for divergent or unknown states. Adds `src/launchAgent.test.ts` coverage for an equivalent definition that is not loaded, and a `.tegami` patch note.
- **solves:** `motel stop` on an unloaded-but-installed service went to `service.stop`, which failed with "Cannot stop an absent, malformed, or divergent Motel service" and left a detached daemon — the transition state during the 0.3.0 cutover — running.
- **candidates:** `launchagent` `daemon-lifecycle` `service-transition`
- **labels:** `service/launchagent`
- **port-risk:** low — one `stop` branch in `src/launchAgent.ts` plus a `.tegami` note.

## 29. Release Motel 0.3.2 (ingest readiness)

- **diff-id:** `fd7531d907` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `804d62632b45946a1350f59fd1e630e401f9ab12` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9) · [diff](https://github.com/aryasaatvik/motel/commit/804d62632b45946a1350f59fd1e630e401f9ab12)
  - `2e8f329b132c848815be3d7247f2a38926c9a80c` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9) · [diff](https://github.com/aryasaatvik/motel/commit/2e8f329b132c848815be3d7247f2a38926c9a80c)
- **implements:** Tegami version PR consuming `.tegami/2026-08-11-ingest-readiness.md` ("Stabilize managed telemetry ingestion": managed services wait for trace/log readiness before reporting startup success, aborted requests no longer replace shared workers, SQLite init waits for writer locks) into `CHANGELOG.md`; bumps `0.3.1` -> `0.3.2`.
- **solves:** Ships the readiness/lock-ordering fixes so `motel start` no longer reports success against a store that cannot write.
- **candidates:** `release-versioning` `ingest-readiness` `worker-lifecycle`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 30. Wait for ingest readiness and stop churning the writer

- **diff-id:** `16ee9ae9b4` · **area:** `ingest` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (2):**
  - `11fb1365b096e79701693a2e61935928e35163e8` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion · [diff](https://github.com/aryasaatvik/motel/commit/11fb1365b096e79701693a2e61935928e35163e8)
  - `794435ca4a8a9400b2f5c100aa81cbac90932360` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion · [diff](https://github.com/aryasaatvik/motel/commit/794435ca4a8a9400b2f5c100aa81cbac90932360)
- **implements:** `src/launchAgent.ts` gains `probeDaemonIngest` (POST `{}` to `/v1/traces` and `/v1/logs` on 127.0.0.1:27686 with a 3s timeout) and a `waitForReady` loop (30s deadline, 100ms poll) requiring `health.running && health.managed` and a successful probe; `install`/`start`/`restart` return `readyStatus()` instead of `status`. `src/services/AsyncIngest.ts` and `src/services/TelemetryQuery.ts` replace `Effect.cachedInvalidateWithTTL(...)` with `Effect.cached` and drop the `onError` scope-close/invalidate, so one lazy writer generation per server scope. `src/services/TelemetryStore.ts` sets `PRAGMA busy_timeout = 15000` before header pragmas and no longer swallows SQLite lock errors during bootstrap.
- **solves:** A managed service reported success before it could ingest, and a storm of aborted client requests could invalidate a newer cached worker and orphan its SQLite writer/maintenance fibers; a writer starting during lock contention also continued with a half-initialised store.
- **candidates:** `ingest-readiness` `launchagent` `sqlite-busy-timeout` `worker-lifecycle`
- **labels:** `ingest/readiness`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md), [tim-smart](./tim-smart.md)
- **port-risk:** medium — spread across `src/launchAgent.ts`, two RPC service modules and `TelemetryStore.ts`; the `Effect.cached` change alters retry behaviour and collides with store work.

## 31. Pin @effect/platform-node-shared in the packaged dependency set

- **diff-id:** `35d6bcf583` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `deca1e99a384aa02d3a43a99f8226e8f34225c9d` · 2026-08-11 · fix(release): pin packaged Effect runtime · [diff](https://github.com/aryasaatvik/motel/commit/deca1e99a384aa02d3a43a99f8226e8f34225c9d)
  - `a5ebbcceecb481f15a0ca9d5411badb090040145` · 2026-08-11 · fix(release): pin packaged Effect runtime · [diff](https://github.com/aryasaatvik/motel/commit/a5ebbcceecb481f15a0ca9d5411badb090040145)
- **implements:** Adds `"@effect/platform-node-shared": "4.0.0-beta.101"` to `dependencies` in `package.json` and to the root workspace entry in `bun.lock`.
- **solves:** The package resolved a transitive `@effect/platform-node-shared` by hoisting, so a packed/installed binary could load a different Effect runtime generation than the rest of the tree.
- **candidates:** `dependency-bump` `effect-upgrade` `packaged-binary`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** low — two dependency lines, but the version must match whatever Effect beta the fork uses.

## 32. Upgrade Effect beta.101 to 4.0.0-rc.110

- **diff-id:** `e648852982` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `da2ce0d28057e42fd56500c233dd9a3c0deab0b9` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110 · [diff](https://github.com/aryasaatvik/motel/commit/da2ce0d28057e42fd56500c233dd9a3c0deab0b9)
  - `b0659fb2ea504e875be6061ea310a164d883bf48` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110 · [diff](https://github.com/aryasaatvik/motel/commit/b0659fb2ea504e875be6061ea310a164d883bf48)
- **implements:** Moves `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0-rc.110` in root, `web/package.json` and `bun.lock`; adds the `2026-08-23-effect-rc.md` changelog entry. Source adjustments: `src/mcp.ts` passes an explicit `protocols` list (`McpProtocol.v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05`) to `McpServer.layerStdio`, `src/services/ingestRpc.ts` and `src/services/queryRpc.ts` switch `Schema.TaggedErrorClass` to `Schema.TaggedError`, `src/motel.ts` gives `Flag.boolean("replace")` an explicit `Flag.withDefault(false)`, and `src/motel.test.ts` raises one timeout to 20s.
- **solves:** Leaves the beta line for published RC APIs — tagged errors, defaulted optional CLI booleans, and the MCP protocol adapter — that the CLI and MCP server had been working around.
- **candidates:** `effect-upgrade` `tagged-error` `mcp-protocol` `cli-flags`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — touches `src/mcp.ts`, `src/motel.ts`, `src/services/{ingestRpc,queryRpc}.ts`; the tagged-error and MCP protocol changes collide with any upstream Effect bump.

## 33. Release Motel 0.3.3 (Effect 4 RC)

- **diff-id:** `121d0e3976` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `a96d7d8d01819be945f03df5ad4089c032868e95` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10) · [diff](https://github.com/aryasaatvik/motel/commit/a96d7d8d01819be945f03df5ad4089c032868e95)
  - `4ab8ec432457b7f44d14bd5946f0e204fc2b4ceb` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10) · [diff](https://github.com/aryasaatvik/motel/commit/4ab8ec432457b7f44d14bd5946f0e204fc2b4ceb)
- **implements:** Tegami version PR consuming `.tegami/2026-08-23-effect-rc.md` ("Run Motel on Effect 4 RC", noting the MCP server advertises published protocol revisions and `service install` still treats `--replace` as optional) into `CHANGELOG.md`; bumps `0.3.2` -> `0.3.3`.
- **solves:** Publishes the rc.110 migration so downstream installs stop resolving a beta.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 34. Automate Tegami publishing in GitHub Actions on rc.112

- **diff-id:** `cae79ef118` · **area:** `release` · **upstream check:** gap (5% of added lines already in upstream tree)
- **commits (3):**
  - `7cc938d979b7d776647ba7f8857e575ca81a446f` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect · [diff](https://github.com/aryasaatvik/motel/commit/7cc938d979b7d776647ba7f8857e575ca81a446f)
  - `47027726d6235700b987173cd158d481ce55460d` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect (#11) · [diff](https://github.com/aryasaatvik/motel/commit/47027726d6235700b987173cd158d481ce55460d)
  - `a7e80b3708614fd608ecf2ccb019ba247d0557e9` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect (#11) · [diff](https://github.com/aryasaatvik/motel/commit/a7e80b3708614fd608ecf2ccb019ba247d0557e9)
- **implements:** Adds `.github/workflows/publish.yml` running on push to `dev` (`concurrency: publish`, pinned `actions/checkout`/`setup-bun`/`setup-node`, `bun install --frozen-lockfile`, then `bun run release:check && bun run tegami ci` with `GITHUB_TOKEN`), switches `ci.yml` from `main` to `dev`, and adds `npm.trustedPublish = { provider: "github", workflow: "publish.yml" }` to `scripts/tegami.mts`. Bumps `tegami` `1.2.6` -> `1.4.0` and the Effect family `4.0.0-rc.110` -> `4.0.0-rc.112` (root and web), with the `2026-08-30-effect-rc.md` changelog entry; `docs/release.md` and `AGENTS.md` are rewritten to describe OIDC trusted publishing with no `NPM_TOKEN`.
- **solves:** Removes the manually attended publish step: merging the Tegami version PR now publishes through npm trusted publishing from CI, and the trusted-publisher workflow filename is declared in the Tegami config rather than left implicit.
- **candidates:** `release-automation` `trusted-publishing` `github-actions` `effect-upgrade` `tegami`
- **labels:** `release/pipeline`
- **port-risk:** high — rewrites `.github/workflows/*` and `docs/release.md`/`AGENTS.md` release sections that upstream also edits, and assumes a `dev` default branch.

## 35. Release Motel 0.3.4 (CI publish path)

- **diff-id:** `16304ac135` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e08074e553161038b10dab054e3b42ddef10de9d` · 2026-08-30 · chore(release): prepare Motel 0.3.4 (#13) · [diff](https://github.com/aryasaatvik/motel/commit/e08074e553161038b10dab054e3b42ddef10de9d)
- **implements:** Tegami version PR consuming `.tegami/2026-08-30-effect-rc.md` ("Run Motel on Effect 4 RC 112" plus trusted publishing without `NPM_TOKEN`) into `CHANGELOG.md`; bumps `0.3.3` -> `0.3.4`.
- **solves:** First version published through the new `publish.yml` OIDC path instead of a local attended release.
- **candidates:** `release-versioning` `trusted-publishing`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 36. Allow release validation on non-tag workflows

- **diff-id:** `a5adeb5c4e` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `a79d3719cbef4d7e9998258e95045319ecdc8048` · 2026-08-30 · fix(release): allow validation on branch workflows · [diff](https://github.com/aryasaatvik/motel/commit/a79d3719cbef4d7e9998258e95045319ecdc8048)
  - `e254654bdf6e0604650df588310a334179a2e662` · 2026-08-30 · fix(release): allow validation on branch workflows (#12) · [diff](https://github.com/aryasaatvik/motel/commit/e254654bdf6e0604650df588310a334179a2e662)
- **implements:** In `scripts/validate-release.ts`, the tag-identity assertion now runs only when `process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_REF_TYPE === "tag"`.
- **solves:** `release:validate` failed on pull-request and branch CI runs because `GITHUB_ACTIONS` was true while `GITHUB_REF_NAME` was a branch, so validation could only be exercised on a release tag.
- **candidates:** `release-validation` `ci-workflows`
- **labels:** `release/pipeline`
- **port-risk:** low — one conditional in `scripts/validate-release.ts`.

## 37. Queue upstream maintenance fixes as a release note

- **diff-id:** `2fd5e20051` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0a364c891afef6cc71ba7972e091580319dee059` · 2026-09-07 · chore(release): queue upstream maintenance fixes · [diff](https://github.com/aryasaatvik/motel/commit/0a364c891afef6cc71ba7972e091580319dee059)
- **implements:** Adds `.tegami/2026-09-07-upstream-maintenance.md` (`patch`) describing the explicit-service-before-remembered-selection TUI fix, case-insensitive severity search, consistent severity stats/facets, and the matching severity index, with no code or version change.
- **solves:** Attaches the user-facing note to the maintenance work so the next `version:packages` run folds it into `CHANGELOG.md`; split out because the code landed in other commits.
- **candidates:** `changelog-entry` `tegami` `severity-search` `tui-service-selection`
- **labels:** `release/pipeline`
- **port-risk:** low — one `.tegami/*.md` file.

## 38. Release Motel 0.3.5 (severity and service selection)

- **diff-id:** `e1f8eb7c43` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `87a1bd81300ddece3d39f724336b7a2ed4579390` · 2026-09-07 · chore(release): prepare Motel 0.3.5 (#14) · [diff](https://github.com/aryasaatvik/motel/commit/87a1bd81300ddece3d39f724336b7a2ed4579390)
- **implements:** Tegami version PR consuming `.tegami/2026-09-07-upstream-maintenance.md` ("Honor explicit services and normalize severity queries") into `CHANGELOG.md`; bumps `0.3.4` -> `0.3.5`.
- **solves:** Publishes the TUI service-selection and severity-normalization fixes with their index.
- **candidates:** `release-versioning` `severity-search` `tui-service-selection`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 39. Release Motel 0.4.0 (readiness, bounded queries, retention)

- **diff-id:** `c2f7f13f16` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `2bcf61457e62d010ac2e0c341b44c3388270506a` · 2026-09-07 · chore(release): prepare Motel 0.4.0 (#19) · [diff](https://github.com/aryasaatvik/motel/commit/2bcf61457e62d010ac2e0c341b44c3388270506a)
- **implements:** Tegami version PR folding three pending entries (`.tegami/2026-09-07-ingest-readiness.md`, `2026-09-07-bounded-queries.md`, `2026-09-07-bounded-maintenance.md`) into `CHANGELOG.md`: `GET /api/readiness` + `motel status` diagnostics, atomic shared startup lock, bounded FIFO readonly queries with HTTP 503/504, TUI refresh coalescing, and checkpoint/retention batching. Bumps `0.3.5` -> `0.4.0` (minor for the new endpoint/semantic changes).
- **solves:** Publishes the 0.4.0 query-bounding and retention-release trio under one minor version so consumers can pin a coherent set.
- **candidates:** `release-versioning` `query-bounding` `readiness-endpoint` `size-eviction`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 40. Expose cached ingest readiness and contention diagnostics

- **diff-id:** `6e09ddde81` · **area:** `ingest` · **upstream check:** gap (11% of added lines already in upstream tree)
- **commits (4):**
  - `c4f21cd66ad1d29ed8b6cde94f9136dc0f8f3d7b` · 2026-09-07 · feat: expose cached ingestion readiness and contention diagnostics · [diff](https://github.com/aryasaatvik/motel/commit/c4f21cd66ad1d29ed8b6cde94f9136dc0f8f3d7b)
  - `663fb0bdb1353dc330c399471a883cd477bb9dc9` · 2026-09-07 · test: cover failed writer readiness and fixed contention workloads · [diff](https://github.com/aryasaatvik/motel/commit/663fb0bdb1353dc330c399471a883cd477bb9dc9)
  - `ebd1908c5b3e15670ce9c56b51a215e2c8a8c892` · 2026-09-07 · fix: preserve shared startup ownership and active maintenance diagnostics · [diff](https://github.com/aryasaatvik/motel/commit/ebd1908c5b3e15670ce9c56b51a215e2c8a8c892)
  - `02a2e9f728f363cb8a473bfc1a2d60ac62be3e3c` · 2026-09-07 · feat: expose cached ingestion readiness and contention diagnostics (#15) · [diff](https://github.com/aryasaatvik/motel/commit/02a2e9f728f363cb8a473bfc1a2d60ac62be3e3c)
- **implements:** Adds `src/ingestReadiness.ts` (`IngestReadiness` schema, `IngestProgress` counters, `WriterEvent` tagged union, `WriterDiagnostics` context reference) and publishes `ready`/`commit`/`maintenance`/`checkpoint` events from `telemetryWorker.ts` and `TelemetryStore.ts` over a per-process `BroadcastChannel` named via `MOTEL_INGEST_DIAGNOSTICS_CHANNEL`, consumed in `AsyncIngest.ts` to serve a dependency-free `readiness` effect. `localServer.ts` exposes `GET /api/readiness` (200 only for `ready`, else 503) with `readOtlpBody` now returning `{ payload, bytes }` so `ingestRpc`/`AsyncIngest` can track outstanding bytes, and `daemon.ts` folds the snapshot into `motel status` while `acquireStartupLock` publishes a complete lock via `fsp.link` plus a `.recovery` mkdir guard and `awaitExistingIngest` preserves (instead of stopping) a live-but-slow daemon. Refinements in the same squash: `IngestProgress` keeps a map of active maintenance operations and reports the oldest active one first, and `maintenance` events are emitted around the retention, reclaim and planner loops.
- **solves:** Liveness (`/api/health`, pid handshake) could not distinguish a healthy HTTP process from a wedged or overloaded SQLite writer, and concurrent `ensure()` starts could stop a daemon that was merely slow to ingest. This gives operators a cache-only readiness signal with queue age/bytes, commit progress, maintenance timing and checkpoint contention, plus atomic shared-lock startup.
- **candidates:** `ingest-readiness` `contention-diagnostics` `writer-diagnostics` `startup-lock` `daemon-status`
- **labels:** `ingest/readiness`
- **port-risk:** medium — rewrites `src/daemon.ts` startup/status paths and the `AsyncIngest.ts` client construction, which upstream 0.2.8 differs on (`Effect.cachedInvalidateWithTTL` vs `Effect.cached`), plus `localServer.ts`/`httpApi.ts`.

## 41. Bound retention work and defer checkpoints for readers

- **diff-id:** `a44c426a27` · **area:** `store` · **upstream check:** gap (1% of added lines already in upstream tree)
- **commits (5):**
  - `d9aec4cb1e45cb2a1441f62a869aa8452206ef1b` · 2026-09-07 · fix: bound retention work and defer checkpoints for readers · [diff](https://github.com/aryasaatvik/motel/commit/d9aec4cb1e45cb2a1441f62a869aa8452206ef1b)
  - `17c9c7075fa0b1314a4ad4cf5bfe2a0335a1077a` · 2026-09-07 · test: capture maintenance timing during shared workload benchmarks · [diff](https://github.com/aryasaatvik/motel/commit/17c9c7075fa0b1314a4ad4cf5bfe2a0335a1077a)
  - `b0b73461e19b45dd78666294f60fcc39c6fdec7d` · 2026-09-07 · fix: verify active spans before eviction and finish legacy repair · [diff](https://github.com/aryasaatvik/motel/commit/b0b73461e19b45dd78666294f60fcc39c6fdec7d)
  - `9ed236aba848e591dfdf4ae20a42e3d2a0b37228` · 2026-09-07 · fix: retain repair high-water marks for newly encountered rows · [diff](https://github.com/aryasaatvik/motel/commit/9ed236aba848e591dfdf4ae20a42e3d2a0b37228)
  - `4980d5ad2b0ec4cb3fbf759760e040b6f8f51cf6` · 2026-09-07 · fix: bound retention and avoid blocking writer checkpoints (#16) · [diff](https://github.com/aryasaatvik/motel/commit/4980d5ad2b0ec4cb3fbf759760e040b6f8f51cf6)
- **implements:** Adds `src/services/retention.ts`: `installRetentionSchema` creates `retention_traces`/`retention_logs` markers, `span_search_rows`/`log_search_rows` identity maps, `retained_spans`/`retained_trace_summaries`/`retained_logs` views and partial indexes; `retainBatch` marks whole traces/logs atomically then drains dependent rows under a split row budget; `repairSearchRows` cursor-walks legacy orphan/FTS rows; `checkpointPassive` + `mergeFts` replace the old RESTART/TRUNCATE checkpoint and swallowing `merge` loop. `TelemetryStore.ts` rewrites `cleanupExpired`/`reclaimSpace` on top of it, routes every read through the `retained_*` views, returns early from reclaim when `checkpoint().deferred`, and replaces the fixed `Schedule.spaced` loop with a self-scheduling loop that retries at 100 ms while work is pending; new `MOTEL_OTEL_RETENTION_ROW_BATCH` (default 1000) in `config.ts`. The `(#16)` squash also carries `b0b7346` (partial index + `NOT EXISTS` span check so upgrade-era summaries cannot evict active spans, and `repairSearchRows` marks a table `complete`) and `9ed236a` (repair only scans rowids above its high-water mark so idle passes write nothing), plus benchmark maintenance sampling in `scripts/bench-shared-daemon.ts`.
- **solves:** Retention deleted in large unbounded transactions and forced `wal_checkpoint(RESTART/TRUNCATE)`, blocking on readers and starving the writer, while a fixed vacuum budget leaked freelist pages and half-deleted traces were visible mid-eviction. Bounded, crash-resumable eviction with hidden in-progress markers and PASSIVE checkpoints keeps writers responsive under a held reader.
- **candidates:** `bounded-retention` `size-eviction` `wal-checkpoint` `maintenance-batching` `retention-repair` `schema-views`
- **labels:** `store/retention-blocking`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — introduces `src/services/retention.ts` and rewrites ~300 lines of `TelemetryStore.ts` query paths plus `config.ts`; no other fork slice touches `retention.ts`, but any `TelemetryStore.ts` change collides.

## 42. Bound query work and terminate cancelled SQLite readers

- **diff-id:** `88db0bb2a0` · **area:** `query` · **upstream check:** gap (5% of added lines already in upstream tree)
- **commits (2):**
  - `ac8dde6d025200e0a0ef5cc83b1afc363ddece13` · 2026-09-07 · perf: bound telemetry queries and cancel executing readers · [diff](https://github.com/aryasaatvik/motel/commit/ac8dde6d025200e0a0ef5cc83b1afc363ddece13)
  - `22c701b79b543a430f353a59b7044091a9f1d397` · 2026-09-07 · perf: bound query work and terminate cancelled SQLite readers (#18) · [diff](https://github.com/aryasaatvik/motel/commit/22c701b79b543a430f353a59b7044091a9f1d397)
- **implements:** Adds `src/services/queryScheduler.ts` (FIFO admission with `capacity` from `MOTEL_OTEL_QUERY_CAPACITY`, per-request `MOTEL_OTEL_QUERY_DEADLINE_MS`, abort/deadline → `SIGKILL` of the readonly child process) and `src/services/telemetryQueryProcess.ts` (Bun.spawn IPC shim owning a worker so a native SQLite call can be interrupted). `queryRpc.ts` drops the RPC group for `QueryRequest`/`QueryReply` schemas plus `QueryOverloaded`/`QueryDeadlineExceeded`/`QueryUnavailable`; `telemetryQueryWorker.ts` becomes a raw `postMessage` loop over `TelemetryStoreReadonly`; `TelemetryQuery.ts` drives the scheduler through `Effect.tryPromise`. `httpApi.ts` adds `QueryFailures` (503 overloaded/unavailable, 504 deadline) to every query endpoint, `localServer.ts` maps them via `queryErrorResponse` and sets `idleTimeout`, and the TUI loaders abort in-flight fetches on refresh/cancel.
- **solves:** A single long SQLite query in the readonly worker blocked the event loop and could not be cancelled, so one expensive search stalled every other request and a dead worker stayed dead. This bounds concurrency, enforces a deadline, and lets cancellation actually reclaim the process and its WAL snapshot.
- **candidates:** `query-bounding` `query-deadline` `reader-cancellation` `query-capacity` `query-worker`
- **labels:** `query/event-loop-blocking`
- **port-risk:** medium — replaces the RPC-based `queryRpc.ts`/`telemetryQueryWorker.ts`/`TelemetryQuery.ts` triple and touches `httpApi.ts`, `localServer.ts`, `config.ts`, and TUI loader/cache files.

## 43. Align documented Bun requirement with engines.bun

- **diff-id:** `3f40d66837` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `60564fa71ba06cfc433eb05537b659717b2da847` · 2026-09-10 · docs: align Bun requirement with package engines (#20) · [diff](https://github.com/aryasaatvik/motel/commit/60564fa71ba06cfc433eb05537b659717b2da847)
- **implements:** Changes one `README.md` line from "Bun v1.1 or newer" to "matching `package.json` `engines.bun` (`>=1.3.0`)", making the manifest the single source of truth rather than repeating a version number in prose.
- **solves:** Installers were told Bun 1.1 was enough while `engines.bun` already required `>=1.3.0`.
- **candidates:** `docs-bun-version` `readme`
- **labels:** `docs`
- **port-risk:** low — one `README.md` line.

## 44. Upgrade Effect rc.112 to 4.0.0-rc.117

- **diff-id:** `072f247589` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `bf4e9d45ba452c8fdca03566dcf5a45fd361c497` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117 · [diff](https://github.com/aryasaatvik/motel/commit/bf4e9d45ba452c8fdca03566dcf5a45fd361c497)
  - `1a52e70347fb57b8d721e8dfb0853eb5c3b8ffc7` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117 (#21) · [diff](https://github.com/aryasaatvik/motel/commit/1a52e70347fb57b8d721e8dfb0853eb5c3b8ffc7)
- **implements:** Moves the Effect family from `4.0.0-rc.112` to `4.0.0-rc.117` and `@effect/language-service` `0.87.1` -> `0.87.2`. Code adaptation: `src/cli.ts` renames CLI constructors to PascalCase (`Argument.string`->`Argument.String`, `Argument.integer`->`Argument.Int`, `Argument.choice`->`Argument.Literals`), `src/motel.ts` uses `Flag.Boolean`, `src/mcp.ts` replaces `Logger.consolePretty({ stderr: true })` with `Layer.merge(Logger.layer([Logger.consolePretty()]), Layer.succeed(Logger.LogToStderr, true))`, and `RpcSerialization.layerMsgPack` provisions are dropped from `src/services/AsyncIngest.ts` and `src/services/telemetryWorker.ts`. Adds `.tegami/2026-09-24-effect-rc117.md`. The #21 variant additionally carries the worker-handshake `Latch`/`Scope.addFinalizer` code because its branch base predated it; that hunk belongs to the ingest slice, not this bump.
- **solves:** Hosts overriding `effect` to rc.113+ crashed at startup with `Argument.string is not a function`; MCP logs were being written to stdout and corrupting the stdio protocol.
- **candidates:** `effect-upgrade` `cli-constructors` `mcp-logging` `rpc-serialization`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** high — `src/cli.ts`, `src/motel.ts`, `src/mcp.ts` and both RPC service files; any upstream port that also renames CLI arguments or fixes MCP logging will conflict, and the `AsyncIngest` hunk overlaps another slice's commit.

## 45. Release Motel 0.5.0 (rc.117)

- **diff-id:** `2feeb14bf9` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `096a4c5ecfca627dbd0c93375d2f9539649765b6` · 2026-09-24 · chore(release): prepare Motel 0.5.0 (#22) · [diff](https://github.com/aryasaatvik/motel/commit/096a4c5ecfca627dbd0c93375d2f9539649765b6)
- **implements:** Tegami version PR consuming `.tegami/2026-09-24-effect-rc117.md` ("Run on Effect 4.0.0-rc.117", naming the `Argument.string` startup crash and MCP logs moving to stderr) into `CHANGELOG.md`; bumps `0.4.0` -> `0.5.0`.
- **solves:** Publishes the rc.117 fix as a minor so consumers regaining the startup crash can pin past it.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 46. Wait for the worker handshake before closing the writer

- **diff-id:** `33a293edea` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `a77d4efa3a7ad019eafbc9a950b217c0d16f9fa1` · 2026-09-24 · fix(ingest): wait for the writer handshake before closing it · [diff](https://github.com/aryasaatvik/motel/commit/a77d4efa3a7ad019eafbc9a950b217c0d16f9fa1)
- **implements:** In `src/services/AsyncIngest.ts`, adds a `Latch` per spawned ingest worker that opens on the worker's first `message` (or `error`/`close`) and registers `Scope.addFinalizer(clientScope, handshake.await |> Effect.timeoutOption("5 seconds"))` after the RPC protocol's own finalizers so shutdown runs before them.
- **solves:** Effect's worker close message is only delivered after the platform handshake, so a shutdown during worker startup dropped it and the finalizer waited five seconds before killing the worker. Shutdown now waits for the handshake and closes the writer gracefully.
- **candidates:** `writer-handshake` `worker-shutdown` `graceful-stop`
- **labels:** `ingest/shutdown-race`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md), [tim-smart](./tim-smart.md)
- **port-risk:** low — a single `AsyncIngest.ts` edit, though that file already diverges upstream in the same function.

## 47. Upgrade Effect rc.117 to stable 4.0.0

- **diff-id:** `3e0b1d790b` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `4df88a85a41ea3b4cdebeb93116c70babaf23307` · 2026-10-01 · chore(deps): upgrade to stable Effect v4 · [diff](https://github.com/aryasaatvik/motel/commit/4df88a85a41ea3b4cdebeb93116c70babaf23307)
  - `d8d927cc875200d3e3bfeb37bb07da251b7d02b2` · 2026-10-01 · chore(deps): upgrade to stable Effect v4 (#23) · [diff](https://github.com/aryasaatvik/motel/commit/d8d927cc875200d3e3bfeb37bb07da251b7d02b2)
- **implements:** Pins `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0` in root, `web/package.json` and `bun.lock`, and mechanically rewrites 21 files to the un-prefixed module paths that stable v4 promotes: `effect/unstable/cli` -> `effect/cli` (`src/cli.ts`, `src/motel.ts`), `effect/unstable/httpapi` -> `effect/http-api` and `effect/unstable/http/*` -> `effect/http/*` (`src/httpApi.ts`, `src/localServer.ts`), `effect/unstable/ai` -> `effect/ai` (`src/mcp.ts`), `effect/unstable/rpc/*` -> `effect/rpc/*` (`src/services/{AsyncIngest,ingestRpc,telemetryWorker}.ts`), `effect/unstable/reactivity/*` -> `effect/reactivity/*` (`src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts`, three `web/src/pages/*.tsx`). Docs follow (`AGENTS.md`, `skills/motel-debug/references/effect.md`) and `.tegami/effect-v4-stable.md` is added.
- **solves:** Ends the `unstable/` import surface and the pinned-RC install story; stable v4 moves those modules to top-level paths, so the fork would not typecheck against the release otherwise.
- **candidates:** `effect-upgrade` `effect-module-paths` `stable-v4`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** high — 21 files of import rewrites across `src/` and `web/src/`; every upstream file that still imports `effect/unstable/*` collides.

## 48. Release Motel 0.5.1 (stable Effect v4)

- **diff-id:** `a81a8ffe7c` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `80d7f90af4f767326f14313d400047c18b3c5780` · 2026-10-03 · chore(release): prepare Motel 0.5.1 (#24) · [diff](https://github.com/aryasaatvik/motel/commit/80d7f90af4f767326f14313d400047c18b3c5780)
- **implements:** Tegami version PR consuming `.tegami/effect-v4-stable.md` ("Use stable Effect v4") into `CHANGELOG.md`; bumps `0.5.0` -> `0.5.1`.
- **solves:** Publishes the stable-v4 migration as a patch so installs stop resolving an RC.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 49. Bound span search replacement and legacy mapping repair

- **diff-id:** `5a81d12b6f` · **area:** `search` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (3):**
  - `61f8bca79f9c02060d4c678ad58e279ea0c4ad5a` · 2026-10-21 · fix(telemetry): bound span search replacement by batch size · [diff](https://github.com/aryasaatvik/motel/commit/61f8bca79f9c02060d4c678ad58e279ea0c4ad5a)
  - `893a297f42072e43204e52cf6fca21ba24a42c3f` · 2026-10-21 · fix(retention): bound initial span mapping repair · [diff](https://github.com/aryasaatvik/motel/commit/893a297f42072e43204e52cf6fca21ba24a42c3f)
  - `876376b7539aec1cb154efa665d9e73acb119949` · 2026-10-22 · fix(telemetry): bound span search replacement by batch size (#25) · [diff](https://github.com/aryasaatvik/motel/commit/876376b7539aec1cb154efa665d9e73acb119949)
- **implements:** `src/services/retention.ts` gains `SPAN_SEARCH_MAPPING_READY_KEY` and a `spanMappingTarget` parser; `installRetentionSchema` seeds the marker as `complete` or `repairing:<last span_operation_fts rowid>`, and `repairSearchRows` scans only up to that fixed target row, advancing `repairing:<n>` and returning whether the span mapping is still pending. `TelemetryStore.ts` wraps operation-search replacement in a single `updateSpanOperationSearch` transaction chunked at 500, and when the marker is `complete` deletes FTS rows through `span_search_rows` (`deleteMappedSpanOperationSearch`) instead of scanning `span_operation_fts` by `(trace_id, span_id)`; the retention loop switches to the 100 ms cadence while `spanMappingPending`.
- **solves:** Replacing an operation name scanned retained FTS history, so ingest slowed as history grew, and a large backfill could roll back only part of a batch. Fixed-range, resumable repair plus rowid-mapped deletes keeps ingestion O(rows touched) and makes the FTS row and its mapping update atomic.
- **candidates:** `span-search-mapping` `fts-batching` `retention-repair` `search-index`
- **labels:** `store/search-index-repair`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [msutkowski](./msutkowski.md)
- **port-risk:** medium — extends `src/services/retention.ts` and the ingest/`updateSpanOperationSearchMany` path in `TelemetryStore.ts`; depends on change 2 landing first.

## 50. Release Motel 0.5.2 (trace search ingest index)

- **diff-id:** `29aba5fba0` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `92db3f0a3a42aacd5bb0bd4344e527fb6eee3099` · 2026-10-22 · chore(release): prepare Motel 0.5.2 (#26) · [diff](https://github.com/aryasaatvik/motel/commit/92db3f0a3a42aacd5bb0bd4344e527fb6eee3099)
- **implements:** Tegami version PR consuming `.tegami/trace-search-ingestion.md` ("Keep trace ingestion fast as history grows": index-backed row mappings replace the span operation search entries, with a repair step for existing databases and atomic rollback on failed index updates) into `CHANGELOG.md`; bumps `0.5.1` -> `0.5.2`.
- **solves:** Publishes the ingestion-speed fix that previously degraded as retained history grew.
- **candidates:** `release-versioning` `trace-search-index` `ingest-throughput`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 51. Require Bun 1.4.4 for tooling and runtime

- **diff-id:** `fb12a9444d` · **area:** `platform` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ed96dbb645449ec4aa00d192687a9aed6b33ccfc` · 2026-10-22 · chore(tooling): require Bun 1.4.4 (#27) · [diff](https://github.com/aryasaatvik/motel/commit/ed96dbb645449ec4aa00d192687a9aed6b33ccfc)
- **implements:** Adds `"packageManager": "bun@1.4.4"` and raises `engines.bun` from `>=1.3.0` to `>=1.4.4` in `package.json`; switches both `/.github/workflows/ci.yml` and `publish.yml` from a hardcoded bun version to `bun-version-file: package.json`; updates the `README.md` install one-liner to `curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.4"` and the requirement line to `>=1.4.4`; adds `.tegami/bun-1-4-4.md`.
- **solves:** CI, release and the documented install command could each run a different Bun, so a Bun 1.4.4-only behaviour could pass locally and fail in CI; the manifest now pins one version for all three.
- **candidates:** `bun-version-pin` `engines-field` `ci-toolchain`
- **labels:** `deps/toolchain-pin`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** medium — `package.json` `engines`/`packageManager`, both workflows and `README.md` install docs; collides with any port that keeps `setup-bun: latest`.

## 52. Document every motel environment variable and URL resolution

- **diff-id:** `e7e5b12433` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6d53c7d182106ef817de3edde2f1d190592b990b` · 2026-10-25 · docs: document motel environment variables (#29) · [diff](https://github.com/aryasaatvik/motel/commit/6d53c7d182106ef817de3edde2f1d190592b990b)
- **implements:** Rewrites the `AGENTS.md` "Env Vars" section and adds a "## Configuration" section plus a 22-row variable table to `README.md`. Documents the real precedence `MOTEL_OTEL_BASE_URL` -> `MOTEL_OTEL_QUERY_URL` -> `MOTEL_OTEL_COLLECTOR_URL` -> `http://127.0.0.1:27686`, the host/port defaulting rules in `src/config.ts` versus `src/daemon.ts`, blank/non-numeric/non-positive integer handling, `MOTEL_URL` for the MCP client, the query capacity/deadline caps, and that `MOTEL_OTEL_MAX_DB_SIZE_MB` is an active-data target computed as `(page_count - freelist_count) * page_size` rather than a file-size cap.
- **solves:** `MOTEL_OTEL_COLLECTOR_URL`, `MOTEL_URL`, `MOTEL_OTEL_QUERY_CAPACITY` and `MOTEL_OTEL_QUERY_DEADLINE_MS` were undocumented, and the old list implied `MOTEL_OTEL_HOST`/`PORT` were independent when they derive from the base URL.
- **candidates:** `env-vars-docs` `url-resolution` `readme` `agents-doc`
- **labels:** `docs`
- **port-risk:** low — `README.md` and `AGENTS.md` prose only (no code), but large enough that upstream doc edits collide.

## 53. Release Motel 0.5.3 (Bun 1.4.4)

- **diff-id:** `301044472a` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ace8d59c1acba577f6722b7b264d5e85ea133438` · 2026-10-27 · chore(release): prepare Motel 0.5.3 (#28) · [diff](https://github.com/aryasaatvik/motel/commit/ace8d59c1acba577f6722b7b264d5e85ea133438)
- **implements:** Tegami version PR consuming `.tegami/bun-1-4-4.md` ("Require Bun 1.4.4") into `CHANGELOG.md`; bumps `0.5.2` -> `0.5.3`.
- **solves:** Publishes the raised Bun floor as a patch so the package metadata stops advertising `>=1.3.0`.
- **candidates:** `release-versioning` `bun-version-pin`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 54. Release Motel 0.5.4 (LaunchAgent retention env)

- **diff-id:** `f2121f2de2` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `3b8ece5790f2942ff04617a0ac47fcf7d252f537` · 2026-10-30 · chore(release): prepare Motel 0.5.4 (#31) · [diff](https://github.com/aryasaatvik/motel/commit/3b8ece5790f2942ff04617a0ac47fcf7d252f537)
- **implements:** Tegami version PR consuming `.tegami/launchagent-retention-env.md` ("Keep retention settings in the LaunchAgent": `motel service install` writes retention values such as `MOTEL_OTEL_MAX_DB_SIZE_MB`/`MOTEL_OTEL_RETENTION_HOURS` into the plist, `service install --replace` preserves installed values, and `service status` reports mismatches) into `CHANGELOG.md`; bumps `0.5.3` -> `0.5.4`.
- **solves:** Publishes the fix for retention settings being silently dropped when the daemon runs under the LaunchAgent.
- **candidates:** `release-versioning` `launchagent` `retention-config`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 55. Carry retention settings into the LaunchAgent plist

- **diff-id:** `4b65b020f4` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `96590f0397800741e9428acc09011a934f85b717` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent · [diff](https://github.com/aryasaatvik/motel/commit/96590f0397800741e9428acc09011a934f85b717)
  - `ff807c9a8daf64462daa637fc6d5518a4c6f1578` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent (#30) · [diff](https://github.com/aryasaatvik/motel/commit/ff807c9a8daf64462daa637fc6d5518a4c6f1578)
- **implements:** `src/launchAgent.ts` adds `LAUNCH_AGENT_RETENTION_KEYS` (`MOTEL_OTEL_MAX_DB_SIZE_MB`, `MOTEL_OTEL_RETENTION_HOURS|INTERVAL_SECONDS|LOG_BATCH|ROW_BATCH|TRACE_BATCH`), `retentionEnvironment` (trimmed, only when set), `withInstalledRetention` (carry installed values the install environment omits), `requireValidRetention` (`/^[1-9]\d*$/`), and per-key `EnvironmentVariables.<name>` drift in `compareLaunchAgent` instead of one opaque `EnvironmentVariables` field. README documents `MOTEL_OTEL_MAX_DB_SIZE_MB=4096 motel service install --replace`; a test cross-checks the key list against every `process.env.MOTEL_OTEL_RETENTION_*`/`MAX_DB_SIZE_MB` read in `src/config.ts`.
- **solves:** `service install` rebuilt `EnvironmentVariables` from a fixed key set, so a reinstall or upgrade silently dropped hand-set retention knobs and the store reverted to defaults.
- **candidates:** `launchagent` `retention-config` `service-drift`
- **labels:** `service/launchagent`
- **port-risk:** medium — depends on `buildLaunchAgentSpec`/`compareLaunchAgent`/`install` in `src/launchAgent.ts` and on the exact `MOTEL_OTEL_RETENTION_*` names in `src/config.ts`.

## 56. Release Motel 0.5.5 (oldest-first size eviction)

- **diff-id:** `56e013f5a5` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `017857e5924df762ea975e19fdb16ffef8cb4660` · 2026-10-31 · chore(release): prepare Motel 0.5.5 (#34) · [diff](https://github.com/aryasaatvik/motel/commit/017857e5924df762ea975e19fdb16ffef8cb4660)
- **implements:** Tegami version PR consuming `.tegami/size-eviction-oldest-first.md` ("Evict the oldest telemetry first when the database is over its size cap": age-ordered removal of traces and logs once `MOTEL_OTEL_MAX_DB_SIZE_MB` is exceeded) into `CHANGELOG.md`; bumps `0.5.4` -> `0.5.5`.
- **solves:** Publishes the fix where all logs became eligible at once under size pressure, so fresh logs vanished within milliseconds while older spans kept the database full.
- **candidates:** `release-versioning` `size-eviction` `retention`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 57. Queue the service-discovery speedup release note

- **diff-id:** `96422f9af1` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c289e5aa3cfe12354647c54150c6b70127ae3988` · 2026-10-31 · docs(release): note service discovery speedup · [diff](https://github.com/aryasaatvik/motel/commit/c289e5aa3cfe12354647c54150c6b70127ae3988)
- **implements:** Adds `.tegami/list-services-skip-scan.md` (`patch`) describing that service listing reads one index entry per service instead of every span and log in the lookback window, so `/api/services` and the TUI auto-refresh stay inside the query deadline; no code or version change.
- **solves:** The index-based service discovery change had no changelog entry, so the next version PR would have shipped it silently.
- **candidates:** `changelog-entry` `service-discovery` `query-bounding`
- **labels:** `docs`
- **port-risk:** low — one `.tegami/*.md` file.

## 58. Release Motel 0.5.6 (index-backed service discovery)

- **diff-id:** `49510a2fc2` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9b2ec8192d7bd708d77ecf8d927c17d0a6d5c0e1` · 2026-10-31 · chore(release): prepare Motel 0.5.6 (#36) · [diff](https://github.com/aryasaatvik/motel/commit/9b2ec8192d7bd708d77ecf8d927c17d0a6d5c0e1)
- **implements:** Tegami version PR consuming `.tegami/list-services-skip-scan.md` ("Keep service discovery fast on large stores") into `CHANGELOG.md`; bumps `0.5.5` -> `0.5.6`.
- **solves:** Publishes the `/api/services` fix that previously exceeded the query deadline on multi-GB stores and starved queued searches.
- **candidates:** `release-versioning` `service-discovery`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 59. Release Motel 0.5.7 (bounded facets, warm query process)

- **diff-id:** `e3fc06b6c0` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `5a47ba40c29199d29fafd17de33b91543a397f8d` · 2026-10-31 · chore(release): prepare Motel 0.5.7 (#39) · [diff](https://github.com/aryasaatvik/motel/commit/5a47ba40c29199d29fafd17de33b91543a397f8d)
- **implements:** Tegami version PR folding two entries (`.tegami/bounded-facets.md`, `.tegami/query-warm-on-abort.md`) into `CHANGELOG.md`: the log service facet counts through an index and the attribute-key picker ranks keys over the newest 500 traces, and a client disconnect/timeout no longer kills the readonly query process (only a query overrunning `MOTEL_OTEL_QUERY_DEADLINE_MS` restarts it). Bumps `0.5.6` -> `0.5.7`.
- **solves:** Publishes the two latency fixes that took 5s and 10-43s queries down to tens of milliseconds and removed the cold-restart cascade behind short-timeout clients.
- **candidates:** `release-versioning` `bounded-facets` `query-worker-lifecycle`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 60. Release Motel 0.5.8 (AI span index)

- **diff-id:** `a0c4a9384f` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0070d5575183cb3062703c7cd036cf0ccd9752e1` · 2026-10-31 · chore(release): prepare Motel 0.5.8 (#41) · [diff](https://github.com/aryasaatvik/motel/commit/0070d5575183cb3062703c7cd036cf0ccd9752e1)
- **implements:** Tegami version PR consuming `.tegami/ai-calls-index.md` ("Index AI spans for AI-call queries": `/api/ai/calls` and stats seek a partial index over `ai.*` spans instead of scanning every span in the lookback window, built once on first start under the write lock) into `CHANGELOG.md`; bumps `0.5.7` -> `0.5.8`.
- **solves:** Publishes the fix for `/api/ai/calls` taking ~6s on a 4GB store with no AI traffic and blocking searches queued behind it.
- **candidates:** `release-versioning` `ai-calls-index` `query-bounding`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 61. Evict the oldest telemetry first under size pressure

- **diff-id:** `c7580e6ed8` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (3):**
  - `8406402b5321293d3fef3319342cd2afa824edc1` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure · [diff](https://github.com/aryasaatvik/motel/commit/8406402b5321293d3fef3319342cd2afa824edc1)
  - `3a9da822223fcc5cb2ec1ca89ef14b7b11ed305b` · 2026-10-31 · test(retention): pin age order across interleaved partial size passes · [diff](https://github.com/aryasaatvik/motel/commit/3a9da822223fcc5cb2ec1ca89ef14b7b11ed305b)
  - `624c3139bd9cbfd9c209c54eafe07776e500102a` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure (#32) · [diff](https://github.com/aryasaatvik/motel/commit/624c3139bd9cbfd9c209c54eafe07776e500102a)
- **implements:** In `retainBatch` (`src/services/retention.ts`), size-only trace selection is gated by the timestamp of the oldest unmarked log, and a new `sizeCutoff()` returns one millisecond past the newest marked trace or the oldest eligible trace so log marking under `oversized` uses `Math.max(cutoff, sizeCutoff())` instead of `Number.MAX_SAFE_INTEGER`. The added test interleaves 20 traces of 8 spans with 20 logs, runs partial size passes, and asserts no unseen older telemetry of either kind is hidden while newer telemetry stays visible.
- **solves:** When the DB exceeded `MOTEL_OTEL_MAX_DB_SIZE_MB`, every log became eligible at once, so fresh logs were deleted within milliseconds while older spans kept the file full. Eviction now advances a shared age frontier across traces and logs.
- **candidates:** `size-eviction` `oldest-first-eviction` `retention-ordering`
- **labels:** `store/eviction-order`
- **Overlap:** [`retention`](../overlaps.md#retention) — also implemented in [UsefulSoftwareCo](./usefulsoftwareco.md), [msutkowski](./msutkowski.md)
- **port-risk:** low — a self-contained patch to `retainBatch` in `src/services/retention.ts`; requires change 2.

## 62. List services with an index skip-scan

- **diff-id:** `2a7bd000b1` · **area:** `query` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (2):**
  - `f756be90a0c0576649c5fafa4b865d2e5a25adf0` · 2026-10-31 · fix(query): list services with an index skip-scan · [diff](https://github.com/aryasaatvik/motel/commit/f756be90a0c0576649c5fafa4b865d2e5a25adf0)
  - `9dc681312016b4544ee87675bf4471769ed0a4fc` · 2026-10-31 · fix(query): list services with an index skip-scan (#35) · [diff](https://github.com/aryasaatvik/motel/commit/9dc681312016b4544ee87675bf4471769ed0a4fc)
- **implements:** Adds `listServicesSql(hasRetention)` in `src/services/TelemetryStore.ts`: two `WITH RECURSIVE` CTEs (`span_services`, `log_services`) walk distinct `service_name` values upward with `MIN(service_name)`, and each candidate is kept only if an `EXISTS` probe hits `spans INDEXED BY idx_spans_service_time` / `logs INDEXED BY idx_logs_service_time` with `start_time_ms`/`timestamp_ms >= ?`. Because `INDEXED BY` cannot name a view, the probes re-apply the `retention_traces` / `retention_logs` `NOT EXISTS` filters inline, replacing the old `SELECT service_name FROM retained_spans … UNION … retained_logs` scan in `listServices`. Tests assert log-only activity is listed, stale-only is not, and an `EXPLAIN QUERY PLAN` shows the two index seeks and no `SCAN spans|logs`.
- **solves:** `listServices` read every span and log row in the lookback window through the retention views — 5 s+ on a 4.3 GB store — so `/api/services` and the TUI 5 s auto-refresh blew `QUERY_DEADLINE` through Motel's single serial query lane, delaying every queued search.
- **candidates:** `service-list-skip-scan` `query-bounding` `serial-query-lane` `sqlite-query-plan` `retention-views`
- **labels:** `query/service-list-scan`
- **port-risk:** medium — rewrites `listServices` in `src/services/TelemetryStore.ts` and hard-codes the existing `idx_spans_service_time` / `idx_logs_service_time` index names and retention table names, so it collides with any other TelemetryStore service-discovery or schema change.

## 63. Keep the query process warm on caller aborts

- **diff-id:** `c9116d8840` · **area:** `query` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (3):**
  - `d50de2a066a09f5b50249e0a2a9e3368c3a0df7a` · 2026-10-31 · fix(query): keep the query process warm on caller aborts · [diff](https://github.com/aryasaatvik/motel/commit/d50de2a066a09f5b50249e0a2a9e3368c3a0df7a)
  - `5c5d7beb4981e197d899d456a24b98cd2c855ec8` · 2026-10-31 · test(query): cover aborts during query process startup (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/5c5d7beb4981e197d899d456a24b98cd2c855ec8)
  - `88612b3cdfba9942ae4133e252a341dd632b2b56` · 2026-10-31 · fix(query): keep the query process warm on caller aborts (#37) · [diff](https://github.com/aryasaatvik/motel/commit/88612b3cdfba9942ae4133e252a341dd632b2b56)
- **implements:** Adds an `abandoned` flag to `Pending` in `src/services/queryScheduler.ts`. `QueryScheduler.cancel` now, for the active entry and any error other than `QueryDeadlineExceeded` while not closed, rejects the caller immediately and marks the entry abandoned instead of SIGKILLing the worker; the dispatch loop returns early after `generation.ready` when `entry.abandoned` is set, so the query keeps its admission slot and deadline and only a deadline overrun retires the process. `queryScheduler.test.ts` gains a `medium`/`pid` worker method, a test that an abort releases the caller in <100 ms while the reader stays held until the deadline, a warm-pid reuse test, and a slow-start worker test proving an abort during startup is never dispatched yet the process stays warm. The `(greptile)` commit is the startup-abort test, folded into #37.
- **solves:** Any caller abort (client disconnect, short client timeout) SIGKILLed the sole readonly query process, so the next request paid a cold respawn that could itself outlast a short timeout — a self-sustaining cascade where every following search timed out and 3 s/5 s requests dominated the daemon.
- **candidates:** `query-process-lifecycle` `query-deadline` `caller-abort` `query-scheduler` `worker-respawn`
- **labels:** `query/process-warm`
- **port-risk:** low — self-contained in `src/services/queryScheduler.ts` plus its own test file; no store, HTTP, or schema coupling.

## 64. Bound log-service and attribute-key facet cost

- **diff-id:** `2f1fd7e486` · **area:** `query` · **upstream check:** gap (23% of added lines already in upstream tree)
- **commits (3):**
  - `561364e815746455f3b70bc2a575b7217488429f` · 2026-10-31 · fix(query): bound log service and attribute-key facet cost · [diff](https://github.com/aryasaatvik/motel/commit/561364e815746455f3b70bc2a575b7217488429f)
  - `1ff452fae66cee91ec7a159aa855996a64df867d` · 2026-10-31 · fix(query): read log facet totals and hidden rows in one statement (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/1ff452fae66cee91ec7a159aa855996a64df867d)
  - `0e92a564f9ad8643cffc57aa67b4a993a6b93795` · 2026-10-31 · fix(query): bound log service and attribute-key facet cost (#38) · [diff](https://github.com/aryasaatvik/motel/commit/0e92a564f9ad8643cffc57aa67b4a993a6b93795)
- **implements:** In `listFacets` (`src/services/TelemetryStore.ts`) the `logs`/`service` branch now counts `FROM logs INDEXED BY idx_logs_service_time GROUP BY service_name` and, after the `(greptile)` follow-up, subtracts eviction-hidden rows in the same statement via `LEFT JOIN (… retention_traces/retention_logs …) AS hidden`, filtering `total.count - COALESCE(hidden.count,0) > 0` and applying `LIMIT` at SQL level. The `traces`/`attribute_keys` branch wraps the trace pre-filter in `ORDER BY started_at_ms DESC, trace_id DESC LIMIT ${ATTRIBUTE_KEY_SAMPLE_TRACES}` with a new `ATTRIBUTE_KEY_SAMPLE_TRACES = 500` constant, so key ranking runs over the newest 500 in-window traces. New tests cover eviction-adjusted counts and the 500-trace sampling boundary.
- **solves:** The log service facet read every log row in the window (5.2 s) and the attribute-key picker aggregated every span attribute on every in-window trace (9.8 s warm, 43 s cold) on a 4.3 GB store; either one held the serial query lane past its deadline.
- **candidates:** `facet-bounding` `attribute-key-facet` `log-service-facet` `eviction-visibility` `query-bounding`
- **labels:** `query/facet-cost`
- **port-risk:** medium — edits both `listFacets` branches in `src/services/TelemetryStore.ts` and depends on `idx_logs_service_time` plus the `retention_traces`/`retention_logs` tables; collides with any facet or retention work, and the 500-trace cap is a deliberate semantics change (keys only on older traces disappear from the picker).

## 65. Add a partial index for AI-call span queries

- **diff-id:** `920ab26cb3` · **area:** `store` · **upstream check:** gap (12% of added lines already in upstream tree)
- **commits (3):**
  - `237ec7722c1f600da78ac26f6b966771f6b0c36d` · 2026-10-31 · fix(query): index AI spans for AI-call queries · [diff](https://github.com/aryasaatvik/motel/commit/237ec7722c1f600da78ac26f6b966771f6b0c36d)
  - `21f7996cd9ab937e5bb3de61e1239a12e5462edb` · 2026-10-31 · fix(query): let trace-scoped AI queries use the trace index (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/21f7996cd9ab937e5bb3de61e1239a12e5462edb)
  - `0afcd97e2e5ce127a9df7175ca22959595a0c491` · 2026-10-31 · fix(query): index AI spans for AI-call queries (#40) · [diff](https://github.com/aryasaatvik/motel/commit/0afcd97e2e5ce127a9df7175ca22959595a0c491)
- **implements:** Writer startup in `makeTelemetryStoreEffect` creates `idx_spans_ai_time ON spans(start_time_ms DESC) WHERE operation_name LIKE 'ai.%'`; a reader that opens a store whose writer predates it detects the index in `sqlite_master` (`hasAiIndex`) and keeps the unindexed `retained_spans` source. `buildAiWhereClauses` now returns `{source, clauses, params}` and selects `spans AS s INDEXED BY idx_spans_ai_time` plus an inline `retention_traces` `NOT EXISTS` only when the index exists and the query is not trace-scoped (the `(greptile)` commit added that `!input.traceId` routing so trace lookups keep `idx_spans_trace_time`); `searchAiCalls` and both `aiCallStats` shapes consume the returned source. Tests check the index DDL, run a readonly reader on a `VACUUM INTO` copy with the index dropped to prove the fallback path, and assert trace-scoped results match the full search.
- **solves:** AI-call search and stats filtered on `operation_name LIKE 'ai.%'`, which no index covered, so each call read every span in the lookback window — 6 s returning nothing on a 4.3 GB store — holding the serial query lane long enough to delay or time out queued searches.
- **candidates:** `ai-call-index` `partial-index` `schema-migration` `ai-call-search` `sqlite-index` `query-plan`
- **labels:** `query/ai-index`
- **Overlap:** [`ai-call-index`](../overlaps.md#ai-call-index) — also implemented in [notkadez](./notkadez.md)
- **port-risk:** high — a schema migration at writer startup in `src/services/TelemetryStore.ts` plus a rewrite of `buildAiWhereClauses` consumed by `searchAiCalls` and both `aiCallStats` branches; first start on a large store holds the write lock while building the index and ingest waits on its 15 s busy timeout.

## 66. Upgrade Effect family 4.0.0 to 4.1.2

- **diff-id:** `2a830bdefa` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `1322d0e948274bc65b3c59434738bf45bcd79f86` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2 · [diff](https://github.com/aryasaatvik/motel/commit/1322d0e948274bc65b3c59434738bf45bcd79f86)
  - `09d705328f788d50d3918e182685cc918202d62d` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2 (#42) · [diff](https://github.com/aryasaatvik/motel/commit/09d705328f788d50d3918e182685cc918202d62d)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` from `4.0.0` to `4.1.2` in root, `web/package.json` and `bun.lock`, with the `.tegami/effect-4-1-2.md` changelog entry. No source changes — the 4.0 -> 4.1 patch line needed none.
- **solves:** Picks up the 4.1 fix line for the runtime, OTEL integration and web client after the 4.0.0 stable pin.
- **candidates:** `effect-upgrade` `effect-4-1`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** low — three manifests and the lockfile.

## 67. Release Motel 0.5.9 (Effect 4.1.2)

- **diff-id:** `39b5be60c1` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9973cf81a77cf4832edad15ba6ddccd0c045169f` · 2026-11-03 · chore(release): prepare Motel 0.5.9 (#44) · [diff](https://github.com/aryasaatvik/motel/commit/9973cf81a77cf4832edad15ba6ddccd0c045169f)
- **implements:** Tegami version PR consuming `.tegami/effect-4-1-2.md` ("Update to Effect 4.1.2") into `CHANGELOG.md`; bumps `0.5.8` -> `0.5.9`.
- **solves:** Publishes the 4.1.2 dependency move as a patch.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 68. Give the Effect upgrade note a changelog heading

- **diff-id:** `51e0caf3e5` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `da77cb3e3f3bfdd967b1edd3ad326d58422aec82` · 2026-11-03 · fix(release): make Effect upgrade note discoverable (#43) · [diff](https://github.com/aryasaatvik/motel/commit/da77cb3e3f3bfdd967b1edd3ad326d58422aec82)
- **implements:** Adds the missing `### Update to Effect 4.1.2` heading to `.tegami/effect-4-1-2.md`; the frontmatter `packages: { "@aryasaatvik/motel": patch }` mapping is unchanged.
- **solves:** Tegami 1.4.0 ignores changelog bodies without a Markdown heading, so the Effect 4.1.2 note produced no version bump; the release preview now predicts 0.5.8 → 0.5.9.
- **candidates:** `release-changelog` `tegami` `effect-upgrade`
- **labels:** `docs` `release/pipeline`
- **port-risk:** low — a two-line docs change scoped to the fork's `.tegami` release tooling.

## 69. Accept compatible Effect 4.x releases with ^4.1.2

- **diff-id:** `ac504de2eb` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `fce2bd16a98f07f3c0f4699cecd0b1f2e1c11182` · 2026-11-04 · chore(deps): accept compatible Effect releases (#45) · [diff](https://github.com/aryasaatvik/motel/commit/fce2bd16a98f07f3c0f4699cecd0b1f2e1c11182)
- **implements:** Changes the `effect` and four `@effect/*` runtime specifiers from exact `4.1.2` to `^4.1.2` in root and `web/package.json` (lockfile still resolves 4.1.2); `@effect/language-service` stays pinned because it is tooling with an independent version line. Adds `.tegami/effect-caret-ranges.md`.
- **solves:** A consumer that installed Motel and moved to a later Effect patch got a second nested `effect` copy (or had to add `overrides`) because the exact pin could not satisfy both; caret ranges let Bun/hoisting share the consumer's copy.
- **candidates:** `effect-upgrade` `dependency-ranges` `dedupe`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](../overlaps.md#effect-upgrade) — also implemented in [fbehrens](./fbehrens.md), [jyecusch](./jyecusch.md), [maxandron](./maxandron.md), [meeladdawood](./meeladdawood.md), [notkadez](./notkadez.md), [phall1](./phall1.md), [timothy-taylor](./timothy-taylor.md)
- **port-risk:** low — dependency specifiers only; note that widening to `^` means an upstream type break in a later 4.x reaches consumers without a Motel release.

## 70. Release Motel 0.5.10 (Effect caret ranges)

- **diff-id:** `bf0985d883` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `baa8d2ba77dfd587d9ad3b4683fbbdaaa1f82a7b` · 2026-11-04 · Version Packages · [diff](https://github.com/aryasaatvik/motel/commit/baa8d2ba77dfd587d9ad3b4683fbbdaaa1f82a7b)
  - `2d69949daccab89190f85f81119921f73a7b109f` · 2026-11-04 · chore(release): prepare Motel 0.5.10 (#46) · [diff](https://github.com/aryasaatvik/motel/commit/2d69949daccab89190f85f81119921f73a7b109f)
- **implements:** The same Tegami version-PR diff under both its bot subject ("Version Packages") and the merged PR subject: consumes `.tegami/effect-caret-ranges.md` ("Accept compatible Effect releases") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, and bumps `0.5.9` -> `0.5.10`.
- **solves:** Publishes the caret-range change so consumers stop pulling a duplicate `effect`.
- **candidates:** `release-versioning` `dependency-ranges`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

## 71. Reconcile API, service and verification docs

- **diff-id:** `f2eade0dc2` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `1b44dff96832705df9fe1f97aed4004334e4ca22` · 2026-11-16 · docs: reconcile API, service, and verification guidance · [diff](https://github.com/aryasaatvik/motel/commit/1b44dff96832705df9fe1f97aed4004334e4ca22)
- **implements:** Corrects three doc surfaces against the code. `AGENTS.md`: `bun run typecheck` covers `src/` only and `web/` needs `bun run web:typecheck`, adds `bun run release:check` as the full gate, and replaces the three-test inventory with the real boundaries (store/protocol, pure logic, runtime-lifecycle contracts) plus a warning that `src/ui/*.repro.test.ts` are no-op passes without `tuistory`. `README.md`: states the installed macOS LaunchAgent pins `MOTEL_RUNTIME_DIR` to `~/.local/state/motel` so `XDG_STATE_HOME` does not move an installed service's data, and splits `GET /api/spans/<span-id>` from the new `/logs` route. `docs/release.md`: records that `publish.yml` triggers on every push to `dev`, not only a version change, so a non-version run still executes `tegami ci`.
- **solves:** The docs claimed typecheck covered the web UI, listed `tuistory` tests as real coverage, and implied the publish workflow only ran for version PRs — all of which mislead a maintainer verifying or releasing.
- **candidates:** `docs-verification` `api-docs` `launchagent-runtime-dir` `release-docs`
- **labels:** `docs`
- **port-risk:** low — `AGENTS.md`, `README.md`, `docs/release.md` prose only; no code.

