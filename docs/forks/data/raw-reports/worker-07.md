# aryasaatvik — arya-cli-service

input-commits: 36
logical-changes: 27
sha-check: 36/36

## 1. Turn src/cli.ts query commands into Effect Command leaves

diff-id: 4c0dcca534
area: cli
commits:
- `e387f51250a7e86124c69b25b7f90c974ebf968c` · 2026-07-23 · refactor(cli): migrate telemetry query commands
implements: Rewrites `src/cli.ts` from a `process.argv` switch into `Command.make` leaves built with `Argument.string`, `Argument.integer`, `Argument.choice` and `Argument.variadic`, exported as `queryCommands`. Each handler runs a `TelemetryStoreReadonly` effect through `queryRuntime.runPromise` with `References.MinimumLogLevel = "None"`, prints JSON via `Console.log`, and disposes the runtime in `Effect.ensuring`; free-form operands are decoded by `parseSearchSpans` and `attributeFiltersFromArgs`.
solves: Removes the hand-rolled argv router so query commands are declared data with per-argument validation (`trace-stats` aggregation and `facets` type become `Argument.choice`) instead of usage strings thrown at runtime.
overlap-candidates: effect-cli, cli-command-tree, argument-validation
port-risk: low — single file (`src/cli.ts`) plus its `queryFilters.js` imports, but it deletes every existing export shape.

## 2. Route the motel executable through one Effect command tree

diff-id: ff59b2b637
area: cli
commits:
- `882e595026771f2babba9f29410fd64a003c5ab3` · 2026-07-23 · refactor(cli): compose Effect command tree
implements: Replaces the `src/motel.ts` argv switch with a root `Command.make("motel")` whose subcommands are `tui`, `daemon` (alias `start`), `status`, `stop`, `restart`, `server`, `mcp` plus `...queryCommands`, executed by `Command.run(motel, { version: packageJson.version })` under `BunServices.layer` and a `CliOutput.layer` whose `formatVersion` emits the bare version. `package.json` scripts and `AGENTS.md` now invoke `src/motel.ts`; bare `motel` and `tui` lazily import `./index.js`, and `restart` becomes daemon-only.
solves: One native help/version/error surface for the published binary instead of two divergent argument parsers, and makes `motel restart` stop relaunching the TUI as a side effect.
overlap-candidates: effect-cli, cli-command-tree, package-bins
port-risk: medium — rewrites `src/motel.ts`, all `package.json` scripts, and AGENTS.md command docs; collides with any other CLI/script work.

## 3. Reject malformed attribute-filter operands at parse time

diff-id: 07d57d1233
area: cli
commits:
- `c0c7778eab9e2b1a923c6dff5bf22371df16c5c0` · 2026-07-23 · fix(cli): validate attribute filter operands
implements: Adds `searchOperand`, a `Argument.string(...).pipe(Argument.mapTryCatch(...), Argument.variadic)` that throws `attribute filters must use attr.<key>=<value>` for tokens starting with `attr.` that `isAttributeFilterToken` rejects, and applies it to the variadic args of `search-spans`, `search-traces`, `trace-stats`, `search-logs` and `log-stats` in `src/cli.ts`.
solves: A typo like `attr.bad` used to be treated as a service name and silently returned nothing; it is now a parse error with the correct usage.
overlap-candidates: cli-validation, attribute-filters, effect-cli
port-risk: low — additive in `src/cli.ts`, depends on `queryFilters.ts` being present.

## 4. Add subprocess contract tests for the motel executable

diff-id: 0dd6ba1407
area: tests
commits:
- `21dea6de80e1f42fce0cb410f2dbe199d65d6f07` · 2026-07-23 · test(cli): prove installed command contracts
implements: New `src/motel.test.ts` spawns `bun run src/motel.ts` and asserts root/leaf `--help`, `--version`/`-v` output equals `0.2.6`, unknown-subcommand and bad-enum exit codes with usage on stdout and the message on stderr, JSON-only `endpoints` output, clean MCP startup for both `motel mcp` and `src/mcp.ts`, a foreground `server` that serves `/api/health` then dies on SIGTERM, and `bun pm pack` → temp-prefix install → installed `motel --version`/`motel-mcp`.
solves: Protects the published binary's observable contract (help text, bare version, silent stdio for MCP, isolated install) rather than only unit-testing internals.
overlap-candidates: cli-contract-tests, packed-binary-check, mcp-stdio
port-risk: low — new file only, but it asserts the literal `0.2.6` version and needs `bun pm pack` to work.

