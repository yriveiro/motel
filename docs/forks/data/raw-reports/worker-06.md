# aryasaatvik — arya-release-tooling

input-commits: 49
logical-changes: 34
sha-check: 49/49

## 1. Establish maintained fork identity as @aryasaatvik/motel

diff-id: 6dd0c2c781
area: release
commits:
- `db221bf9a09013a759228a8da40bc4b17aa82e40` · 2026-07-23 · chore(package): establish maintained fork identity
- `243bb375c0564f303c4108c93358899354f16bc7` · 2026-07-24 · chore(package): establish maintained fork identity (#1)
- `7cb9737db936bf6167f404d1a8559b525dd7a617` · 2026-07-24 · chore(package): establish maintained fork identity (#1)
implements: Renames the npm package to `@aryasaatvik/motel` across `package.json` (name, repository, homepage, bugs, publishConfig.registry), `README.md`, `AGENTS.md` and `skills/motel-debug/SKILL.md`, and rewrites `scripts/validate-release.ts` to hard-assert the owned identity: `assertPackageIdentity` checks name/repository/homepage/bugs/publishConfig plus the exact `bin` map `{motel: "src/motel.ts", "motel-mcp": "src/mcp.ts"}`, requires a `v<version>` tag when `GITHUB_ACTIONS=true`, and replaces the `bun install` consumer dir with an isolated `npm install --prefix` tarball smoke test. `.github/workflows/publish.yml` drops `workflow_dispatch`, adds an explicit `bun run web:build` step, a `npm view @aryasaatvik/motel version` existence gate, and `--access public`. The three SHAs are the same change at different rebase bases (the pre-#1 variant still has `version: 0.2.8` in context), hence two patch-ids.
solves: Without this the fork would publish over `@kitlangton/motel`, which it does not own; the validation script now makes an accidental identity regression a hard release failure instead of shipping under the wrong name or registry.
overlap-candidates: fork-identity, package-rename, release-validation, npm-scoped-package, trusted-publishing
port-risk: medium — rewrites `scripts/validate-release.ts` and `.github/workflows/publish.yml`, both of which upstream `motel` edits independently; `package.json` identity fields collide with any port that keeps the `@kitlangton` scope.

## 2. Upgrade Effect beta.90 to 4.0.0-beta.101

diff-id: d8d00a5e69
area: deps
commits:
- `ff05082c52a71aede8a2ae443b174ab801df7e90` · 2026-07-23 · chore(deps): upgrade Effect beta to 4.0.0-beta.101
implements: Bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.0-beta.101` and `@effect/language-service` from `^0.86.2` to pin `0.87.1`, in root and `web/package.json` plus `bun.lock`. The single source edit is `src/services/queryRpc.ts`, relaxing the RPC `success` schema from `Schema.Unknown` to `Schema.Any` because beta.101 rejects `Unknown` as an RPC success schema.
solves: Keeps the fork on the beta line upstream was tracking and unblocks `Schema.Any`-typed RPC results that beta.90's schema validation refused.
overlap-candidates: effect-upgrade, rpc-schema, effect-language-service
port-risk: low — `bun.lock` and `package.json` only, plus one line in `src/services/queryRpc.ts`.

## 3. Adopt Tegami for changelog-driven local releases

diff-id: 1e487e8f61
area: release
commits:
- `788cd16a918701d3cc70f722d908044ea15e8269` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4)
- `011f119e25cef10d0e8266fddf0b3cd88a0d3ddd` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4)
implements: Deletes `.github/workflows/publish.yml` (the tag-triggered OIDC publisher), pins `tegami@1.2.6`, adds `scripts/tegami.mts` (a `tegami()` config with `ignore: ["motel-web"]`, `npm.client: "bun"`, the `github` plugin targeting `aryasaatvik/motel` with `versionPr.branch: tegami/version-packages` / `base: dev`, and a `motelTag` post-plugin that sets `git.tag = v<version>`), adds `tegami`/`version:packages`/`release:check`/`release` npm scripts, `docs/release.md`, and the first changelog entry `.tegami/maintained-fork.md`.
solves: Replaces a tag-push GitHub Action that could race or duplicate a release with an attended version-PR flow, and gives the fork a changelog source of truth (`CHANGELOG.md` generated from `.tegami/*.md`).
overlap-candidates: tegami, release-automation, changelog, version-pr, release-scripts
port-risk: medium — deletes `.github/workflows/publish.yml`, which upstream owns, and adds `scripts/tegami.mts`; any port that keeps GitHub Actions publishing must drop that deletion.

## 4. Release Motel 0.3.0 (first owned publish)

diff-id: 785f94b50e
area: release
commits:
- `4aa65b5b6b056f682976fc5700ab8e173a8c816e` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5)
- `a803adb0a2c6c1d51a74bf8500aecbb25e8ddcbf` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5)
implements: Tegami version-PR output: consumes `.tegami/maintained-fork.md` into a new `CHANGELOG.md` (`## @aryasaatvik/motel@0.3.0`) covering fork ownership, the Effect-native CLI, LaunchAgent management and the Effect upgrade; writes `.tegami/publish-lock.yaml`; bumps `package.json` `0.2.6` -> `0.3.0`.
solves: Produces the first publishable version under the new scope, which the attended first `npm publish` needs before npm trusted publishing can be configured against the repo.
overlap-candidates: release-versioning, changelog, publish-lock
port-risk: low — `package.json` version, `CHANGELOG.md`, `.tegami/*` only.

## 5. Ignore the generated pkg.tgz archive

diff-id: c915b6157a
area: release
commits:
- `78493edfa0040ca381f8fc4f51c965e159e8b101` · 2026-07-26 · chore(release): ignore generated package archive
- `610cd1b2e9d4185dd447a6f790698dc6a0607058` · 2026-07-26 · chore(release): ignore generated package archive
implements: Adds `pkg.tgz` to `.gitignore`.
solves: `npm pack`/`bun pm pack` scratch artifacts from a local release were showing up as untracked files in the release worktree.
overlap-candidates: gitignore, release-hygiene
port-risk: low — `.gitignore` only.

## 6. Release Motel 0.3.1 (daemon stop fix)

diff-id: bd7c822de3
area: release
commits:
- `17fc1ab639ea9305ab6b6fee6e5ad36b526fbe21` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8)
- `bec77875f49044a7335bd8c710a7efa58a1556a1` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8)
implements: Tegami version PR: consumes `.tegami/stop-unloaded-daemon.md` ("Stop detached daemons during LaunchAgent transitions") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, bumps `0.3.0` -> `0.3.1`.
solves: Publishes the patch that makes `motel stop` terminate a verified detached daemon when the LaunchAgent plist exists but is not loaded.
overlap-candidates: release-versioning, launchagent, daemon-stop
port-risk: low — version, changelog and `.tegami/*`.

## 7. Release Motel 0.3.2 (ingest readiness)

diff-id: fd7531d907
area: release
commits:
- `804d62632b45946a1350f59fd1e630e401f9ab12` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9)
- `2e8f329b132c848815be3d7247f2a38926c9a80c` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9)
implements: Tegami version PR consuming `.tegami/2026-08-11-ingest-readiness.md` ("Stabilize managed telemetry ingestion": managed services wait for trace/log readiness before reporting startup success, aborted requests no longer replace shared workers, SQLite init waits for writer locks) into `CHANGELOG.md`; bumps `0.3.1` -> `0.3.2`.
solves: Ships the readiness/lock-ordering fixes so `motel start` no longer reports success against a store that cannot write.
overlap-candidates: release-versioning, ingest-readiness, worker-lifecycle
port-risk: low — version, changelog and `.tegami/*`.

## 8. Upgrade Effect beta.101 to 4.0.0-rc.110

diff-id: e648852982
area: deps
commits:
- `da2ce0d28057e42fd56500c233dd9a3c0deab0b9` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110
- `b0659fb2ea504e875be6061ea310a164d883bf48` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110
implements: Moves `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0-rc.110` in root, `web/package.json` and `bun.lock`; adds the `2026-08-23-effect-rc.md` changelog entry. Source adjustments: `src/mcp.ts` passes an explicit `protocols` list (`McpProtocol.v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05`) to `McpServer.layerStdio`, `src/services/ingestRpc.ts` and `src/services/queryRpc.ts` switch `Schema.TaggedErrorClass` to `Schema.TaggedError`, `src/motel.ts` gives `Flag.boolean("replace")` an explicit `Flag.withDefault(false)`, and `src/motel.test.ts` raises one timeout to 20s.
solves: Leaves the beta line for published RC APIs — tagged errors, defaulted optional CLI booleans, and the MCP protocol adapter — that the CLI and MCP server had been working around.
overlap-candidates: effect-upgrade, tagged-error, mcp-protocol, cli-flags
port-risk: medium — touches `src/mcp.ts`, `src/motel.ts`, `src/services/{ingestRpc,queryRpc}.ts`; the tagged-error and MCP protocol changes collide with any upstream Effect bump.

## 9. Release Motel 0.3.3 (Effect 4 RC)

diff-id: 121d0e3976
area: release
commits:
- `a96d7d8d01819be945f03df5ad4089c032868e95` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10)
- `4ab8ec432457b7f44d14bd5946f0e204fc2b4ceb` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10)
implements: Tegami version PR consuming `.tegami/2026-08-23-effect-rc.md` ("Run Motel on Effect 4 RC", noting the MCP server advertises published protocol revisions and `service install` still treats `--replace` as optional) into `CHANGELOG.md`; bumps `0.3.2` -> `0.3.3`.
solves: Publishes the rc.110 migration so downstream installs stop resolving a beta.
overlap-candidates: release-versioning, effect-upgrade
port-risk: low — version, changelog and `.tegami/*`.

## 10. Automate Tegami publishing in GitHub Actions on rc.112

diff-id: cae79ef118
area: release
commits:
- `7cc938d979b7d776647ba7f8857e575ca81a446f` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect
- `47027726d6235700b987173cd158d481ce55460d` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect (#11)
- `a7e80b3708614fd608ecf2ccb019ba247d0557e9` · 2026-08-30 · chore(release): automate Tegami publishing and upgrade Effect (#11)
implements: Adds `.github/workflows/publish.yml` running on push to `dev` (`concurrency: publish`, pinned `actions/checkout`/`setup-bun`/`setup-node`, `bun install --frozen-lockfile`, then `bun run release:check && bun run tegami ci` with `GITHUB_TOKEN`), switches `ci.yml` from `main` to `dev`, and adds `npm.trustedPublish = { provider: "github", workflow: "publish.yml" }` to `scripts/tegami.mts`. Bumps `tegami` `1.2.6` -> `1.4.0` and the Effect family `4.0.0-rc.110` -> `4.0.0-rc.112` (root and web), with the `2026-08-30-effect-rc.md` changelog entry; `docs/release.md` and `AGENTS.md` are rewritten to describe OIDC trusted publishing with no `NPM_TOKEN`.
solves: Removes the manually attended publish step: merging the Tegami version PR now publishes through npm trusted publishing from CI, and the trusted-publisher workflow filename is declared in the Tegami config rather than left implicit.
overlap-candidates: release-automation, trusted-publishing, github-actions, effect-upgrade, tegami
port-risk: high — rewrites `.github/workflows/*` and `docs/release.md`/`AGENTS.md` release sections that upstream also edits, and assumes a `dev` default branch.

## 11. Release Motel 0.3.4 (CI publish path)

diff-id: 16304ac135
area: release
commits:
- `e08074e553161038b10dab054e3b42ddef10de9d` · 2026-08-30 · chore(release): prepare Motel 0.3.4 (#13)
implements: Tegami version PR consuming `.tegami/2026-08-30-effect-rc.md` ("Run Motel on Effect 4 RC 112" plus trusted publishing without `NPM_TOKEN`) into `CHANGELOG.md`; bumps `0.3.3` -> `0.3.4`.
solves: First version published through the new `publish.yml` OIDC path instead of a local attended release.
overlap-candidates: release-versioning, trusted-publishing
port-risk: low — version, changelog and `.tegami/*`.

## 12. Queue upstream maintenance fixes as a release note

diff-id: 2fd5e20051
area: release
commits:
- `0a364c891afef6cc71ba7972e091580319dee059` · 2026-09-07 · chore(release): queue upstream maintenance fixes
implements: Adds `.tegami/2026-09-07-upstream-maintenance.md` (`patch`) describing the explicit-service-before-remembered-selection TUI fix, case-insensitive severity search, consistent severity stats/facets, and the matching severity index, with no code or version change.
solves: Attaches the user-facing note to the maintenance work so the next `version:packages` run folds it into `CHANGELOG.md`; split out because the code landed in other commits.
overlap-candidates: changelog-entry, tegami, severity-search, tui-service-selection
port-risk: low — one `.tegami/*.md` file.

## 13. Release Motel 0.3.5 (severity and service selection)

diff-id: e1f8eb7c43
area: release
commits:
- `87a1bd81300ddece3d39f724336b7a2ed4579390` · 2026-09-07 · chore(release): prepare Motel 0.3.5 (#14)
implements: Tegami version PR consuming `.tegami/2026-09-07-upstream-maintenance.md` ("Honor explicit services and normalize severity queries") into `CHANGELOG.md`; bumps `0.3.4` -> `0.3.5`.
solves: Publishes the TUI service-selection and severity-normalization fixes with their index.
overlap-candidates: release-versioning, severity-search, tui-service-selection
port-risk: low — version, changelog and `.tegami/*`.

## 14. Release Motel 0.4.0 (readiness, bounded queries, retention)

diff-id: c2f7f13f16
area: release
commits:
- `2bcf61457e62d010ac2e0c341b44c3388270506a` · 2026-09-07 · chore(release): prepare Motel 0.4.0 (#19)
implements: Tegami version PR folding three pending entries (`.tegami/2026-09-07-ingest-readiness.md`, `2026-09-07-bounded-queries.md`, `2026-09-07-bounded-maintenance.md`) into `CHANGELOG.md`: `GET /api/readiness` + `motel status` diagnostics, atomic shared startup lock, bounded FIFO readonly queries with HTTP 503/504, TUI refresh coalescing, and checkpoint/retention batching. Bumps `0.3.5` -> `0.4.0` (minor for the new endpoint/semantic changes).
solves: Publishes the 0.4.0 query-bounding and retention-release trio under one minor version so consumers can pin a coherent set.
overlap-candidates: release-versioning, query-bounding, readiness-endpoint, size-eviction
port-risk: low — version, changelog and `.tegami/*`.

## 15. Align documented Bun requirement with engines.bun

diff-id: 3f40d66837
area: docs
commits:
- `60564fa71ba06cfc433eb05537b659717b2da847` · 2026-09-10 · docs: align Bun requirement with package engines (#20)
implements: Changes one `README.md` line from "Bun v1.1 or newer" to "matching `package.json` `engines.bun` (`>=1.3.0`)", making the manifest the single source of truth rather than repeating a version number in prose.
solves: Installers were told Bun 1.1 was enough while `engines.bun` already required `>=1.3.0`.
overlap-candidates: docs-bun-version, readme
port-risk: low — one `README.md` line.

## 16. Upgrade Effect rc.112 to 4.0.0-rc.117

diff-id: 072f247589
area: deps
commits:
- `bf4e9d45ba452c8fdca03566dcf5a45fd361c497` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117
- `1a52e70347fb57b8d721e8dfb0853eb5c3b8ffc7` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117 (#21)
implements: Moves the Effect family from `4.0.0-rc.112` to `4.0.0-rc.117` and `@effect/language-service` `0.87.1` -> `0.87.2`. Code adaptation: `src/cli.ts` renames CLI constructors to PascalCase (`Argument.string`->`Argument.String`, `Argument.integer`->`Argument.Int`, `Argument.choice`->`Argument.Literals`), `src/motel.ts` uses `Flag.Boolean`, `src/mcp.ts` replaces `Logger.consolePretty({ stderr: true })` with `Layer.merge(Logger.layer([Logger.consolePretty()]), Layer.succeed(Logger.LogToStderr, true))`, and `RpcSerialization.layerMsgPack` provisions are dropped from `src/services/AsyncIngest.ts` and `src/services/telemetryWorker.ts`. Adds `.tegami/2026-09-24-effect-rc117.md`. The #21 variant additionally carries the worker-handshake `Latch`/`Scope.addFinalizer` code because its branch base predated it; that hunk belongs to the ingest slice, not this bump.
solves: Hosts overriding `effect` to rc.113+ crashed at startup with `Argument.string is not a function`; MCP logs were being written to stdout and corrupting the stdio protocol.
overlap-candidates: effect-upgrade, cli-constructors, mcp-logging, rpc-serialization
port-risk: high — `src/cli.ts`, `src/motel.ts`, `src/mcp.ts` and both RPC service files; any upstream port that also renames CLI arguments or fixes MCP logging will conflict, and the `AsyncIngest` hunk overlaps another slice's commit.

## 17. Release Motel 0.5.0 (rc.117)

diff-id: 2feeb14bf9
area: release
commits:
- `096a4c5ecfca627dbd0c93375d2f9539649765b6` · 2026-09-24 · chore(release): prepare Motel 0.5.0 (#22)
implements: Tegami version PR consuming `.tegami/2026-09-24-effect-rc117.md` ("Run on Effect 4.0.0-rc.117", naming the `Argument.string` startup crash and MCP logs moving to stderr) into `CHANGELOG.md`; bumps `0.4.0` -> `0.5.0`.
solves: Publishes the rc.117 fix as a minor so consumers regaining the startup crash can pin past it.
overlap-candidates: release-versioning, effect-upgrade
port-risk: low — version, changelog and `.tegami/*`.

## 18. Upgrade Effect rc.117 to stable 4.0.0

diff-id: 3e0b1d790b
area: deps
commits:
- `4df88a85a41ea3b4cdebeb93116c70babaf23307` · 2026-10-01 · chore(deps): upgrade to stable Effect v4
- `d8d927cc875200d3e3bfeb37bb07da251b7d02b2` · 2026-10-01 · chore(deps): upgrade to stable Effect v4 (#23)
implements: Pins `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0` in root, `web/package.json` and `bun.lock`, and mechanically rewrites 21 files to the un-prefixed module paths that stable v4 promotes: `effect/unstable/cli` -> `effect/cli` (`src/cli.ts`, `src/motel.ts`), `effect/unstable/httpapi` -> `effect/http-api` and `effect/unstable/http/*` -> `effect/http/*` (`src/httpApi.ts`, `src/localServer.ts`), `effect/unstable/ai` -> `effect/ai` (`src/mcp.ts`), `effect/unstable/rpc/*` -> `effect/rpc/*` (`src/services/{AsyncIngest,ingestRpc,telemetryWorker}.ts`), `effect/unstable/reactivity/*` -> `effect/reactivity/*` (`src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts`, three `web/src/pages/*.tsx`). Docs follow (`AGENTS.md`, `skills/motel-debug/references/effect.md`) and `.tegami/effect-v4-stable.md` is added.
solves: Ends the `unstable/` import surface and the pinned-RC install story; stable v4 moves those modules to top-level paths, so the fork would not typecheck against the release otherwise.
overlap-candidates: effect-upgrade, effect-module-paths, stable-v4
port-risk: high — 21 files of import rewrites across `src/` and `web/src/`; every upstream file that still imports `effect/unstable/*` collides.

## 19. Release Motel 0.5.1 (stable Effect v4)

diff-id: a81a8ffe7c
area: release
commits:
- `80d7f90af4f767326f14313d400047c18b3c5780` · 2026-10-03 · chore(release): prepare Motel 0.5.1 (#24)
implements: Tegami version PR consuming `.tegami/effect-v4-stable.md` ("Use stable Effect v4") into `CHANGELOG.md`; bumps `0.5.0` -> `0.5.1`.
solves: Publishes the stable-v4 migration as a patch so installs stop resolving an RC.
overlap-candidates: release-versioning, effect-upgrade
port-risk: low — version, changelog and `.tegami/*`.

## 20. Release Motel 0.5.2 (trace search ingest index)

diff-id: 29aba5fba0
area: release
commits:
- `92db3f0a3a42aacd5bb0bd4344e527fb6eee3099` · 2026-10-22 · chore(release): prepare Motel 0.5.2 (#26)
implements: Tegami version PR consuming `.tegami/trace-search-ingestion.md` ("Keep trace ingestion fast as history grows": index-backed row mappings replace the span operation search entries, with a repair step for existing databases and atomic rollback on failed index updates) into `CHANGELOG.md`; bumps `0.5.1` -> `0.5.2`.
solves: Publishes the ingestion-speed fix that previously degraded as retained history grew.
overlap-candidates: release-versioning, trace-search-index, ingest-throughput
port-risk: low — version, changelog and `.tegami/*`.

## 21. Require Bun 1.4.4 for tooling and runtime

diff-id: fb12a9444d
area: platform
commits:
- `ed96dbb645449ec4aa00d192687a9aed6b33ccfc` · 2026-10-22 · chore(tooling): require Bun 1.4.4 (#27)
implements: Adds `"packageManager": "bun@1.4.4"` and raises `engines.bun` from `>=1.3.0` to `>=1.4.4` in `package.json`; switches both `/.github/workflows/ci.yml` and `publish.yml` from a hardcoded bun version to `bun-version-file: package.json`; updates the `README.md` install one-liner to `curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.4"` and the requirement line to `>=1.4.4`; adds `.tegami/bun-1-4-4.md`.
solves: CI, release and the documented install command could each run a different Bun, so a Bun 1.4.4-only behaviour could pass locally and fail in CI; the manifest now pins one version for all three.
overlap-candidates: bun-version-pin, engines-field, ci-toolchain
port-risk: medium — `package.json` `engines`/`packageManager`, both workflows and `README.md` install docs; collides with any port that keeps `setup-bun: latest`.

## 22. Document every motel environment variable and URL resolution

diff-id: e7e5b12433
area: docs
commits:
- `6d53c7d182106ef817de3edde2f1d190592b990b` · 2026-10-25 · docs: document motel environment variables (#29)
implements: Rewrites the `AGENTS.md` "Env Vars" section and adds a "## Configuration" section plus a 22-row variable table to `README.md`. Documents the real precedence `MOTEL_OTEL_BASE_URL` -> `MOTEL_OTEL_QUERY_URL` -> `MOTEL_OTEL_COLLECTOR_URL` -> `http://127.0.0.1:27686`, the host/port defaulting rules in `src/config.ts` versus `src/daemon.ts`, blank/non-numeric/non-positive integer handling, `MOTEL_URL` for the MCP client, the query capacity/deadline caps, and that `MOTEL_OTEL_MAX_DB_SIZE_MB` is an active-data target computed as `(page_count - freelist_count) * page_size` rather than a file-size cap.
solves: `MOTEL_OTEL_COLLECTOR_URL`, `MOTEL_URL`, `MOTEL_OTEL_QUERY_CAPACITY` and `MOTEL_OTEL_QUERY_DEADLINE_MS` were undocumented, and the old list implied `MOTEL_OTEL_HOST`/`PORT` were independent when they derive from the base URL.
overlap-candidates: env-vars-docs, url-resolution, readme, agents-doc
port-risk: low — `README.md` and `AGENTS.md` prose only (no code), but large enough that upstream doc edits collide.

## 23. Release Motel 0.5.3 (Bun 1.4.4)

diff-id: 301044472a
area: release
commits:
- `ace8d59c1acba577f6722b7b264d5e85ea133438` · 2026-10-27 · chore(release): prepare Motel 0.5.3 (#28)
implements: Tegami version PR consuming `.tegami/bun-1-4-4.md` ("Require Bun 1.4.4") into `CHANGELOG.md`; bumps `0.5.2` -> `0.5.3`.
solves: Publishes the raised Bun floor as a patch so the package metadata stops advertising `>=1.3.0`.
overlap-candidates: release-versioning, bun-version-pin
port-risk: low — version, changelog and `.tegami/*`.

## 24. Release Motel 0.5.4 (LaunchAgent retention env)

diff-id: f2121f2de2
area: release
commits:
- `3b8ece5790f2942ff04617a0ac47fcf7d252f537` · 2026-10-30 · chore(release): prepare Motel 0.5.4 (#31)
implements: Tegami version PR consuming `.tegami/launchagent-retention-env.md` ("Keep retention settings in the LaunchAgent": `motel service install` writes retention values such as `MOTEL_OTEL_MAX_DB_SIZE_MB`/`MOTEL_OTEL_RETENTION_HOURS` into the plist, `service install --replace` preserves installed values, and `service status` reports mismatches) into `CHANGELOG.md`; bumps `0.5.3` -> `0.5.4`.
solves: Publishes the fix for retention settings being silently dropped when the daemon runs under the LaunchAgent.
overlap-candidates: release-versioning, launchagent, retention-config
port-risk: low — version, changelog and `.tegami/*`.

## 25. Release Motel 0.5.5 (oldest-first size eviction)

diff-id: 56e013f5a5
area: release
commits:
- `017857e5924df762ea975e19fdb16ffef8cb4660` · 2026-10-31 · chore(release): prepare Motel 0.5.5 (#34)
implements: Tegami version PR consuming `.tegami/size-eviction-oldest-first.md` ("Evict the oldest telemetry first when the database is over its size cap": age-ordered removal of traces and logs once `MOTEL_OTEL_MAX_DB_SIZE_MB` is exceeded) into `CHANGELOG.md`; bumps `0.5.4` -> `0.5.5`.
solves: Publishes the fix where all logs became eligible at once under size pressure, so fresh logs vanished within milliseconds while older spans kept the database full.
overlap-candidates: release-versioning, size-eviction, retention
port-risk: low — version, changelog and `.tegami/*`.

## 26. Queue the service-discovery speedup release note

diff-id: 96422f9af1
area: release
commits:
- `c289e5aa3cfe12354647c54150c6b70127ae3988` · 2026-10-31 · docs(release): note service discovery speedup
implements: Adds `.tegami/list-services-skip-scan.md` (`patch`) describing that service listing reads one index entry per service instead of every span and log in the lookback window, so `/api/services` and the TUI auto-refresh stay inside the query deadline; no code or version change.
solves: The index-based service discovery change had no changelog entry, so the next version PR would have shipped it silently.
overlap-candidates: changelog-entry, service-discovery, query-bounding
port-risk: low — one `.tegami/*.md` file.

## 27. Release Motel 0.5.6 (index-backed service discovery)

diff-id: 49510a2fc2
area: release
commits:
- `9b2ec8192d7bd708d77ecf8d927c17d0a6d5c0e1` · 2026-10-31 · chore(release): prepare Motel 0.5.6 (#36)
implements: Tegami version PR consuming `.tegami/list-services-skip-scan.md` ("Keep service discovery fast on large stores") into `CHANGELOG.md`; bumps `0.5.5` -> `0.5.6`.
solves: Publishes the `/api/services` fix that previously exceeded the query deadline on multi-GB stores and starved queued searches.
overlap-candidates: release-versioning, service-discovery
port-risk: low — version, changelog and `.tegami/*`.

## 28. Release Motel 0.5.7 (bounded facets, warm query process)

diff-id: e3fc06b6c0
area: release
commits:
- `5a47ba40c29199d29fafd17de33b91543a397f8d` · 2026-10-31 · chore(release): prepare Motel 0.5.7 (#39)
implements: Tegami version PR folding two entries (`.tegami/bounded-facets.md`, `.tegami/query-warm-on-abort.md`) into `CHANGELOG.md`: the log service facet counts through an index and the attribute-key picker ranks keys over the newest 500 traces, and a client disconnect/timeout no longer kills the readonly query process (only a query overrunning `MOTEL_OTEL_QUERY_DEADLINE_MS` restarts it). Bumps `0.5.6` -> `0.5.7`.
solves: Publishes the two latency fixes that took 5s and 10-43s queries down to tens of milliseconds and removed the cold-restart cascade behind short-timeout clients.
overlap-candidates: release-versioning, bounded-facets, query-worker-lifecycle
port-risk: low — version, changelog and `.tegami/*`.

## 29. Release Motel 0.5.8 (AI span index)

diff-id: a0c4a9384f
area: release
commits:
- `0070d5575183cb3062703c7cd036cf0ccd9752e1` · 2026-10-31 · chore(release): prepare Motel 0.5.8 (#41)
implements: Tegami version PR consuming `.tegami/ai-calls-index.md` ("Index AI spans for AI-call queries": `/api/ai/calls` and stats seek a partial index over `ai.*` spans instead of scanning every span in the lookback window, built once on first start under the write lock) into `CHANGELOG.md`; bumps `0.5.7` -> `0.5.8`.
solves: Publishes the fix for `/api/ai/calls` taking ~6s on a 4GB store with no AI traffic and blocking searches queued behind it.
overlap-candidates: release-versioning, ai-calls-index, query-bounding
port-risk: low — version, changelog and `.tegami/*`.

## 30. Upgrade Effect family 4.0.0 to 4.1.2

diff-id: 2a830bdefa
area: deps
commits:
- `1322d0e948274bc65b3c59434738bf45bcd79f86` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2
- `09d705328f788d50d3918e182685cc918202d62d` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2 (#42)
implements: Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` from `4.0.0` to `4.1.2` in root, `web/package.json` and `bun.lock`, with the `.tegami/effect-4-1-2.md` changelog entry. No source changes — the 4.0 -> 4.1 patch line needed none.
solves: Picks up the 4.1 fix line for the runtime, OTEL integration and web client after the 4.0.0 stable pin.
overlap-candidates: effect-upgrade, effect-4-1
port-risk: low — three manifests and the lockfile.

## 31. Release Motel 0.5.9 (Effect 4.1.2)

diff-id: 39b5be60c1
area: release
commits:
- `9973cf81a77cf4832edad15ba6ddccd0c045169f` · 2026-11-03 · chore(release): prepare Motel 0.5.9 (#44)
implements: Tegami version PR consuming `.tegami/effect-4-1-2.md` ("Update to Effect 4.1.2") into `CHANGELOG.md`; bumps `0.5.8` -> `0.5.9`.
solves: Publishes the 4.1.2 dependency move as a patch.
overlap-candidates: release-versioning, effect-upgrade
port-risk: low — version, changelog and `.tegami/*`.

## 32. Accept compatible Effect 4.x releases with ^4.1.2

diff-id: ac504de2eb
area: deps
commits:
- `fce2bd16a98f07f3c0f4699cecd0b1f2e1c11182` · 2026-11-04 · chore(deps): accept compatible Effect releases (#45)
implements: Changes the `effect` and four `@effect/*` runtime specifiers from exact `4.1.2` to `^4.1.2` in root and `web/package.json` (lockfile still resolves 4.1.2); `@effect/language-service` stays pinned because it is tooling with an independent version line. Adds `.tegami/effect-caret-ranges.md`.
solves: A consumer that installed Motel and moved to a later Effect patch got a second nested `effect` copy (or had to add `overrides`) because the exact pin could not satisfy both; caret ranges let Bun/hoisting share the consumer's copy.
overlap-candidates: effect-upgrade, dependency-ranges, dedupe
port-risk: low — dependency specifiers only; note that widening to `^` means an upstream type break in a later 4.x reaches consumers without a Motel release.

## 33. Release Motel 0.5.10 (Effect caret ranges)

diff-id: bf0985d883
area: release
commits:
- `baa8d2ba77dfd587d9ad3b4683fbbdaaa1f82a7b` · 2026-11-04 · Version Packages
- `2d69949daccab89190f85f81119921f73a7b109f` · 2026-11-04 · chore(release): prepare Motel 0.5.10 (#46)
implements: The same Tegami version-PR diff under both its bot subject ("Version Packages") and the merged PR subject: consumes `.tegami/effect-caret-ranges.md` ("Accept compatible Effect releases") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, and bumps `0.5.9` -> `0.5.10`.
solves: Publishes the caret-range change so consumers stop pulling a duplicate `effect`.
overlap-candidates: release-versioning, dependency-ranges
port-risk: low — version, changelog and `.tegami/*`.

## 34. Reconcile API, service and verification docs

diff-id: f2eade0dc2
area: docs
commits:
- `1b44dff96832705df9fe1f97aed4004334e4ca22` · 2026-11-16 · docs: reconcile API, service, and verification guidance
implements: Corrects three doc surfaces against the code. `AGENTS.md`: `bun run typecheck` covers `src/` only and `web/` needs `bun run web:typecheck`, adds `bun run release:check` as the full gate, and replaces the three-test inventory with the real boundaries (store/protocol, pure logic, runtime-lifecycle contracts) plus a warning that `src/ui/*.repro.test.ts` are no-op passes without `tuistory`. `README.md`: states the installed macOS LaunchAgent pins `MOTEL_RUNTIME_DIR` to `~/.local/state/motel` so `XDG_STATE_HOME` does not move an installed service's data, and splits `GET /api/spans/<span-id>` from the new `/logs` route. `docs/release.md`: records that `publish.yml` triggers on every push to `dev`, not only a version change, so a non-version run still executes `tegami ci`.
solves: The docs claimed typecheck covered the web UI, listed `tuistory` tests as real coverage, and implied the publish workflow only ran for version PRs — all of which mislead a maintainer verifying or releasing.
overlap-candidates: docs-verification, api-docs, launchagent-runtime-dir, release-docs
port-risk: low — `AGENTS.md`, `README.md`, `docs/release.md` prose only; no code.

STATUS: DONE
VERIFIED: sha-check 49/49
OUTCOME: 34 logical changes cataloged from 49 aryasaatvik chore/docs/release commits (fork identity, Effect beta.101 → rc.110 → rc.112 → rc.117 → 4.0.0 → 4.1.2 → ^4.1.2, Tegami publishing, and 17 release preps)