## 5. Build the CLI runtime layers once per run

diff-id: 2666987dd8
area: cli
commits:
- `63cb3aae7558fd4c6d885b7f588782abbbeccab6` · 2026-07-23 · fix(cli): compose runner services once
implements: In `src/motel.ts`, collapses `Effect.provide(BunServices.layer)` and `Effect.provide(output)` into a single `Effect.provide(Layer.mergeAll(BunServices.layer, output))`.
solves: Chained `provide` calls build each layer graph separately, which duplicated expensive Bun services and stdout/output wiring for every `Command.run`.
overlap-candidates: effect-layer-composition, effect-cli
port-risk: low — three lines in `src/motel.ts`.

## 6. Land the Effect CLI branch as PR #2 (squash merge)

diff-id: e260238c25
area: cli
commits:
- `96e8426d11a5ca4ce96934aaa7759995e100f014` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2)
- `0abff9a76744478d3124e0979986722cc587330e` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2)
implements: Squash-merge of the `refactor/effect-cli` branch (entries 1-5 above) onto a newer base; `src/cli.ts`, `src/motel.ts`, `src/motel.test.ts`, `package.json` scripts and `AGENTS.md` are byte-identical to the branch tip `63cb3aae`. It also carries the dependency work the branch needed: `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` 4.0.0-beta.90 → 4.0.0-beta.101, `@effect/language-service` → 0.87.1, the matching `web/package.json` and `bun.lock` entries, and `Schema.Unknown` → `Schema.Any` for the `QueryRpcs.query` success schema.
solves: Puts the command tree on the base the rest of the fork builds from, and moves the fork onto the Effect beta whose `effect/unstable/cli` API the refactor depends on.
overlap-candidates: effect-cli, effect-upgrade, dependency-bump
port-risk: medium — touches `bun.lock`, root and `web/package.json` plus `src/services/queryRpc.ts`; the Effect beta bump will collide with any other dependency work.

## 7. Add the LaunchAgent spec, plist renderer and manager

diff-id: 937d80dd4c
area: daemon
commits:
- `ae1a425c9e31125a034b7c1ca2b411904c881a5b` · 2026-07-23 · feat(service): define LaunchAgent contract
implements: New `src/launchAgent.ts` defining `buildLaunchAgentSpec` (label `dev.motel.local-server`, `gui/<uid>` domain/target, `~/Library/LaunchAgents/<label>.plist`, `programArguments` = `~/.bun/bin/bun ~/.bun/bin/motel server`, `MOTEL_*`/`PATH` environment, `RunAtLoad`/`KeepAlive`/`ProcessType: Background`), `renderLaunchAgentPlist` XML with escaping, `inspectLaunchAgentJson` + `compareLaunchAgent` field-by-field plist comparison, an injectable `LaunchAgentOperations` port, and `createLaunchAgentManager` exposing `inspect/status/install/uninstall/start/stop/restart` over `launchctl bootstrap|enable|kickstart|bootout|print` and `plutil -convert json`, writing the plist atomically via temp file + rename. `createMotelLifecycle` routes start/status/stop/restart to the agent when the definition is installed; `src/launchAgent.test.ts` (191 lines) drives every path through the operation harness.
solves: Gives Motel a real per-user launchd service instead of only the detached `Bun.spawn` daemon, so telemetry ingestion survives logout/reboot and restarts on crash.
overlap-candidates: launchagent, service-management, macos-platform, daemon-lifecycle
port-risk: medium — two new files only, but it depends on `createDaemonManager`, `MOTEL_VERSION`/registry, and later entries rewrite it heavily.

## 8. Expose the lifecycle as `motel service` subcommands

diff-id: 4e5b854039
area: cli
commits:
- `70285a58cbae51e79657404fd8641bed425a59f9` · 2026-07-23 · feat(service): route daemon lifecycle through launchd
implements: In `src/motel.ts`, replaces direct `ensureManagedDaemon`/`getManagedDaemonStatus`/`stopManagedDaemon` calls with `createMotelLifecycle()`'s `start`/`status`/`stop`/`restart`, and adds a `service` command group with `install` (`Flag.boolean("replace")`), `status` and `uninstall` built from `createLaunchAgentManager()`. `src/motel.test.ts` asserts `motel service install --help` prints `--replace`.
solves: Makes top-level `start/stop/status/restart` supervisor-aware and gives users an explicit install/uninstall path for the per-user agent.
overlap-candidates: launchagent, cli-command-tree, service-management
port-risk: medium — `src/motel.ts` is also being edited by the CLI entries; depends on entry 7 existing.

## 9. Fail closed when the service definition is divergent

diff-id: 6e30d27a98
area: daemon
commits:
- `0effd1f1adfec0fbb84725bf2d62d86d01e2f635` · 2026-07-23 · fix(service): protect supervised daemon lifecycle
implements: `readInspection` now runs `plutil` through `optional` and returns `{kind:"malformed", message}` with the stderr instead of throwing; `status` always probes `launchctl print` so `manager` is `loaded`/`not-loaded`; `uninstall` boots out a loaded orphan whose plist is already gone (target-form `bootout`) and reports `removed` from the pre-bootout state. `createMotelLifecycle` gains a `route` helper that fails with an actionable `LaunchAgentError` when the definition is divergent or an orphan job is loaded, instead of silently signalling the PID.
solves: A stale or hand-edited plist used to make `motel stop` kill a KeepAlive-managed child that launchd immediately respawned; the CLI now reports drift and tells the user to `motel service install --replace`.
overlap-candidates: launchagent, fail-closed-routing, service-drift
port-risk: medium — concentrated in `src/launchAgent.ts`, but rewrites the routing contract that entries 11-13 build on.

## 10. Assert the Effect command tree in release validation

diff-id: acb35907af
area: release
commits:
- `eda00f30a43c947baf9df86e96b45a3b57b33cbc` · 2026-07-23 · fix(release): validate Effect CLI help
implements: `scripts/validate-release.ts` now requires the packed binary's `--help` to contain `motel <subcommand>`, `daemon, start` and `service` instead of only `motel daemon`.
solves: The old assertion only passed with the hand-written usage text, so it would have failed (or passed vacuously) after the Effect command tree landed.
overlap-candidates: release-validation, effect-cli
port-risk: low — one assertion in `scripts/validate-release.ts`.

## 11. Restrict service management to macOS hosts

diff-id: a80a0e0296
area: platform
commits:
- `1b04a71f4e2c7cdeb0d1a0cda0e994df5430cd92` · 2026-07-23 · fix(service): keep detached lifecycle portable
implements: Adds `platform: process.platform` to `LaunchAgentOperations` and `available` plus a `macOnly` wrapper to `createLaunchAgentManager`, so every manager effect fails with `Motel service management is available only on macOS LaunchAgent hosts.` off darwin; `createMotelLifecycle` gates the whole launchd branch on `service.available` and falls back to the detached manager.
solves: Prevents `launchctl`/`plutil` spawns and bogus plist paths on Linux/Windows, where the fork must keep working with the detached daemon.
overlap-candidates: launchagent, cross-platform, daemon-lifecycle
port-risk: low — additive guard inside `src/launchAgent.ts`.

## 12. Require a target bootout before mutating the service

diff-id: 5057a2a5c8
area: daemon
commits:
- `56b38617a4c58b3a80298f18d53bb078ceadc9ea` · 2026-07-23 · fix(service): require bootout before replacement
implements: In `src/launchAgent.ts`, `install`, `stop` and `uninstall` now probe `launchctl print <target>` and, when loaded, run `required(..., "bootout", spec.target)` — the target form, not `bootout <domain> <plistPath>` — before bootstrapping, unlinking or writing; `uninstall` returns `removed` from the booleans it captured before bootout.
solves: `bootout <domain> <path>` silently no-ops when the plist on disk has already diverged from the loaded job, leaving a loaded job the following `bootstrap`/`unlink` could not replace; the target form always addresses the loaded job and a failed bootout now aborts the mutation.
overlap-candidates: launchagent, launchctl-bootout, service-drift
port-risk: low — one file, but it changes install/uninstall ordering that later entries assume.

## 13. Isolate the LaunchAgent from custom runtime directories

diff-id: 6cd46b9b91
area: daemon
commits:
- `33dc8f51dfe0f5f14f1a8211edda3e7420fc61fc` · 2026-07-23 · fix(service): isolate LaunchAgent lifecycle
implements: Adds `usesLaunchAgentRuntime(runtimeDirectory)` (a custom `MOTEL_RUNTIME_DIR` never equals the spec working directory), gates `createMotelLifecycle` on `service.available && usesLaunchAgentRuntime(...)`, preflights the two `programArguments` executables in `install`, and makes `restart` bootstrap first when the job is not loaded. `StartupGate.startDaemon` becomes `lifecycle.start` and gains `src/StartupGate.test.ts`.
solves: A test or packaged-release run with an isolated state directory was inspecting and controlling the user's real global LaunchAgent; it now uses the detached manager and never touches the plist.
overlap-candidates: launchagent, runtime-isolation, daemon-lifecycle
port-risk: medium — `src/launchAgent.ts`, `src/StartupGate.tsx`, two test files; the TUI entry point is shared.

## 14. Route TUI conflict recovery through the service

diff-id: d1e7a9ca8f
area: tui
commits:
- `750de55667d21579c5b0a835047b5d0ccffaf66b` · 2026-07-23 · fix(tui): protect supervised conflict recovery
implements: `stopConflictingDaemon` in `src/StartupGate.tsx` becomes exported and takes injectable `service`/`createManager` options; when the runtime is a LaunchAgent runtime and `service.available`, it reads the service status and calls `service.stop` if the loaded job's `health.pid` matches the conflicting PID, otherwise falls through to a scoped `createDaemonManager(...).stop`. `src/StartupGate.test.ts` covers the matching and non-matching PID paths.
solves: The startup conflict screen used to signal whatever PID owned the port, which for a KeepAlive-managed child meant killing a process launchd would respawn; the loaded job is now stopped through launchd.
overlap-candidates: launchagent, tui-startup-gate, conflict-recovery
port-risk: medium — `src/StartupGate.tsx` is the TUI bootstrap path; conflicts with any StartupGate change.

## 15. Fail closed when service inspection errors

diff-id: c2c442948e
area: tui
commits:
- `38623be0a9804698fbfcd92e48209e1956dff0f1` · 2026-07-23 · fix(tui): fail closed on service inspection
implements: Replaces `.catch(() => null)` in `stopConflictingDaemon` with a catch that throws `Refusing detached recovery until Motel LaunchAgent ownership can be inspected: …`, and adds a test asserting no `daemon:stop` event fires.
solves: An unreadable plist or failing `launchctl print` used to be treated as "not supervised", so conflict recovery signalled a PID it could not prove it owned.
overlap-candidates: launchagent, fail-closed-routing, tui-startup-gate
port-risk: low — six lines in `src/StartupGate.tsx` plus a test.

## 16. Move startup lifecycle helpers out of the TUI module

diff-id: 3821e405aa
area: tui
commits:
- `6576d6d51e1cac55a26e4cc734f30e7dc86033f8` · 2026-07-23 · fix(test): isolate startup lifecycle helpers
implements: Extracts `startDaemon`, `stopConflictingDaemon`, `parsePort` and the `ConflictStatus` type from `src/StartupGate.tsx` into new `src/startupLifecycle.ts` (48 lines, no JSX), and points `src/StartupGate.test.ts` at the new module.
solves: `bun test` importing a `.tsx` module pulled in `@opentui/react` and the whole App tree for four pure helpers; tests now load a JSX-free module.
overlap-candidates: tui-startup-gate, module-split, test-isolation
port-risk: low — pure move, but any branch touching `src/StartupGate.tsx` conflicts on the deleted block.

## 17. Treat unknown launchctl state as an error

diff-id: b243a6026c
area: daemon
commits:
- `9cc8ac30e963f437ededafeaf76cbbbae3e28876` · 2026-07-23 · fix(service): fail closed on uncertain ownership
implements: Adds `launchctlState` in `src/launchAgent.ts` (exit 0 → `loaded`; exit 113 or `ESRCH`/`Could not find service`/`No such process` → `not-loaded`; anything else → `unknown`) and `requireKnownLaunchctlState`, which throws `Unable to determine Motel LaunchAgent state from launchctl…`; install/start/stop/restart/uninstall and the lifecycle `route`/`status` all go through it. `usesLaunchAgentRuntime` is widened to compare runtime dir, database path, base/query URL, host and port against the spec, honouring `XDG_STATE_HOME` and every `MOTEL_OTEL_*` override, and `startupLifecycle` refuses recovery for a loaded job belonging to another PID or an unknown state.
solves: Any non-zero `launchctl print` used to mean "not loaded", so a permission error or launchd hiccup could be read as "safe to signal directly"; unknown now aborts the mutation with a diagnostic.
overlap-candidates: launchagent, fail-closed-routing, runtime-isolation
port-risk: medium — rewrites status derivation and every mutation entry point in `src/launchAgent.ts`; touches `src/startupLifecycle.ts`.

## 18. Refuse recovery while a service definition exists

diff-id: 72b91b5484
area: tui
commits:
- `54cc2faa2b6aba95510078ed0f28400c9e4c3fe9` · 2026-07-23 · fix(tui): require absent service before recovery
implements: `stopConflictingDaemon` in `src/startupLifecycle.ts` adds a third guard after the loaded/unknown checks: if `serviceStatus?.configuration !== "missing"` it throws `Refusing detached recovery while a Motel LaunchAgent definition is present.` The test helper `serviceStatus` gains `configuration`/`manager` overrides plus a not-loaded-but-present case.
solves: A present-but-unloaded definition was still treated as absent, letting the TUI kill a detached daemon that launchd would take over on the next load.
overlap-candidates: launchagent, conflict-recovery, fail-closed-routing
port-risk: low — three lines in `src/startupLifecycle.ts` plus tests.

## 19. Load an equivalent unloaded definition instead of no-op

diff-id: b03fd2489a
area: daemon
commits:
- `8a6e8f10d17fe8b329fa81919f484429c01a880d` · 2026-07-24 · fix(service): reconcile linked LaunchAgent installs (greptile)
implements: In `src/launchAgent.ts`, `install` no longer returns early on `comparison.kind === "equivalent"`; it reads the manager state first, returns unchanged only when loaded, and otherwise runs `requireExecutables()` then `bootstrap`/`enable`/`kickstart` without rewriting the plist. The executable preflight moves into `requireExecutables()` and its message points at `~/.bun/bin/bun` and `bun link` for `~/.bun/bin/motel`. README gains a "macOS service from the maintained checkout" section documenting `bun install`, `web:build`, `bun link`, `motel service install`.
solves: A definition written by an earlier install stayed unloaded after `motel service install` claimed success, because the equivalent check short-circuited before launchd was touched; also documents the `bun link` topology the pinned paths require.
overlap-candidates: launchagent, service-install, documentation
port-risk: low — one install branch plus README, though it assumes `requireExecutables` and `launchctlState` from earlier entries.

## 20. Land the LaunchAgent branch as PR #3 (squash merge)

diff-id: a8c558801b
area: daemon
commits:
- `b741ae24bd1e916ee9610e4286e5c6c7723468f9` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3)
- `7398a29853c344ac01b9f7ae4ac88718f52d622f` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3)
implements: Squash-merge of the `feat/launchagent` stack (entries 7-19) onto `96e8426d11`; `src/launchAgent.ts` (462 lines), `src/launchAgent.test.ts` (430), `src/startupLifecycle.ts`, `src/StartupGate.tsx`, `src/StartupGate.test.ts`, `src/motel.ts`, `src/motel.test.ts`, `README.md` and `scripts/validate-release.ts` end byte-identical to the branch tip `8a6e8f10d1`.
solves: Lands the whole service feature on the CLI base; the commit message documents the contract — pinned `~/.bun/bin` executables, equivalent-loaded no-op, divergent/orphan/unknown states failing closed, macOS-only boundary, and exact-identity gating so packaged-release runs never control user service state.
overlap-candidates: launchagent, service-management, macos-platform, daemon-lifecycle
port-risk: high — nine files including the TUI entry point and release validation; it is the landed form of ten other entries and should be ported as one unit.

## 21. Derive CLI version assertions from the manifest

diff-id: 7dd7f4c9db
area: tests
commits:
- `7158b39acb026c50f273e7414d34643395efb40c` · 2026-07-26 · test(cli): derive version assertions from manifest (#6)
- `2e0822372a807be7882c99a1f18f729e619bf7de` · 2026-07-26 · test(cli): derive version assertions from manifest (#6)
implements: `src/motel.test.ts` imports `../package.json` with `{ type: "json" }`, computes `expectedVersion = \`${rootPackage.version}\n\`` and uses it for both the `--version`/`-v` assertions and the packed-binary assertion, replacing the hardcoded `"0.2.6\n"`.
solves: Every version bump broke the fork's own test suite until someone edited two literals; the tests now follow the manifest through Tegami release bumps.
overlap-candidates: cli-contract-tests, release-versioning
port-risk: low — test file only, needs `resolveJsonModule`-style JSON import support that Bun provides.

## 22. Stop a detached daemon when the service is unloaded

diff-id: b23ffaadf9
area: daemon
commits:
- `906656e5b4fadb76a8b7f2ad01fd4bd022d07b86` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load
- `a95c2b25243e407b5ddd4370c334b10e39362a08` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load (#7)
- `5b25d8bc42094a19c99a12c4557937a0300480be` · 2026-07-26 · fix(service): stop detached daemon before LaunchAgent load (#7)
implements: In `createMotelLifecycle`, `stop` now routes to `service.stop` only when `status.manager === "loaded"` and otherwise calls `daemon.stop`; the `route` helper still fails closed for divergent or unknown states. Adds `src/launchAgent.test.ts` coverage for an equivalent definition that is not loaded, and a `.tegami` patch note.
solves: `motel stop` on an unloaded-but-installed service went to `service.stop`, which failed with "Cannot stop an absent, malformed, or divergent Motel service" and left a detached daemon — the transition state during the 0.3.0 cutover — running.
overlap-candidates: launchagent, daemon-lifecycle, service-transition
port-risk: low — one `stop` branch in `src/launchAgent.ts` plus a `.tegami` note.

## 23. Wait for ingest readiness and stop churning the writer

diff-id: 16ee9ae9b4
area: ingest
commits:
- `11fb1365b096e79701693a2e61935928e35163e8` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion
- `794435ca4a8a9400b2f5c100aa81cbac90932360` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion
implements: `src/launchAgent.ts` gains `probeDaemonIngest` (POST `{}` to `/v1/traces` and `/v1/logs` on 127.0.0.1:27686 with a 3s timeout) and a `waitForReady` loop (30s deadline, 100ms poll) requiring `health.running && health.managed` and a successful probe; `install`/`start`/`restart` return `readyStatus()` instead of `status`. `src/services/AsyncIngest.ts` and `src/services/TelemetryQuery.ts` replace `Effect.cachedInvalidateWithTTL(...)` with `Effect.cached` and drop the `onError` scope-close/invalidate, so one lazy writer generation per server scope. `src/services/TelemetryStore.ts` sets `PRAGMA busy_timeout = 15000` before header pragmas and no longer swallows SQLite lock errors during bootstrap.
solves: A managed service reported success before it could ingest, and a storm of aborted client requests could invalidate a newer cached worker and orphan its SQLite writer/maintenance fibers; a writer starting during lock contention also continued with a half-initialised store.
overlap-candidates: ingest-readiness, launchagent, sqlite-busy-timeout, worker-lifecycle
port-risk: medium — spread across `src/launchAgent.ts`, two RPC service modules and `TelemetryStore.ts`; the `Effect.cached` change alters retry behaviour and collides with store work.

## 24. Pin @effect/platform-node-shared in the packaged dependency set

diff-id: 35d6bcf583
area: deps
commits:
- `deca1e99a384aa02d3a43a99f8226e8f34225c9d` · 2026-08-11 · fix(release): pin packaged Effect runtime
- `a5ebbcceecb481f15a0ca9d5411badb090040145` · 2026-08-11 · fix(release): pin packaged Effect runtime
implements: Adds `"@effect/platform-node-shared": "4.0.0-beta.101"` to `dependencies` in `package.json` and to the root workspace entry in `bun.lock`.
solves: The package resolved a transitive `@effect/platform-node-shared` by hoisting, so a packed/installed binary could load a different Effect runtime generation than the rest of the tree.
overlap-candidates: dependency-bump, effect-upgrade, packaged-binary
port-risk: low — two dependency lines, but the version must match whatever Effect beta the fork uses.

## 25. Allow release validation on non-tag workflows

diff-id: a5adeb5c4e
area: release
commits:
- `a79d3719cbef4d7e9998258e95045319ecdc8048` · 2026-08-30 · fix(release): allow validation on branch workflows
- `e254654bdf6e0604650df588310a334179a2e662` · 2026-08-30 · fix(release): allow validation on branch workflows (#12)
implements: In `scripts/validate-release.ts`, the tag-identity assertion now runs only when `process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_REF_TYPE === "tag"`.
solves: `release:validate` failed on pull-request and branch CI runs because `GITHUB_ACTIONS` was true while `GITHUB_REF_NAME` was a branch, so validation could only be exercised on a release tag.
overlap-candidates: release-validation, ci-workflows
port-risk: low — one conditional in `scripts/validate-release.ts`.

## 26. Carry retention settings into the LaunchAgent plist

diff-id: 4b65b020f4
area: daemon
commits:
- `96590f0397800741e9428acc09011a934f85b717` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent
- `ff807c9a8daf64462daa637fc6d5518a4c6f1578` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent (#30)
implements: `src/launchAgent.ts` adds `LAUNCH_AGENT_RETENTION_KEYS` (`MOTEL_OTEL_MAX_DB_SIZE_MB`, `MOTEL_OTEL_RETENTION_HOURS|INTERVAL_SECONDS|LOG_BATCH|ROW_BATCH|TRACE_BATCH`), `retentionEnvironment` (trimmed, only when set), `withInstalledRetention` (carry installed values the install environment omits), `requireValidRetention` (`/^[1-9]\d*$/`), and per-key `EnvironmentVariables.<name>` drift in `compareLaunchAgent` instead of one opaque `EnvironmentVariables` field. README documents `MOTEL_OTEL_MAX_DB_SIZE_MB=4096 motel service install --replace`; a test cross-checks the key list against every `process.env.MOTEL_OTEL_RETENTION_*`/`MAX_DB_SIZE_MB` read in `src/config.ts`.
solves: `service install` rebuilt `EnvironmentVariables` from a fixed key set, so a reinstall or upgrade silently dropped hand-set retention knobs and the store reverted to defaults.
overlap-candidates: launchagent, retention-config, service-drift
port-risk: medium — depends on `buildLaunchAgentSpec`/`compareLaunchAgent`/`install` in `src/launchAgent.ts` and on the exact `MOTEL_OTEL_RETENTION_*` names in `src/config.ts`.

## 27. Give the Effect upgrade note a changelog heading

diff-id: 51e0caf3e5
area: release
commits:
- `da77cb3e3f3bfdd967b1edd3ad326d58422aec82` · 2026-11-03 · fix(release): make Effect upgrade note discoverable (#43)
implements: Adds the missing `### Update to Effect 4.1.2` heading to `.tegami/effect-4-1-2.md`; the frontmatter `packages: { "@aryasaatvik/motel": patch }` mapping is unchanged.
solves: Tegami 1.4.0 ignores changelog bodies without a Markdown heading, so the Effect 4.1.2 note produced no version bump; the release preview now predicts 0.5.8 → 0.5.9.
overlap-candidates: release-changelog, tegami, effect-upgrade
port-risk: low — a two-line docs change scoped to the fork's `.tegami` release tooling.

STATUS: DONE
VERIFIED: sha-check 36/36
OUTCOME: 27 logical changes cataloged
