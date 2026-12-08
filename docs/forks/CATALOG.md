<a id="top"></a>
# Fork catalog — `kitlangton/motel`

Upstream stopped at `3118621` *"chore(release): prepare 0.2.8 (#20)"* (pushed 2026-10-26).
**`yriveiro/motel` main is the same commit** — there is no divergence to reconcile, so
everything here is work that exists only in a fork and could be ported onto that base.

## What is in here

| | |
| --- | --- |
| forks inspected | **33** (every fork GitHub lists) |
| forks with unique commits | **23** |
| unique commits (not in upstream `main`) | **214** |
| logical changes (commits with the same diff collapsed) | **158** |
| capabilities implemented independently in ≥2 forks | **15** |
| changes carrying a cross-fork overlap tag | **80** |

## Contents

- [Scope and numbers](#what-is-in-here)
- [Grouped by fix](#by-fix) — the same catalog cut by what was broken
- [Overlap and duplicates](#shared-capabilities) — the 15 capabilities built more than once
- [Commit catalog by fork](#commit-catalog) — every logical change, every SHA
  - [actabl](#fork-actabl)
  - [aryasaatvik](#fork-aryasaatvik)
  - [chiefnoah](#fork-chiefnoah)
  - [davemooreuws](#fork-davemooreuws)
  - [domir](#fork-domir)
  - [endalk200](#fork-endalk200)
  - [fbehrens](#fork-fbehrens)
  - [femitubosun](#fork-femitubosun)
  - [hynj](#fork-hynj)
  - [isaac-renner](#fork-isaac-renner)
  - [julianarchila](#fork-julianarchila)
  - [jyecusch](#fork-jyecusch)
  - [maxandron](#fork-maxandron)
  - [meeladdawood](#fork-meeladdawood)
  - [msutkowski](#fork-msutkowski)
  - [notkadez](#fork-notkadez)
  - [pepijnsenders](#fork-pepijnsenders)
  - [phall1](#fork-phall1)
  - [sms-swe](#fork-sms-swe)
  - [stephanschubert](#fork-stephanschubert)
  - [tim-smart](#fork-tim-smart)
  - [timothy-taylor](#fork-timothy-taylor)
  - [usefulsoftwareco](#fork-usefulsoftwareco)
- [Port backlog](#port-backlog) — what to port, in what order, and what to skip
- [Data files](#data-files)

## Fork roster

| fork | unique commits | logical changes | top capabilities | last push | |
| --- | ---: | ---: | --- | --- | --- |
| [aryasaatvik](#fork-aryasaatvik) | 114 | 71 | `release-automation`, `launchagent`, `effect-upgrade` | 2026-11-16 | |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | 35 | 26 | `retention`, `fts-search-index`, `ingest-bounding` | 2026-11-12 | |
| [notkadez](#fork-notkadez) | 14 | 10 | `attribute-index`, `effect-upgrade`, `ai-call-index` | 2026-05-19 | |
| [msutkowski](#fork-msutkowski) | 7 | 7 | `retention`, `fts-search-index`, `daemon-port-env` | 2026-10-10 | |
| [phall1](#fork-phall1) | 7 | 7 | `ingest-status-codes`, `otlp-protobuf`, `effect-upgrade` | 2026-06-03 | |
| [tim-smart](#fork-tim-smart) | 7 | 7 | `http-api-surface`, `async-ingest-worker`, `formatting` | 2026-04-23 | |
| [Actabl](#fork-actabl) | 6 | 6 | `otlp-protobuf`, `async-ingest-worker`, `ingest-http-body` | 2026-04-18 | |
| [PepijnSenders](#fork-pepijnsenders) | 2 | 2 | `web-live-updates`, `spa-permalinks` | 2026-07-04 | |
| [chiefnoah](#fork-chiefnoah) | 2 | 2 | `async-ingest-worker`, `missing-parent-span` | 2026-04-19 | |
| [endalk200](#fork-endalk200) | 2 | 2 | `log-severity`, `web-trace-detail` | 2026-06-03 | |
| [fbehrens](#fork-fbehrens) | 2 | 2 | `effect-upgrade` | 2026-11-21 | |
| [femitubosun](#fork-femitubosun) | 2 | 2 | `daemon-startup`, `ingest-http-body` | 2026-04-18 | |
| [hynj](#fork-hynj) | 2 | 2 | `async-ingest-worker`, `http-api-surface` | 2026-04-26 | |
| [jyecusch](#fork-jyecusch) | 2 | 2 | `daemon-registry`, `effect-upgrade` | 2026-09-24 | |
| [timothy-taylor](#fork-timothy-taylor) | 2 | 2 | `effect-upgrade` | 2026-11-12 | |
| [DomiR](#fork-domir) | 1 | 1 | `otlp-protobuf` | 2026-06-19 | |
| [davemooreuws](#fork-davemooreuws) | 1 | 1 | `windows-support` | 2026-09-23 | |
| [isaac-renner](#fork-isaac-renner) | 1 | 1 | `nix-packaging` | 2026-04-22 | |
| [julianarchila](#fork-julianarchila) | 1 | 1 | `ai-call-detection` | 2026-07-15 | |
| [maxandron](#fork-maxandron) | 1 | 1 | `effect-upgrade` | 2026-10-16 | |
| [meeladdawood](#fork-meeladdawood) | 1 | 1 | `effect-upgrade` | 2026-08-30 | |
| [sms-swe](#fork-sms-swe) | 1 | 1 | `otlp-protobuf` | 2026-04-24 | |
| [stephanschubert](#fork-stephanschubert) | 1 | 1 | `tui` | 2026-07-14 | |
| yriveiro | 0 | 0 | — | 2026-10-26 | identical to upstream (0 behind) |
| bryanbanda | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| ewgenius | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| guidefari | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| dakdevs | 0 | 0 | — | 2026-05-09 | readable, 0 own commits (9 behind) |
| eersnington | 0 | 0 | — | 2026-06-26 | readable, 0 own commits (4 behind) |
| shuv1337 | 0 | 0 | — | 2026-06-26 | readable, 0 own commits (4 behind) |
| estilles | 0 | 0 | — | 2026-09-02 | readable, 0 own commits (0 behind) |
| skoshx | 0 | 0 | — | 2026-04-18 | readable, 0 own commits (25 behind) |
| idevelopyr1 | ? | ? | — | ? | **not clonable** — GitHub returns 404 while still listing the fork |

Only one row above is unreadable. The nine "0 own commits" forks were fetched like every
other fork and their branches are present in the bare clone. Their default branch simply sits
at an older upstream commit, so they contribute nothing to the catalog. idevelopyr1 is the
single exception: GitHub still lists it in the forks API, but the repository itself returns
404 to this account, so it is either deleted or private and its history is a named gap.

## Two caveats worth knowing

- **`upstream check` is a heuristic.** It is the share of a change's added lines (length ≥ 20,
  non-import) that already appear somewhere in the upstream `3118621` tree. `likely-present`
  means *look before you port*, not proof. The verdicts quoted in
  [resume-backlog.md](resume-backlog.md) were additionally checked with `git grep` against that tree.
- **Nothing here was built or run.** Workers read diffs; no fork was cloned, compiled or tested.
  Port risk is a reading of the diff, not a measurement.

## Overlap at a glance

The five capabilities with the most independent implementations:

- **`effect-upgrade`** — 8 forks (aryasaatvik, fbehrens, jyecusch, maxandron, meeladdawood, notkadez, phall1, timothy-taylor) · 16 changes
- **`async-ingest-worker`** — 6 forks (Actabl, UsefulSoftwareCo, aryasaatvik, chiefnoah, hynj, tim-smart) · 9 changes
- **`otlp-protobuf`** — 4 forks (Actabl, DomiR, phall1, sms-swe) · 5 changes
- **`ingest-http-body`** — 4 forks (Actabl, UsefulSoftwareCo, femitubosun, phall1) · 4 changes
- **`retention`** — 3 forks (UsefulSoftwareCo, aryasaatvik, msutkowski) · 14 changes

<a id="by-fix"></a>
## Grouped by fix


All 158 logical changes carry one or more fix labels. A change appears under
every label it carries, so the group sizes do not sum to the catalog size. Groups are ordered
by how many forks hit the same problem, because that is where a port decision has to be made.

Labels are `area/symptom`: the area is the subsystem, the symptom is what was wrong.

### Label index

| label | what was wrong | changes | forks |
| --- | --- | ---: | ---: |
| [`deps/effect-upgrade`](#fix-deps-effect-upgrade) | the pinned Effect beta drifted from the API the code uses | 15 | 7 |
| [`ingest/protobuf`](#fix-ingest-protobuf) | OTLP/HTTP protobuf bodies were rejected or decoded a second way | 6 | 4 |
| [`ingest/worker-lifetime`](#fix-ingest-worker-lifetime) | the ingest worker or its RPC client died with the request that created it | 6 | 4 |
| [`test/coverage`](#fix-test-coverage) | tests only | 9 | 3 |
| [`merge/upstream-sync`](#fix-merge-upstream-sync) | merge commit with no diff of its own | 8 | 3 |
| [`store/size-eviction`](#fix-store-size-eviction) | the size cap was enforced once per export, so the store overshot it | 8 | 2 |
| [`docs`](#fix-docs) | documentation only | 6 | 2 |
| [`release/identity`](#fix-release-identity) | the package still published under the upstream identity | 3 | 2 |
| [`store/retention-blocking`](#fix-store-retention-blocking) | retention work blocked readers and checkpoints | 3 | 2 |
| [`deps/toolchain-pin`](#fix-deps-toolchain-pin) | the Bun or platform package version was not pinned to the runtime | 2 | 2 |
| [`ingest/gzip`](#fix-ingest-gzip) | Content-Encoding: gzip bodies were rejected | 2 | 2 |
| [`query/ai-semconv`](#fix-query-ai-semconv) | AI calls were missed when exporters used a different GenAI convention | 2 | 2 |
| [`store/search-index-repair`](#fix-store-search-index-repair) | the FTS search indexes could drift, lose rows or fail to repair | 2 | 2 |
| [`ui/service-selection`](#fix-ui-service-selection) | the TUI picked a service with no traces, or ignored an explicit one | 2 | 2 |
| [`ui/severity-casing`](#fix-ui-severity-casing) | log severity was matched case-sensitively, so filters missed rows | 2 | 2 |
| [`release/version-bump`](#fix-release-version-bump) | a release prep commit | 18 | 1 |
| [`service/launchagent`](#fix-service-launchagent) | there was no managed macOS service, only a detached process | 8 | 1 |
| [`tooling/cli`](#fix-tooling-cli) | the CLI was hand-rolled instead of an Effect command tree | 8 | 1 |
| [`service/fail-closed`](#fix-service-fail-closed) | service state was acted on when it was unknown or divergent | 6 | 1 |
| [`release/pipeline`](#fix-release-pipeline) | publishing and validation were manual or incomplete | 5 | 1 |
| [`store/index-churn`](#fix-store-index-churn) | every re-export rewrote index rows and attribute rows it did not need to | 5 | 1 |
| [`api/surface`](#fix-api-surface) | the HTTP surface lacked typed schemas, CORS or stable handler wiring | 3 | 1 |
| [`ingest/queue-bound`](#fix-ingest-queue-bound) | nothing bounded the ingest queue, in-flight exports or stored spans | 3 | 1 |
| [`platform/workerd`](#fix-platform-workerd) | the collector could not run outside Bun, on workerd | 3 | 1 |
| [`ingest/readiness`](#fix-ingest-readiness) | there was no signal that ingest was ready, and the writer churned on startup | 2 | 1 |
| [`query/shared-objects`](#fix-query-shared-objects) | the query worker wire codec rejected spans that shared an object | 2 | 1 |
| [`store/attribute-index`](#fix-store-attribute-index) | redundant attribute indexes cost write time and disk | 2 | 1 |
| [`store/search-index-migration`](#fix-store-search-index-migration) | search index schema changes could not migrate or reopen safely | 2 | 1 |
| [`store/sql-param-limit`](#fix-store-sql-param-limit) | large exports exceeded the SQLite statement parameter limit | 2 | 1 |
| [`daemon/identity-locale`](#fix-daemon-identity-locale) | process identity depended on the caller's locale, so live daemons looked stale | 1 | 1 |
| [`daemon/port-env`](#fix-daemon-port-env) | MOTEL_OTEL_PORT/HOST were ignored by the daemon path | 1 | 1 |
| [`daemon/spawn-cwd`](#fix-daemon-spawn-cwd) | the daemon was spawned with the wrong working directory | 1 | 1 |
| [`daemon/startup`](#fix-daemon-startup) | startup lifecycle logic lived inside the TUI module | 1 | 1 |
| [`daemon/wrong-instance-stop`](#fix-daemon-wrong-instance-stop) | stop could kill a daemon registered on a different URL | 1 | 1 |
| [`ingest/base64-ids`](#fix-ingest-base64-ids) | binary trace/span IDs arrived base64 and were stored verbatim | 1 | 1 |
| [`ingest/diagnostics`](#fix-ingest-diagnostics) | the ingest RPC path gave no debug signal when it stalled | 1 | 1 |
| [`ingest/shutdown-race`](#fix-ingest-shutdown-race) | the writer was closed before the worker handshake finished | 1 | 1 |
| [`ingest/status-codes`](#fix-ingest-status-codes) | ingest failures returned an untyped error instead of 415/400/500 | 1 | 1 |
| [`platform/nix`](#fix-platform-nix) | there was no Nix or Home Manager packaging | 1 | 1 |
| [`platform/windows`](#fix-platform-windows) | process identity had no Windows implementation | 1 | 1 |
| [`query/ai-index`](#fix-query-ai-index) | AI-call queries had no index and scanned spans | 1 | 1 |
| [`query/event-loop-blocking`](#fix-query-event-loop-blocking) | telemetry queries ran on the HTTP event loop and could not be cancelled | 1 | 1 |
| [`query/facet-cost`](#fix-query-facet-cost) | facet queries scanned without a bound | 1 | 1 |
| [`query/filter-validation`](#fix-query-filter-validation) | malformed attribute-filter operands were accepted until query time | 1 | 1 |
| [`query/log-lookback`](#fix-query-log-lookback) | ID-scoped log lookups dropped logs outside the default lookback | 1 | 1 |
| [`query/missing-parent`](#fix-query-missing-parent) | an empty parent span id was persisted as '' instead of NULL | 1 | 1 |
| [`query/process-warm`](#fix-query-process-warm) | caller aborts tore down the query process | 1 | 1 |
| [`query/service-list-scan`](#fix-query-service-list-scan) | listing services scanned the whole span table | 1 | 1 |
| [`query/span-filters`](#fix-query-span-filters) | span search could not filter by duration or sort by it | 1 | 1 |
| [`store/eviction-order`](#fix-store-eviction-order) | eviction deleted by rowid order instead of the oldest telemetry | 1 | 1 |
| [`store/orphan-sweep`](#fix-store-orphan-sweep) | deleting logs left orphaned rows behind | 1 | 1 |
| [`tooling/formatting`](#fix-tooling-formatting) | formatting was inconsistent across the repo | 1 | 1 |
| [`ui/clipboard`](#fix-ui-clipboard) | copying used pbcopy, so it failed off macOS | 1 | 1 |
| [`ui/detail-layout`](#fix-ui-detail-layout) | trace and log detail were cramped and lost state on navigation | 1 | 1 |
| [`ui/lan-access`](#fix-ui-lan-access) | the web dev server bound to loopback only | 1 | 1 |
| [`ui/live-refresh`](#fix-ui-live-refresh) | the web UI never updated without a reload | 1 | 1 |
| [`ui/spa-deeplink`](#fix-ui-spa-deeplink) | /trace/:id returned the old HTML page instead of the SPA | 1 | 1 |

<a id="fix-deps-effect-upgrade"></a>

### `deps/effect-upgrade`

the pinned Effect beta drifted from the API the code uses

15 changes in 7 forks: [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Upgrade Effect beta.90 to 4.0.0-beta.101 | `ff05082c52` | gap |
| aryasaatvik | Upgrade Effect beta.101 to 4.0.0-rc.110 | `da2ce0d280`, `b0659fb2ea` | gap |
| aryasaatvik | Upgrade Effect rc.112 to 4.0.0-rc.117 | `bf4e9d45ba`, `1a52e70347` | gap |
| aryasaatvik | Upgrade Effect rc.117 to stable 4.0.0 | `4df88a85a4`, `d8d927cc87` | gap |
| aryasaatvik | Upgrade Effect family 4.0.0 to 4.1.2 | `1322d0e948`, `09d705328f` | gap |
| aryasaatvik | Accept compatible Effect 4.x releases with ^4.1.2 | `fce2bd16a9` | gap |
| aryasaatvik | Pin @effect/platform-node-shared in the packaged dependency set | `deca1e99a3`, `a5ebbcceec` | gap |
| fbehrens | Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths | `d506917d2c` | gap |
| fbehrens | Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5 | `6ff6de6433` | gap |
| maxandron | Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*` | `7a24896e2c` | gap |
| meeladdawood | Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift | `e3b6995bcc` | gap |
| notkadez | Port Effect 4.0.0-beta.66 service-tag access | `00e107acfa` | likely-present |
| phall1 | Support Effect beta 66 service access | `a300751b97` | likely-present |
| timothy-taylor | Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface | `fd73df1188` | gap |
| timothy-taylor | Bump Effect 4.0.1 to 4.0.5 | `8949aa0f69` | gap |

<a id="fix-ingest-protobuf"></a>

### `ingest/protobuf`

OTLP/HTTP protobuf bodies were rejected or decoded a second way

6 changes in 4 forks: [Actabl](#fork-actabl), [DomiR](#fork-domir), [phall1](#fork-phall1), [sms-swe](#fork-sms-swe)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Decode OTLP trace and log exports from protobuf | `48019f5639` | gap |
| Actabl | Negotiate protobuf vs JSON on OTLP HTTP ingest | `05c61ca1a8` | gap |
| Actabl | Test protobuf and JSON ingest equivalence end to end | `f5b856eec6` | gap |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |
| phall1 | Decode OTLP protobuf bodies on ingest | `b07e851d70` | gap |
| sms-swe | Accept OTLP protobuf bodies on the ingest endpoints | `06663d3955` | gap |

<a id="fix-ingest-worker-lifetime"></a>

### `ingest/worker-lifetime`

the ingest worker or its RPC client died with the request that created it

6 changes in 4 forks: [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [chiefnoah](#fork-chiefnoah), [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Keep AsyncIngest worker in a dedicated child scope | `ed26859eb5` | gap |
| UsefulSoftwareCo | Keep collector workers alive after request cancellation | `edca7f8dd4`, `d100750a6b` | gap |
| UsefulSoftwareCo | Verify cancelled ingestion preserves concurrent writes | `6e30aee60a` | gap |
| chiefnoah | Keep the ingest worker pool alive for the whole service lifetime | `b5c0029be0` | gap |
| tim-smart | Recreate the ingest RPC client per acquisition via RcRef | `ad53592429` | gap |
| tim-smart | Hold the ingest worker client in one scoped fiber | `40973ff293` | gap |

<a id="fix-test-coverage"></a>

### `test/coverage`

tests only

9 changes in 3 forks: [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Test protobuf and JSON ingest equivalence end to end | `f5b856eec6` | gap |
| UsefulSoftwareCo | Build web and workerd assets before running tests | `03276c4011` | gap |
| UsefulSoftwareCo | Test workerd memory, queue and retention bounds | `04c1d7156d`, `25cabff78c`, `9eeda59ba3` | gap |
| UsefulSoftwareCo | Test exports larger than one statement's parameters | `15bcdea051`, `7cbec5a924` | gap |
| UsefulSoftwareCo | Test a full store through an idle trickle of exports | `c17e619e26` | gap |
| UsefulSoftwareCo | Verify cancelled ingestion preserves concurrent writes | `6e30aee60a` | gap |
| UsefulSoftwareCo | Test spans an export sends again | `57427ceb62` | gap |
| UsefulSoftwareCo | Test that eviction stops at the low-water mark | `92c9ee42dc` | gap |
| aryasaatvik | Add subprocess contract tests for the motel executable | `21dea6de80` | gap |

<a id="fix-merge-upstream-sync"></a>

### `merge/upstream-sync`

merge commit with no diff of its own

8 changes in 3 forks: [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Merge PR #1 from Actabl/fix/async-ingest-worker-scope | `20d38afd89` | gap |
| Actabl | Merge PR #2 from Actabl/feature/http-protobuf-ingest | `6ab03c85aa` | gap |
| UsefulSoftwareCo | Merge upstream Motel 0.2.8 into the fork | `f1789ad24b` | likely-present |
| notkadez | Merge origin/main (beta-66) into ai-search-key-alias-main | `a34213fdfb` | gap |
| notkadez | Merge ai-search-key-alias-main into search-index-repair-main | `e93644350f` | likely-present |
| notkadez | Merge search-index-repair-main into drop-span-attribute-index-main | `e84a3e7677` | gap |
| notkadez | Merge drop-span branch into kayden/drop-log-attribute-index-main | `86b9f47741` | gap |
| notkadez | Merge PR #8 (drop log attribute index) onto the fork mainline | `9295a9c6c3` | gap |

<a id="fix-store-size-eviction"></a>

### `store/size-eviction`

the size cap was enforced once per export, so the store overshot it

8 changes in 2 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Evict down to a low-water mark instead of once per export | `e65842b877`, `c1902da5f1` | gap |
| UsefulSoftwareCo | Persist the drain flag so a full store keeps draining | `f9f6d1baf0` | gap |
| UsefulSoftwareCo | Test a full store through an idle trickle of exports | `c17e619e26` | gap |
| UsefulSoftwareCo | Test that eviction stops at the low-water mark | `92c9ee42dc` | gap |
| UsefulSoftwareCo | Evict down to a low-water mark instead of once per export | `373a47e252` | gap |
| UsefulSoftwareCo | Bound eviction batches by spans and skip identical resends | `15d8fbd0a8` | gap |
| UsefulSoftwareCo | Refuse exports while over the bound and commit each pass at once | `5d94641077` | gap |
| msutkowski | Evict from 95% down to 90% of the size cap | `3d03f89082` | gap |

<a id="fix-docs"></a>

### `docs`

documentation only

6 changes in 2 forks: [aryasaatvik](#fork-aryasaatvik), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Align documented Bun requirement with engines.bun | `60564fa71b` | gap |
| aryasaatvik | Document every motel environment variable and URL resolution | `6d53c7d182` | gap |
| aryasaatvik | Queue the service-discovery speedup release note | `c289e5aa3c` | gap |
| aryasaatvik | Reconcile API, service and verification docs | `1b44dff968` | gap |
| aryasaatvik | Give the Effect upgrade note a changelog heading | `da77cb3e3f` | gap |
| notkadez | Document the AI text-search key alias and pin it with a test | `2773e6ee16`, `2d90a5d9a8` | gap |

<a id="fix-release-identity"></a>

### `release/identity`

the package still published under the upstream identity

3 changes in 2 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| aryasaatvik | Establish maintained fork identity as @aryasaatvik/motel | `db221bf9a0`, `243bb375c0`, `7cb9737db9` | gap |
| aryasaatvik | Ignore the generated pkg.tgz archive | `78493edfa0`, `610cd1b2e9` | gap |

<a id="fix-store-retention-blocking"></a>

### `store/retention-blocking`

retention work blocked readers and checkpoints

3 changes in 2 forks: [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound retention work and defer checkpoints for readers | `d9aec4cb1e`, `17c9c7075f`, `b0b73461e1`, `9ed236aba8`, `4980d5ad2b` | gap |
| msutkowski | Survive retention SQLITE_BUSY, bound eviction, shed ingest | `56c3d5c455` | gap |
| msutkowski | Move retention into the ingest worker and bound each pass | `f2258b9766` | gap |

<a id="fix-deps-toolchain-pin"></a>

### `deps/toolchain-pin`

the Bun or platform package version was not pinned to the runtime

2 changes in 2 forks: [aryasaatvik](#fork-aryasaatvik), [jyecusch](#fork-jyecusch)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Require Bun 1.4.4 for tooling and runtime | `ed96dbb645` | gap |
| jyecusch | Pin @effect/platform-node-shared to the pinned effect beta | `61b78ba2e1` | gap |

<a id="fix-ingest-gzip"></a>

### `ingest/gzip`

Content-Encoding: gzip bodies were rejected

2 changes in 2 forks: [femitubosun](#fork-femitubosun), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| femitubosun | Accept gzip-compressed OTLP ingest bodies | `9a79d602a6` | gap |
| phall1 | Accept gzip-compressed OTLP bodies | `634e074e37` | gap |

<a id="fix-query-ai-semconv"></a>

### `query/ai-semconv`

AI calls were missed when exporters used a different GenAI convention

2 changes in 2 forks: [julianarchila](#fork-julianarchila), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| julianarchila | Detect AI calls from GenAI semantic convention attributes | `3e7f8c6511` | gap |
| phall1 | Support OTel GenAI semconv in AI call queries | `997eb27c66` | gap |

<a id="fix-store-search-index-repair"></a>

### `store/search-index-repair`

the FTS search indexes could drift, lose rows or fail to repair

2 changes in 2 forks: [aryasaatvik](#fork-aryasaatvik), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound span search replacement and legacy mapping repair | `61f8bca79f`, `893a297f42`, `876376b753` | gap |
| notkadez | Repair and version the FTS search indexes | `c1b5b79de5`, `fe7c61092b` | gap |

<a id="fix-ui-service-selection"></a>

### `ui/service-selection`

the TUI picked a service with no traces, or ignored an explicit one

2 changes in 2 forks: [stephanschubert](#fork-stephanschubert), [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| stephanschubert | Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service | `aedc8ee644` | likely-present |
| tim-smart | Select the first service that actually has traces | `32476c590a` | gap |

<a id="fix-ui-severity-casing"></a>

### `ui/severity-casing`

log severity was matched case-sensitively, so filters missed rows

2 changes in 2 forks: [endalk200](#fork-endalk200), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Normalize log severity casing across store queries and web badges | `170809b325` | likely-present |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-release-version-bump"></a>

### `release/version-bump`

a release prep commit

18 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Release Motel 0.3.0 (first owned publish) | `4aa65b5b6b`, `a803adb0a2` | gap |
| aryasaatvik | Release Motel 0.3.1 (daemon stop fix) | `17fc1ab639`, `bec77875f4` | gap |
| aryasaatvik | Release Motel 0.3.2 (ingest readiness) | `804d62632b`, `2e8f329b13` | gap |
| aryasaatvik | Release Motel 0.3.3 (Effect 4 RC) | `a96d7d8d01`, `4ab8ec4324` | gap |
| aryasaatvik | Release Motel 0.3.4 (CI publish path) | `e08074e553` | gap |
| aryasaatvik | Release Motel 0.3.5 (severity and service selection) | `87a1bd8130` | gap |
| aryasaatvik | Release Motel 0.4.0 (readiness, bounded queries, retention) | `2bcf61457e` | gap |
| aryasaatvik | Release Motel 0.5.0 (rc.117) | `096a4c5ecf` | gap |
| aryasaatvik | Release Motel 0.5.1 (stable Effect v4) | `80d7f90af4` | gap |
| aryasaatvik | Release Motel 0.5.2 (trace search ingest index) | `92db3f0a3a` | gap |
| aryasaatvik | Release Motel 0.5.3 (Bun 1.4.4) | `ace8d59c1a` | gap |
| aryasaatvik | Release Motel 0.5.4 (LaunchAgent retention env) | `3b8ece5790` | gap |
| aryasaatvik | Release Motel 0.5.5 (oldest-first size eviction) | `017857e592` | gap |
| aryasaatvik | Release Motel 0.5.6 (index-backed service discovery) | `9b2ec8192d` | gap |
| aryasaatvik | Release Motel 0.5.7 (bounded facets, warm query process) | `5a47ba40c2` | gap |
| aryasaatvik | Release Motel 0.5.8 (AI span index) | `0070d55751` | gap |
| aryasaatvik | Release Motel 0.5.9 (Effect 4.1.2) | `9973cf81a7` | gap |
| aryasaatvik | Release Motel 0.5.10 (Effect caret ranges) | `baa8d2ba77`, `2d69949dac` | gap |

<a id="fix-service-launchagent"></a>

### `service/launchagent`

there was no managed macOS service, only a detached process

8 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Add the LaunchAgent spec, plist renderer and manager | `ae1a425c9e` | gap |
| aryasaatvik | Expose the lifecycle as `motel service` subcommands | `70285a58cb` | gap |
| aryasaatvik | Restrict service management to macOS hosts | `1b04a71f4e` | gap |
| aryasaatvik | Require a target bootout before mutating the service | `56b38617a4` | gap |
| aryasaatvik | Isolate the LaunchAgent from custom runtime directories | `33dc8f51df` | gap |
| aryasaatvik | Land the LaunchAgent branch as PR #3 (squash merge) | `b741ae24bd`, `7398a29853` | gap |
| aryasaatvik | Stop a detached daemon when the service is unloaded | `906656e5b4`, `a95c2b2524`, `5b25d8bc42` | gap |
| aryasaatvik | Carry retention settings into the LaunchAgent plist | `96590f0397`, `ff807c9a8d` | gap |

<a id="fix-tooling-cli"></a>

### `tooling/cli`

the CLI was hand-rolled instead of an Effect command tree

8 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Turn src/cli.ts query commands into Effect Command leaves | `e387f51250` | gap |
| aryasaatvik | Route the motel executable through one Effect command tree | `882e595026` | gap |
| aryasaatvik | Add subprocess contract tests for the motel executable | `21dea6de80` | gap |
| aryasaatvik | Build the CLI runtime layers once per run | `63cb3aae75` | gap |
| aryasaatvik | Land the Effect CLI branch as PR #2 (squash merge) | `96e8426d11`, `0abff9a767` | gap |
| aryasaatvik | Expose the lifecycle as `motel service` subcommands | `70285a58cb` | gap |
| aryasaatvik | Assert the Effect command tree in release validation | `eda00f30a4` | gap |
| aryasaatvik | Derive CLI version assertions from the manifest | `7158b39acb`, `2e0822372a` | gap |

<a id="fix-service-fail-closed"></a>

### `service/fail-closed`

service state was acted on when it was unknown or divergent

6 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Fail closed when the service definition is divergent | `0effd1f1ad` | gap |
| aryasaatvik | Route TUI conflict recovery through the service | `750de55667` | gap |
| aryasaatvik | Fail closed when service inspection errors | `38623be0a9` | gap |
| aryasaatvik | Treat unknown launchctl state as an error | `9cc8ac30e9` | gap |
| aryasaatvik | Refuse recovery while a service definition exists | `54cc2faa2b` | gap |
| aryasaatvik | Load an equivalent unloaded definition instead of no-op | `8a6e8f10d1` | gap |

<a id="fix-release-pipeline"></a>

### `release/pipeline`

publishing and validation were manual or incomplete

5 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Adopt Tegami for changelog-driven local releases | `788cd16a91`, `011f119e25` | gap |
| aryasaatvik | Automate Tegami publishing in GitHub Actions on rc.112 | `7cc938d979`, `47027726d6`, `a7e80b3708` | gap |
| aryasaatvik | Queue upstream maintenance fixes as a release note | `0a364c891a` | gap |
| aryasaatvik | Allow release validation on non-tag workflows | `a79d3719cb`, `e254654bdf` | gap |
| aryasaatvik | Give the Effect upgrade note a changelog heading | `da77cb3e3f` | gap |

<a id="fix-store-index-churn"></a>

### `store/index-churn`

every re-export rewrote index rows and attribute rows it did not need to

5 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `45c0e60cdb` | gap |
| UsefulSoftwareCo | Store a resent span once instead of rewriting it | `b1783f4d34`, `b4638ef6be` | gap |
| UsefulSoftwareCo | Rewrite a span's attribute rows only on re-export | `11225cd49a` | gap |
| UsefulSoftwareCo | Test spans an export sends again | `57427ceb62` | gap |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `988e2d6bec` | gap |

<a id="fix-api-surface"></a>

### `api/surface`

the HTTP surface lacked typed schemas, CORS or stable handler wiring

3 changes in 1 forks: [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| tim-smart | Serve CORS headers from the local HTTP server | `f7ceb6aac1` | gap |
| tim-smart | Resolve services once in the HTTP API group builder | `535f4e7e30` | check |
| tim-smart | Decode query params and errors through HttpApi schemas | `3f2f13e4b4` | gap |

<a id="fix-ingest-queue-bound"></a>

### `ingest/queue-bound`

nothing bounded the ingest queue, in-flight exports or stored spans

3 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Bound collector memory, ingest queue and stored spans | `89fbfd3e2d`, `e59404f080` | gap |
| UsefulSoftwareCo | Count every unstored export and hold the size bound per export | `c9422c309f` | gap |
| UsefulSoftwareCo | Hold the bound for every ingest route and never wedge on running traces | `b8993a48b3` | gap |

<a id="fix-platform-workerd"></a>

### `platform/workerd`

the collector could not run outside Bun, on workerd

3 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Run the collector on workerd behind a Durable Object | `173a24d102`, `1023fa0334` | check |
| UsefulSoftwareCo | Build web and workerd assets before running tests | `03276c4011` | gap |
| UsefulSoftwareCo | Test workerd memory, queue and retention bounds | `04c1d7156d`, `25cabff78c`, `9eeda59ba3` | gap |

<a id="fix-ingest-readiness"></a>

### `ingest/readiness`

there was no signal that ingest was ready, and the writer churned on startup

2 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Wait for ingest readiness and stop churning the writer | `11fb1365b0`, `794435ca4a` | gap |
| aryasaatvik | Expose cached ingest readiness and contention diagnostics | `c4f21cd66a`, `663fb0bdb1`, `ebd1908c5b`, `02a2e9f728` | gap |

<a id="fix-query-shared-objects"></a>

### `query/shared-objects`

the query worker wire codec rejected spans that shared an object

2 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| UsefulSoftwareCo | Fix detail endpoints failing on shared span objects | `f9ffa66f1a` | gap |

<a id="fix-store-attribute-index"></a>

### `store/attribute-index`

redundant attribute indexes cost write time and disk

2 changes in 1 forks: [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| notkadez | Drop the redundant span-attribute (trace_id, span_id) index | `e7961d435b`, `fefc531b0f` | gap |
| notkadez | Drop the redundant log-attribute (log_id) index | `54d96264bc`, `288ece960a` | gap |

<a id="fix-store-search-index-migration"></a>

### `store/search-index-migration`

search index schema changes could not migrate or reopen safely

2 changes in 1 forks: [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Key search indexes on rowid, migrate once, reopen after reset | `c9cef38dae` | gap |
| msutkowski | Rebuild trace summaries in a single transaction | `0e2ed659f7` | gap |

<a id="fix-store-sql-param-limit"></a>

### `store/sql-param-limit`

large exports exceeded the SQLite statement parameter limit

2 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Bind SQL lists as one JSON parameter | `ce0c446fd7`, `b94957cbfa` | gap |
| UsefulSoftwareCo | Test exports larger than one statement's parameters | `15bcdea051`, `7cbec5a924` | gap |

<a id="fix-daemon-identity-locale"></a>

### `daemon/identity-locale`

process identity depended on the caller's locale, so live daemons looked stale

1 changes in 1 forks: [jyecusch](#fork-jyecusch)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| jyecusch | Pin LC_ALL=C when reading daemon process identity via ps | `954c8c85c6` | gap |

<a id="fix-daemon-port-env"></a>

### `daemon/port-env`

MOTEL_OTEL_PORT/HOST were ignored by the daemon path

1 changes in 1 forks: [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL | `7f27eaba4b` | gap |

<a id="fix-daemon-spawn-cwd"></a>

### `daemon/spawn-cwd`

the daemon was spawned with the wrong working directory

1 changes in 1 forks: [femitubosun](#fork-femitubosun)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| femitubosun | Fix daemon spawn to resolve server entry from repo root | `01eb5299f8` | likely-present |

<a id="fix-daemon-startup"></a>

### `daemon/startup`

startup lifecycle logic lived inside the TUI module

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Move startup lifecycle helpers out of the TUI module | `6576d6d51e` | check |

<a id="fix-daemon-wrong-instance-stop"></a>

### `daemon/wrong-instance-stop`

stop could kill a daemon registered on a different URL

1 changes in 1 forks: [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Only stop the daemon registered on our own URL | `f89d77d775` | likely-present |

<a id="fix-ingest-base64-ids"></a>

### `ingest/base64-ids`

binary trace/span IDs arrived base64 and were stored verbatim

1 changes in 1 forks: [DomiR](#fork-domir)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |

<a id="fix-ingest-diagnostics"></a>

### `ingest/diagnostics`

the ingest RPC path gave no debug signal when it stalled

1 changes in 1 forks: [hynj](#fork-hynj)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Add debug logging across the worker RPC ingest paths | `6f00b71a1d` | gap |

<a id="fix-ingest-shutdown-race"></a>

### `ingest/shutdown-race`

the writer was closed before the worker handshake finished

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Wait for the worker handshake before closing the writer | `a77d4efa3a` | gap |

<a id="fix-ingest-status-codes"></a>

### `ingest/status-codes`

ingest failures returned an untyped error instead of 415/400/500

1 changes in 1 forks: [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Return typed HTTP statuses on OTLP ingest failures | `77a674e6d5` | gap |

<a id="fix-platform-nix"></a>

### `platform/nix`

there was no Nix or Home Manager packaging

1 changes in 1 forks: [isaac-renner](#fork-isaac-renner)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| isaac-renner | Add flake-based Nix packaging for Home Manager | `c1d5c49595` | gap |

<a id="fix-platform-windows"></a>

### `platform/windows`

process identity had no Windows implementation

1 changes in 1 forks: [davemooreuws](#fork-davemooreuws)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| davemooreuws | Give processIdentity a real Windows implementation via kernel32 FFI | `f404acd0bc` | gap |

<a id="fix-query-ai-index"></a>

### `query/ai-index`

AI-call queries had no index and scanned spans

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Add a partial index for AI-call span queries | `237ec7722c`, `21f7996cd9`, `0afcd97e2e` | gap |

<a id="fix-query-event-loop-blocking"></a>

### `query/event-loop-blocking`

telemetry queries ran on the HTTP event loop and could not be cancelled

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound query work and terminate cancelled SQLite readers | `ac8dde6d02`, `22c701b79b` | gap |

<a id="fix-query-facet-cost"></a>

### `query/facet-cost`

facet queries scanned without a bound

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound log-service and attribute-key facet cost | `561364e815`, `1ff452fae6`, `0e92a564f9` | gap |

<a id="fix-query-filter-validation"></a>

### `query/filter-validation`

malformed attribute-filter operands were accepted until query time

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Reject malformed attribute-filter operands at parse time | `c0c7778eab` | gap |

<a id="fix-query-log-lookback"></a>

### `query/log-lookback`

ID-scoped log lookups dropped logs outside the default lookback

1 changes in 1 forks: [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-query-missing-parent"></a>

### `query/missing-parent`

an empty parent span id was persisted as '' instead of NULL

1 changes in 1 forks: [chiefnoah](#fork-chiefnoah)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| chiefnoah | Persist an empty OTLP parent span id as NULL | `57244c9717` | gap |

<a id="fix-query-process-warm"></a>

### `query/process-warm`

caller aborts tore down the query process

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Keep the query process warm on caller aborts | `d50de2a066`, `5c5d7beb49`, `88612b3cdf` | gap |

<a id="fix-query-service-list-scan"></a>

### `query/service-list-scan`

listing services scanned the whole span table

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | List services with an index skip-scan | `f756be90a0`, `9dc6813120` | gap |

<a id="fix-query-span-filters"></a>

### `query/span-filters`

span search could not filter by duration or sort by it

1 changes in 1 forks: [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Add duration filter and sort to span search | `dbe302d29a` | check |

<a id="fix-store-eviction-order"></a>

### `store/eviction-order`

eviction deleted by rowid order instead of the oldest telemetry

1 changes in 1 forks: [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Evict the oldest telemetry first under size pressure | `8406402b53`, `3a9da82222`, `624c3139bd` | gap |

<a id="fix-store-orphan-sweep"></a>

### `store/orphan-sweep`

deleting logs left orphaned rows behind

1 changes in 1 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Sweep log orphans inside each log-deleting eviction batch | `770fe2cccc` | check |

<a id="fix-tooling-formatting"></a>

### `tooling/formatting`

formatting was inconsistent across the repo

1 changes in 1 forks: [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| tim-smart | Reformat the whole repo with prettier | `6212f7d9b7` | check |

<a id="fix-ui-clipboard"></a>

### `ui/clipboard`

copying used pbcopy, so it failed off macOS

1 changes in 1 forks: [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-ui-detail-layout"></a>

### `ui/detail-layout`

trace and log detail were cramped and lost state on navigation

1 changes in 1 forks: [endalk200](#fork-endalk200)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Rework web trace/log detail views into an expandable log table and bottom span inspector | `bf426b54a0` | gap |

<a id="fix-ui-lan-access"></a>

### `ui/lan-access`

the web dev server bound to loopback only

1 changes in 1 forks: [hynj](#fork-hynj)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Expose the Vite web dev server on all interfaces | `97589cbbec` | gap |

<a id="fix-ui-live-refresh"></a>

### `ui/live-refresh`

the web UI never updated without a reload

1 changes in 1 forks: [PepijnSenders](#fork-pepijnsenders)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| PepijnSenders | Add decaying live polling to the web trace list and detail pages | `6ad9a6cdf0` | check |

<a id="fix-ui-spa-deeplink"></a>

### `ui/spa-deeplink`

/trace/:id returned the old HTML page instead of the SPA

1 changes in 1 forks: [PepijnSenders](#fork-pepijnsenders)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| PepijnSenders | Drop the HTML trace page so /trace/:id serves the SPA | `25b534908f` | gap |


<a id="shared-capabilities"></a>
## Cross-fork overlap

Two different relations are recorded here, and they are not the same thing:

- **Exact duplicate** — the same diff, identical `git patch-id`, different commit SHA.
- **Shared capability** — different diffs that solve the same problem. These are competing
  implementations: pick one, port it, and close the others. This is where most of the overlap is.

Every entry below also carries the tag inline in its fork document.

## Shared capabilities

<a id="effect-upgrade"></a>

#### `effect-upgrade` — Effect upgrade: deps, module paths, API renames, layer composition

Implemented in 8 forks: [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Upgrade Effect beta.101 to 4.0.0-rc.110 | `da2ce0d280`, `b0659fb2ea` | gap |
| aryasaatvik | Upgrade Effect rc.112 to 4.0.0-rc.117 | `bf4e9d45ba`, `1a52e70347` | gap |
| aryasaatvik | Upgrade Effect rc.117 to stable 4.0.0 | `4df88a85a4`, `d8d927cc87` | gap |
| aryasaatvik | Require Bun 1.4.4 for tooling and runtime | `ed96dbb645` | gap |
| aryasaatvik | Upgrade Effect family 4.0.0 to 4.1.2 | `1322d0e948`, `09d705328f` | gap |
| aryasaatvik | Accept compatible Effect 4.x releases with ^4.1.2 | `fce2bd16a9` | gap |
| aryasaatvik | Pin @effect/platform-node-shared in the packaged dependency set | `deca1e99a3`, `a5ebbcceec` | gap |
| fbehrens | Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths | `d506917d2c` | gap |
| fbehrens | Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5 | `6ff6de6433` | gap |
| jyecusch | Pin @effect/platform-node-shared to the pinned effect beta | `61b78ba2e1` | gap |
| maxandron | Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*` | `7a24896e2c` | gap |
| meeladdawood | Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift | `e3b6995bcc` | gap |
| notkadez | Port Effect 4.0.0-beta.66 service-tag access | `00e107acfa` | likely-present |
| phall1 | Support Effect beta 66 service access | `a300751b97` | likely-present |
| timothy-taylor | Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface | `fd73df1188` | gap |
| timothy-taylor | Bump Effect 4.0.1 to 4.0.5 | `8949aa0f69` | gap |

<a id="retention"></a>

#### `retention` — Size retention: low-water eviction, oldest-first, batches, repair, orphan sweep

Implemented in 3 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Evict down to a low-water mark instead of once per export | `e65842b877`, `c1902da5f1` | gap |
| UsefulSoftwareCo | Persist the drain flag so a full store keeps draining | `f9f6d1baf0` | gap |
| UsefulSoftwareCo | Test a full store through an idle trickle of exports | `c17e619e26` | gap |
| UsefulSoftwareCo | Test that eviction stops at the low-water mark | `92c9ee42dc` | gap |
| UsefulSoftwareCo | Evict down to a low-water mark instead of once per export | `373a47e252` | gap |
| UsefulSoftwareCo | Bound eviction batches by spans and skip identical resends | `15d8fbd0a8` | gap |
| UsefulSoftwareCo | Refuse exports while over the bound and commit each pass at once | `5d94641077` | gap |
| UsefulSoftwareCo | Sweep log orphans inside each log-deleting eviction batch | `770fe2cccc` | check |
| aryasaatvik | Bound retention work and defer checkpoints for readers | `d9aec4cb1e`, `17c9c7075f`, `b0b73461e1`, `9ed236aba8`, `4980d5ad2b` | gap |
| aryasaatvik | Bound span search replacement and legacy mapping repair | `61f8bca79f`, `893a297f42`, `876376b753` | gap |
| aryasaatvik | Evict the oldest telemetry first under size pressure | `8406402b53`, `3a9da82222`, `624c3139bd` | gap |
| msutkowski | Survive retention SQLITE_BUSY, bound eviction, shed ingest | `56c3d5c455` | gap |
| msutkowski | Move retention into the ingest worker and bound each pass | `f2258b9766` | gap |
| msutkowski | Evict from 95% down to 90% of the size cap | `3d03f89082` | gap |

<a id="async-ingest-worker"></a>

#### `async-ingest-worker` — AsyncIngest worker scope, lifecycle and RPC client

Implemented in 6 forks: [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Keep AsyncIngest worker in a dedicated child scope | `ed26859eb5` | gap |
| UsefulSoftwareCo | Keep collector workers alive after request cancellation | `edca7f8dd4`, `d100750a6b` | gap |
| UsefulSoftwareCo | Verify cancelled ingestion preserves concurrent writes | `6e30aee60a` | gap |
| aryasaatvik | Wait for ingest readiness and stop churning the writer | `11fb1365b0`, `794435ca4a` | gap |
| aryasaatvik | Wait for the worker handshake before closing the writer | `a77d4efa3a` | gap |
| chiefnoah | Keep the ingest worker pool alive for the whole service lifetime | `b5c0029be0` | gap |
| hynj | Add debug logging across the worker RPC ingest paths | `6f00b71a1d` | gap |
| tim-smart | Recreate the ingest RPC client per acquisition via RcRef | `ad53592429` | gap |
| tim-smart | Hold the ingest worker client in one scoped fiber | `40973ff293` | gap |

<a id="fts-search-index"></a>

#### `fts-search-index` — FTS5 search index: schema, triggers, repair, versioning

Implemented in 3 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `45c0e60cdb` | gap |
| UsefulSoftwareCo | Store a resent span once instead of rewriting it | `b1783f4d34`, `b4638ef6be` | gap |
| UsefulSoftwareCo | Rewrite a span's attribute rows only on re-export | `11225cd49a` | gap |
| UsefulSoftwareCo | Test spans an export sends again | `57427ceb62` | gap |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `988e2d6bec` | gap |
| msutkowski | Key search indexes on rowid, migrate once, reopen after reset | `c9cef38dae` | gap |
| msutkowski | Rebuild trace summaries in a single transaction | `0e2ed659f7` | gap |
| notkadez | Repair and version the FTS search indexes | `c1b5b79de5`, `fe7c61092b` | gap |

<a id="otlp-protobuf"></a>

#### `otlp-protobuf` — OTLP protobuf ingest + binary ID normalization

Implemented in 4 forks: [Actabl](#fork-actabl), [DomiR](#fork-domir), [phall1](#fork-phall1), [sms-swe](#fork-sms-swe)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Decode OTLP trace and log exports from protobuf | `48019f5639` | gap |
| Actabl | Test protobuf and JSON ingest equivalence end to end | `f5b856eec6` | gap |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |
| phall1 | Decode OTLP protobuf bodies on ingest | `b07e851d70` | gap |
| sms-swe | Accept OTLP protobuf bodies on the ingest endpoints | `06663d3955` | gap |

<a id="daemon-startup"></a>

#### `daemon-startup` — Daemon spawn, repo-root resolution, startup lock

Implemented in 2 forks: [aryasaatvik](#fork-aryasaatvik), [femitubosun](#fork-femitubosun)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Route TUI conflict recovery through the service | `750de55667` | gap |
| aryasaatvik | Fail closed when service inspection errors | `38623be0a9` | gap |
| aryasaatvik | Move startup lifecycle helpers out of the TUI module | `6576d6d51e` | check |
| aryasaatvik | Refuse recovery while a service definition exists | `54cc2faa2b` | gap |
| femitubosun | Fix daemon spawn to resolve server entry from repo root | `01eb5299f8` | likely-present |

<a id="ingest-http-body"></a>

#### `ingest-http-body` — Ingest body decoding: content-type dispatch, gzip, JSON

Implemented in 4 forks: [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [femitubosun](#fork-femitubosun), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Negotiate protobuf vs JSON on OTLP HTTP ingest | `05c61ca1a8` | gap |
| UsefulSoftwareCo | Count every unstored export and hold the size bound per export | `c9422c309f` | gap |
| femitubosun | Accept gzip-compressed OTLP ingest bodies | `9a79d602a6` | gap |
| phall1 | Accept gzip-compressed OTLP bodies | `634e074e37` | gap |

<a id="http-api-surface"></a>

#### `http-api-surface` — HTTP API surface: schemas, extraction, cors, middleware, openapi

Implemented in 2 forks: [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Expose the Vite web dev server on all interfaces | `97589cbbec` | gap |
| tim-smart | Serve CORS headers from the local HTTP server | `f7ceb6aac1` | gap |
| tim-smart | Resolve services once in the HTTP API group builder | `535f4e7e30` | check |
| tim-smart | Decode query params and errors through HttpApi schemas | `3f2f13e4b4` | gap |

<a id="attribute-index"></a>

#### `attribute-index` — Drop/keep span and log attribute lookup indexes

Implemented in 2 forks: [aryasaatvik](#fork-aryasaatvik), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Reject malformed attribute-filter operands at parse time | `c0c7778eab` | gap |
| notkadez | Drop the redundant span-attribute (trace_id, span_id) index | `e7961d435b`, `fefc531b0f` | gap |
| notkadez | Drop the redundant log-attribute (log_id) index | `54d96264bc`, `288ece960a` | gap |

<a id="worker-rpc-codec"></a>

#### `worker-rpc-codec` — Worker RPC codec: structured clone vs JSON, schema

Implemented in 2 forks: [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| aryasaatvik | Upgrade Effect beta.90 to 4.0.0-beta.101 | `ff05082c52` | gap |

<a id="ai-call-index"></a>

#### `ai-call-index` — AI-call partial index and AI query routing

Implemented in 2 forks: [aryasaatvik](#fork-aryasaatvik), [notkadez](#fork-notkadez)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Add a partial index for AI-call span queries | `237ec7722c`, `21f7996cd9`, `0afcd97e2e` | gap |
| notkadez | Document the AI text-search key alias and pin it with a test | `2773e6ee16`, `2d90a5d9a8` | gap |

<a id="log-severity"></a>

#### `log-severity` — Log severity casing and fallback

Implemented in 2 forks: [endalk200](#fork-endalk200), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Normalize log severity casing across store queries and web badges | `170809b325` | likely-present |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="ai-call-detection"></a>

#### `ai-call-detection` — AI call detection across semantic conventions

Implemented in 2 forks: [julianarchila](#fork-julianarchila), [phall1](#fork-phall1)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| julianarchila | Detect AI calls from GenAI semantic convention attributes | `3e7f8c6511` | gap |
| phall1 | Support OTel GenAI semconv in AI call queries | `997eb27c66` | gap |

<a id="daemon-registry"></a>

#### `daemon-registry` — Daemon instance registry: identity, liveness, env adoption

Implemented in 2 forks: [jyecusch](#fork-jyecusch), [msutkowski](#fork-msutkowski)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| jyecusch | Pin LC_ALL=C when reading daemon process identity via ps | `954c8c85c6` | gap |
| msutkowski | Only stop the daemon registered on our own URL | `f89d77d775` | likely-present |

<a id="tui"></a>

#### `tui` — TUI: service selection, data loading, polling

Implemented in 2 forks: [stephanschubert](#fork-stephanschubert), [tim-smart](#fork-tim-smart)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| stephanschubert | Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service | `aedc8ee644` | likely-present |
| tim-smart | Select the first service that actually has traces | `32476c590a` | gap |

## Exact duplicates

#### Across forks

Same diff, same `git patch-id`, two commits in two forks.

| patch-id | forks | subject | commits |
| --- | --- | --- | --- |
| `21e783fada` | phall1 · sms-swe | Add OTLP protobuf ingest support | `b07e851d70` · `06663d3955` |
| `13cfe52a6a` | fbehrens · timothy-taylor | chore(deps): update effect to 4.0.1 | `d506917d2c` · `fd73df1188` |

#### Within one fork

Rebases, merges and re-releases of the same change. Each row is one catalog entry:
the SHAs are listed together and none is dropped.

| fork | patch-id | instances | subject | commits |
| --- | --- | ---: | --- | --- |
| aryasaatvik | `b23ffaadf9` | 3 | fix(service): stop detached daemon before LaunchAgent load | `906656e5b4` · `a95c2b2524` · `5b25d8bc42` |
| aryasaatvik | `cae79ef118` | 3 | chore(release): automate Tegami publishing and upgrade Effect | `7cc938d979` · `47027726d6` · `a7e80b3708` |
| notkadez | `e4882042f4` | 2 | docs(domain): clarify AI text search keys | `2773e6ee16` · `2d90a5d9a8` |
| notkadez | `9cc64f2a3a` | 2 | perf(telemetry): drop span attribute lookup index | `e7961d435b` · `fefc531b0f` |
| notkadez | `cd6620aff3` | 2 | perf(telemetry): drop log attribute lookup index | `54d96264bc` · `288ece960a` |
| aryasaatvik | `6dd0c2c781` | 2 | chore(package): establish maintained fork identity | `db221bf9a0` · `243bb375c0` |
| aryasaatvik | `e260238c25` | 2 | refactor(cli): adopt Effect command tree (#2) | `96e8426d11` · `0abff9a767` |
| aryasaatvik | `a8c558801b` | 2 | feat(service): manage per-user LaunchAgent (#3) | `b741ae24bd` · `7398a29853` |
| aryasaatvik | `1e487e8f61` | 2 | chore(release): adopt Tegami for local releases (#4) | `788cd16a91` · `011f119e25` |
| aryasaatvik | `785f94b50e` | 2 | chore(release): prepare Motel 0.3.0 (#5) | `4aa65b5b6b` · `a803adb0a2` |
| aryasaatvik | `7dd7f4c9db` | 2 | test(cli): derive version assertions from manifest (#6) | `7158b39acb` · `2e0822372a` |
| aryasaatvik | `c915b6157a` | 2 | chore(release): ignore generated package archive | `78493edfa0` · `610cd1b2e9` |
| aryasaatvik | `bd7c822de3` | 2 | chore(release): prepare Motel 0.3.1 (#8) | `17fc1ab639` · `bec77875f4` |
| aryasaatvik | `16ee9ae9b4` | 2 | fix(service): stabilize managed telemetry ingestion | `11fb1365b0` · `794435ca4a` |
| aryasaatvik | `fd7531d907` | 2 | chore(release): prepare Motel 0.3.2 (#9) | `804d62632b` · `2e8f329b13` |
| aryasaatvik | `35d6bcf583` | 2 | fix(release): pin packaged Effect runtime | `deca1e99a3` · `a5ebbcceec` |
| aryasaatvik | `e648852982` | 2 | chore(deps): upgrade Effect to 4.0.0-rc.110 | `da2ce0d280` · `b0659fb2ea` |
| aryasaatvik | `121d0e3976` | 2 | chore(release): prepare Motel 0.3.3 (#10) | `a96d7d8d01` · `4ab8ec4324` |
| aryasaatvik | `a5adeb5c4e` | 2 | fix(release): allow validation on branch workflows | `a79d3719cb` · `e254654bdf` |
| aryasaatvik | `88db0bb2a0` | 2 | perf: bound telemetry queries and cancel executing readers | `ac8dde6d02` · `22c701b79b` |
| aryasaatvik | `3e0b1d790b` | 2 | chore(deps): upgrade to stable Effect v4 | `4df88a85a4` · `d8d927cc87` |
| UsefulSoftwareCo | `2e8c933ba3` | 2 | Evict down to a low-water mark instead of once per export | `373a47e252` · `e65842b877` |
| UsefulSoftwareCo | `9643c0b975` | 2 | Delete operation index rows only for re-exported spans | `988e2d6bec` · `45c0e60cdb` |
| aryasaatvik | `4b65b020f4` | 2 | fix(service): carry retention settings into the LaunchAgent | `96590f0397` · `ff807c9a8d` |
| aryasaatvik | `2a830bdefa` | 2 | chore(deps): upgrade Effect family to 4.1.2 | `1322d0e948` · `09d705328f` |
| aryasaatvik | `bf0985d883` | 2 | Version Packages | `baa8d2ba77` · `2d69949dac` |


<a id="commit-catalog"></a>
## Commit catalog

158 logical changes across 23 forks. Each entry keeps every commit SHA that carries the change.

<a id="fork-actabl"></a>

### actabl

- fork: https://github.com/Actabl/motel
- created 2026-04-18 · last push 2026-04-18
- unique commits vs upstream `3118621`: **6**
- logical changes: **6**
- areas: `ingest`, `tests`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Keep AsyncIngest worker in a dedicated child scope

- **diff-id:** `a3603c0ed7` · **area:** `ingest` · **upstream check:** gap (24% of added lines already in upstream tree)
- **commits (1):**
  - `ed26859eb55f079dff7f4f267fb871d399c7a33f` · 2026-04-18 · Fix AsyncIngest worker scope lifetime · [diff](https://github.com/Actabl/motel/commit/ed26859eb55f079dff7f4f267fb871d399c7a33f)
- **implements:** Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts`: instead of `Effect.cached(RpcClient.make(IngestRpcs).pipe(Effect.provide(WorkerProtocol)))` plus a per-call `Effect.provideService(Scope.Scope, scope)` wrapper (`withScope`), it caches an `Effect.gen` that creates a dedicated `Scope.make()` child scope, builds `WorkerProtocol` with `Layer.buildWithScope(WorkerProtocol, workerScope)`, hands that same scope to `RpcClient.make` via `Effect.provideService(Scope.Scope, workerScope)`, registers `Scope.addFinalizer(serviceScope, closeWorkerScope)` so the worker lives until AsyncIngest shuts down, and closes the child scope on construction failure via `Effect.catchCause`. `ingestTraces`/`ingestLogs` now call the cached client directly with no scope juggling. Adds `src/services/AsyncIngest.test.ts`, which imports the layer behind a cache-busting query suffix under a fresh `MOTEL_OTEL_DB_PATH` and asserts `ingestTraces` returns `insertedSpans: 1`.
- **solves:** The lazily created RPC client and the worker protocol's background fibers were being attached to the caller's scope, so the worker (and its SQLite connection) died with whichever request happened to create it, breaking subsequent ingests. Gives the worker one lifetime tied to the service instead of to a request.
- **candidates:** `async-ingest-worker-scope` `ingest-worker-lifecycle` `worker-scope`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** medium — collides with `src/services/AsyncIngest.ts`, which upstream `main` has already restructured (forked scope + TTL cache + `RpcClient.FromGroup` error types + `ingestRpc.ts`); the test file is the only part with no upstream counterpart.

#### 2. Merge PR #1 from Actabl/fix/async-ingest-worker-scope

- **diff-id:** `EMPTY` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `20d38afd89515e2dd15b0d24811de84f74cc235d` · 2026-04-18 · Merge pull request #1 from Actabl/fix/async-ingest-worker-scope · [diff](https://github.com/Actabl/motel/commit/20d38afd89515e2dd15b0d24811de84f74cc235d)
- **implements:** Merge of branch `fix/async-ingest-worker-scope` into the fork's base (`5d50816`, first parent) landing `ed26859` (second parent). Carries no diff of its own: its tree is identical to `ed26859` and `git show` produces an empty patch (hence `EMPTY`).
- **solves:** Nothing on its own; it is the integration point that put entry 1 on the fork's mainline before the protobuf work branched from it.
- **candidates:** `async-ingest-worker-scope` `pr-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; skip it and port entry 1 directly.

#### 3. Decode OTLP trace and log exports from protobuf

- **diff-id:** `15cfb2c190` · **area:** `ingest` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `48019f56391941ec8b3722515fd17a037a28eb1e` · 2026-04-18 · Add OTLP protobuf decoder for trace and log payloads · [diff](https://github.com/Actabl/motel/commit/48019f56391941ec8b3722515fd17a037a28eb1e)
- **implements:** Adds `src/otlpProtobuf.ts` with `decodeTraceExportRequestFromProtobuf`/`decodeLogExportRequestFromProtobuf`, which `require` `@opentelemetry/otlp-transformer/build/src/generated/root` (via `import x = require(...)`), call the generated `ExportTraceServiceRequest.decode` / `ExportLogsServiceRequest.decode`, then walk the message in hand-written normalizers (`normalizeResourceSpans`→`normalizeScopeSpans`→`normalizeSpan`→`normalizeSpanEvent`, and the log-side equivalents) that hex-encode `traceId`/`spanId` bytes (`bytesToHex`), stringify long fields (`normalizeLong`), and map `AnyValue` to Motel's `OtlpAnyValue` (base64 `bytesValue`, recursive `arrayValue`/`kvlistValue`). Adds `@opentelemetry/otlp-transformer@0.214.0` to `package.json` dependencies and `bun.lock`, plus `src/otlpProtobuf.test.ts`, which encodes fixtures with the generated types and asserts the normalized output, including `intValue` becoming the string `"42"` and dropped empty fields not appearing.
- **solves:** Motel's `/v1/traces` and `/v1/logs` only understood JSON, so any OTLP exporter configured for `application/x-protobuf` (the default for several SDKs and collectors) could not deliver telemetry at all.
- **candidates:** `otlp-protobuf` `otlp-transformer-dependency` `protobuf-normalization`
- **labels:** `ingest/protobuf`
- **Overlap:** [`otlp-protobuf`](#otlp-protobuf) — also implemented in [DomiR](#fork-domir), [phall1](#fork-phall1), [sms-swe](#fork-sms-swe)
- **port-risk:** medium — `src/otlpProtobuf.ts` and the `package.json`/`bun.lock` dependency already exist on upstream `main` with a different design (ESM import of `build/esm`, `toObject` with `bytes`/`longs` string options, exported names `decodeProtobufTraces`/`decodeProtobufLogs`, plus a `protobufjs` override); only the `require`-based build path and the explicit normalizer are unique here.

#### 4. Negotiate protobuf vs JSON on OTLP HTTP ingest

- **diff-id:** `4e0e4f8c2a` · **area:** `ingest` · **upstream check:** gap (8% of added lines already in upstream tree)
- **commits (1):**
  - `05c61ca1a8b5e95a4265f71ce69af97e192985ce` · 2026-04-18 · Add OTLP HTTP content-type negotiation for traces and logs · [diff](https://github.com/Actabl/motel/commit/05c61ca1a8b5e95a4265f71ce69af97e192985ce)
- **implements:** In `src/localServer.ts` adds `parseMediaType`/`detectOtlpEncoding` (empty or `application/json` → json, `application/x-protobuf`/`application/protobuf` → protobuf, anything else → unsupported), `decodeTraceRequest`/`decodeLogRequest` dispatching to `request.json` or `request.arrayBuffer` + the new decoders, `protobufResponse` helper (`HttpServerResponse.uint8Array` with `content-type: application/x-protobuf`), and rewrites the `ingestTraces`/`ingestLogs` `handleRaw` handlers to answer 415 for unknown media types, 400 for malformed payloads (protobuf-encoded error when the request was protobuf), and an encoding-matched success body. Extends `src/otlpProtobuf.ts` with `encodeTraceExportSuccessResponseToProtobuf`/`encodeLogExportSuccessResponseToProtobuf` and a hand-rolled `encodeRpcStatusToProtobuf` (varint + length-delimited `message` field 2) for error bodies, and adds `src/otlpHttpIngest.test.ts`, which spawns `src/server.ts` on port 27697 against a temp DB and covers missing Content-Type, protobuf traces + protobuf success body, 415 on `text/plain`, 400 on junk bytes, and protobuf logs.
- **solves:** Makes the decoder from entry 3 reachable over HTTP and keeps the response body in the caller's wire format, so a protobuf-only OTLP exporter gets a valid `ExportTraceServiceResponse` instead of a JSON body it cannot parse; also replaces the catch-all 500 on a bad payload with OTLP-shaped 400/415 answers.
- **candidates:** `otlp-protobuf` `otlp-content-negotiation` `otlp-http-ingest`
- **labels:** `ingest/protobuf`
- **Overlap:** [`ingest-http-body`](#ingest-http-body) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [femitubosun](#fork-femitubosun), [phall1](#fork-phall1)
- **port-risk:** medium — rewrites the `ingestTraces`/`ingestLogs` `handleRaw` handlers and `respondRaw`-adjacent helpers in `src/localServer.ts`, which upstream `main` has since refactored around `readOtlpBody(..., decodeProtobuf)`; the 415/400 status mapping and protobuf error bodies have no upstream equivalent.

#### 5. Test protobuf and JSON ingest equivalence end to end

- **diff-id:** `7dc07d33a4` · **area:** `tests` · **upstream check:** gap (22% of added lines already in upstream tree)
- **commits (1):**
  - `f5b856eec6db396e9d635a3fecf9577563cfb554` · 2026-04-18 · Add protobuf ingest equivalence tests for storage and worker paths · [diff](https://github.com/Actabl/motel/commit/f5b856eec6db396e9d635a3fecf9577563cfb554)
- **implements:** Extends `src/services/AsyncIngest.test.ts` with a case that protobuf-decodes a trace and a log fixture and pushes both through the worker client in one run, asserting `insertedLogs: 1`. Extends `src/telemetry.test.ts` with a case that ingests a JSON trace/log pair and a protobuf trace/log pair into one store, then compares `listTraceSummaries`, `getTrace` (span id, `tags["equivalence.kind"]`) and `searchLogs` (trace id, span id, attributes) across both, proving the protobuf path reaches the same SQLite rows and tag/attribute tables as JSON.
- **solves:** Nothing verified that the new protobuf path produced identical stored, queryable telemetry rather than merely decoding without throwing — this pins equivalence at both the store and the worker boundaries.
- **candidates:** `protobuf-equivalence-tests` `otlp-protobuf` `ingest-test-coverage`
- **labels:** `ingest/protobuf` `test/coverage`
- **Overlap:** [`otlp-protobuf`](#otlp-protobuf) — also implemented in [DomiR](#fork-domir), [phall1](#fork-phall1), [sms-swe](#fork-sms-swe)
- **port-risk:** low — test-only edits to `src/telemetry.test.ts` and `src/services/AsyncIngest.test.ts`; the latter does not exist on upstream `main`, and the assertions depend on the decoder API from entry 3.

#### 6. Merge PR #2 from Actabl/feature/http-protobuf-ingest

- **diff-id:** `EMPTY` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6ab03c85aabaa69a3f30c09e22fe22a4d1a27981` · 2026-04-18 · Merge pull request #2 from Actabl/feature/http-protobuf-ingest · [diff](https://github.com/Actabl/motel/commit/6ab03c85aabaa69a3f30c09e22fe22a4d1a27981)
- **implements:** Merge of branch `feature/http-protobuf-ingest` into `20d38af` (first parent) landing `48019f`, `05c61ca`, `f5b856e` (second parent, unchanged). Carries no diff of its own — the combined diff is empty and the patch-id is blank, so `EMPTY`.
- **solves:** Nothing on its own; it is where the fork's protobuf ingest line (entries 3-5) became `Actabl/main`, which is the fork's current head.
- **candidates:** `otlp-protobuf` `otlp-content-negotiation` `pr-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; the three landed commits are entries 3-5.

<a id="fork-aryasaatvik"></a>

### aryasaatvik

- fork: https://github.com/aryasaatvik/motel
- created 2026-07-23 · last push 2026-11-16
- unique commits vs upstream `3118621`: **114**
- logical changes: **71**
- areas: `cli`, `daemon`, `deps`, `docs`, `ingest`, `platform`, `query`, `release`, `search`, `store`, `tests`, `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Establish maintained fork identity as @aryasaatvik/motel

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

#### 2. Upgrade Effect beta.90 to 4.0.0-beta.101

- **diff-id:** `d8d00a5e69` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ff05082c52a71aede8a2ae443b174ab801df7e90` · 2026-07-23 · chore(deps): upgrade Effect beta to 4.0.0-beta.101 · [diff](https://github.com/aryasaatvik/motel/commit/ff05082c52a71aede8a2ae443b174ab801df7e90)
- **implements:** Bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.0-beta.101` and `@effect/language-service` from `^0.86.2` to pin `0.87.1`, in root and `web/package.json` plus `bun.lock`. The single source edit is `src/services/queryRpc.ts`, relaxing the RPC `success` schema from `Schema.Unknown` to `Schema.Any` because beta.101 rejects `Unknown` as an RPC success schema.
- **solves:** Keeps the fork on the beta line upstream was tracking and unblocks `Schema.Any`-typed RPC results that beta.90's schema validation refused.
- **candidates:** `effect-upgrade` `rpc-schema` `effect-language-service`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`worker-rpc-codec`](#worker-rpc-codec) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco)
- **port-risk:** low — `bun.lock` and `package.json` only, plus one line in `src/services/queryRpc.ts`.

#### 3. Turn src/cli.ts query commands into Effect Command leaves

- **diff-id:** `4c0dcca534` · **area:** `cli` · **upstream check:** gap (18% of added lines already in upstream tree)
- **commits (1):**
  - `e387f51250a7e86124c69b25b7f90c974ebf968c` · 2026-07-23 · refactor(cli): migrate telemetry query commands · [diff](https://github.com/aryasaatvik/motel/commit/e387f51250a7e86124c69b25b7f90c974ebf968c)
- **implements:** Rewrites `src/cli.ts` from a `process.argv` switch into `Command.make` leaves built with `Argument.string`, `Argument.integer`, `Argument.choice` and `Argument.variadic`, exported as `queryCommands`. Each handler runs a `TelemetryStoreReadonly` effect through `queryRuntime.runPromise` with `References.MinimumLogLevel = "None"`, prints JSON via `Console.log`, and disposes the runtime in `Effect.ensuring`; free-form operands are decoded by `parseSearchSpans` and `attributeFiltersFromArgs`.
- **solves:** Removes the hand-rolled argv router so query commands are declared data with per-argument validation (`trace-stats` aggregation and `facets` type become `Argument.choice`) instead of usage strings thrown at runtime.
- **candidates:** `effect-cli` `cli-command-tree` `argument-validation`
- **labels:** `tooling/cli`
- **port-risk:** low — single file (`src/cli.ts`) plus its `queryFilters.js` imports, but it deletes every existing export shape.

#### 4. Route the motel executable through one Effect command tree

- **diff-id:** `ff59b2b637` · **area:** `cli` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `882e595026771f2babba9f29410fd64a003c5ab3` · 2026-07-23 · refactor(cli): compose Effect command tree · [diff](https://github.com/aryasaatvik/motel/commit/882e595026771f2babba9f29410fd64a003c5ab3)
- **implements:** Replaces the `src/motel.ts` argv switch with a root `Command.make("motel")` whose subcommands are `tui`, `daemon` (alias `start`), `status`, `stop`, `restart`, `server`, `mcp` plus `...queryCommands`, executed by `Command.run(motel, { version: packageJson.version })` under `BunServices.layer` and a `CliOutput.layer` whose `formatVersion` emits the bare version. `package.json` scripts and `AGENTS.md` now invoke `src/motel.ts`; bare `motel` and `tui` lazily import `./index.js`, and `restart` becomes daemon-only.
- **solves:** One native help/version/error surface for the published binary instead of two divergent argument parsers, and makes `motel restart` stop relaunching the TUI as a side effect.
- **candidates:** `effect-cli` `cli-command-tree` `package-bins`
- **labels:** `tooling/cli`
- **port-risk:** medium — rewrites `src/motel.ts`, all `package.json` scripts, and AGENTS.md command docs; collides with any other CLI/script work.

#### 5. Reject malformed attribute-filter operands at parse time

- **diff-id:** `07d57d1233` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c0c7778eab9e2b1a923c6dff5bf22371df16c5c0` · 2026-07-23 · fix(cli): validate attribute filter operands · [diff](https://github.com/aryasaatvik/motel/commit/c0c7778eab9e2b1a923c6dff5bf22371df16c5c0)
- **implements:** Adds `searchOperand`, a `Argument.string(...).pipe(Argument.mapTryCatch(...), Argument.variadic)` that throws `attribute filters must use attr.<key>=<value>` for tokens starting with `attr.` that `isAttributeFilterToken` rejects, and applies it to the variadic args of `search-spans`, `search-traces`, `trace-stats`, `search-logs` and `log-stats` in `src/cli.ts`.
- **solves:** A typo like `attr.bad` used to be treated as a service name and silently returned nothing; it is now a parse error with the correct usage.
- **candidates:** `cli-validation` `attribute-filters` `effect-cli`
- **labels:** `query/filter-validation`
- **Overlap:** [`attribute-index`](#attribute-index) — also implemented in [notkadez](#fork-notkadez)
- **port-risk:** low — additive in `src/cli.ts`, depends on `queryFilters.ts` being present.

#### 6. Add subprocess contract tests for the motel executable

- **diff-id:** `0dd6ba1407` · **area:** `tests` · **upstream check:** gap (13% of added lines already in upstream tree)
- **commits (1):**
  - `21dea6de80e1f42fce0cb410f2dbe199d65d6f07` · 2026-07-23 · test(cli): prove installed command contracts · [diff](https://github.com/aryasaatvik/motel/commit/21dea6de80e1f42fce0cb410f2dbe199d65d6f07)
- **implements:** New `src/motel.test.ts` spawns `bun run src/motel.ts` and asserts root/leaf `--help`, `--version`/`-v` output equals `0.2.6`, unknown-subcommand and bad-enum exit codes with usage on stdout and the message on stderr, JSON-only `endpoints` output, clean MCP startup for both `motel mcp` and `src/mcp.ts`, a foreground `server` that serves `/api/health` then dies on SIGTERM, and `bun pm pack` → temp-prefix install → installed `motel --version`/`motel-mcp`.
- **solves:** Protects the published binary's observable contract (help text, bare version, silent stdio for MCP, isolated install) rather than only unit-testing internals.
- **candidates:** `cli-contract-tests` `packed-binary-check` `mcp-stdio`
- **labels:** `tooling/cli` `test/coverage`
- **port-risk:** low — new file only, but it asserts the literal `0.2.6` version and needs `bun pm pack` to work.

#### 7. Build the CLI runtime layers once per run

- **diff-id:** `2666987dd8` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `63cb3aae7558fd4c6d885b7f588782abbbeccab6` · 2026-07-23 · fix(cli): compose runner services once · [diff](https://github.com/aryasaatvik/motel/commit/63cb3aae7558fd4c6d885b7f588782abbbeccab6)
- **implements:** In `src/motel.ts`, collapses `Effect.provide(BunServices.layer)` and `Effect.provide(output)` into a single `Effect.provide(Layer.mergeAll(BunServices.layer, output))`.
- **solves:** Chained `provide` calls build each layer graph separately, which duplicated expensive Bun services and stdout/output wiring for every `Command.run`.
- **candidates:** `effect-layer-composition` `effect-cli`
- **labels:** `tooling/cli`
- **port-risk:** low — three lines in `src/motel.ts`.

#### 8. Add the LaunchAgent spec, plist renderer and manager

- **diff-id:** `937d80dd4c` · **area:** `daemon` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `ae1a425c9e31125a034b7c1ca2b411904c881a5b` · 2026-07-23 · feat(service): define LaunchAgent contract · [diff](https://github.com/aryasaatvik/motel/commit/ae1a425c9e31125a034b7c1ca2b411904c881a5b)
- **implements:** New `src/launchAgent.ts` defining `buildLaunchAgentSpec` (label `dev.motel.local-server`, `gui/<uid>` domain/target, `~/Library/LaunchAgents/<label>.plist`, `programArguments` = `~/.bun/bin/bun ~/.bun/bin/motel server`, `MOTEL_*`/`PATH` environment, `RunAtLoad`/`KeepAlive`/`ProcessType: Background`), `renderLaunchAgentPlist` XML with escaping, `inspectLaunchAgentJson` + `compareLaunchAgent` field-by-field plist comparison, an injectable `LaunchAgentOperations` port, and `createLaunchAgentManager` exposing `inspect/status/install/uninstall/start/stop/restart` over `launchctl bootstrap|enable|kickstart|bootout|print` and `plutil -convert json`, writing the plist atomically via temp file + rename. `createMotelLifecycle` routes start/status/stop/restart to the agent when the definition is installed; `src/launchAgent.test.ts` (191 lines) drives every path through the operation harness.
- **solves:** Gives Motel a real per-user launchd service instead of only the detached `Bun.spawn` daemon, so telemetry ingestion survives logout/reboot and restarts on crash.
- **candidates:** `launchagent` `service-management` `macos-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** medium — two new files only, but it depends on `createDaemonManager`, `MOTEL_VERSION`/registry, and later entries rewrite it heavily.

#### 9. Expose the lifecycle as `motel service` subcommands

- **diff-id:** `4e5b854039` · **area:** `cli` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `70285a58cbae51e79657404fd8641bed425a59f9` · 2026-07-23 · feat(service): route daemon lifecycle through launchd · [diff](https://github.com/aryasaatvik/motel/commit/70285a58cbae51e79657404fd8641bed425a59f9)
- **implements:** In `src/motel.ts`, replaces direct `ensureManagedDaemon`/`getManagedDaemonStatus`/`stopManagedDaemon` calls with `createMotelLifecycle()`'s `start`/`status`/`stop`/`restart`, and adds a `service` command group with `install` (`Flag.boolean("replace")`), `status` and `uninstall` built from `createLaunchAgentManager()`. `src/motel.test.ts` asserts `motel service install --help` prints `--replace`.
- **solves:** Makes top-level `start/stop/status/restart` supervisor-aware and gives users an explicit install/uninstall path for the per-user agent.
- **candidates:** `launchagent` `cli-command-tree` `service-management`
- **labels:** `service/launchagent` `tooling/cli`
- **port-risk:** medium — `src/motel.ts` is also being edited by the CLI entries; depends on entry 7 existing.

#### 10. Fail closed when the service definition is divergent

- **diff-id:** `6e30d27a98` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0effd1f1adfec0fbb84725bf2d62d86d01e2f635` · 2026-07-23 · fix(service): protect supervised daemon lifecycle · [diff](https://github.com/aryasaatvik/motel/commit/0effd1f1adfec0fbb84725bf2d62d86d01e2f635)
- **implements:** `readInspection` now runs `plutil` through `optional` and returns `{kind:"malformed", message}` with the stderr instead of throwing; `status` always probes `launchctl print` so `manager` is `loaded`/`not-loaded`; `uninstall` boots out a loaded orphan whose plist is already gone (target-form `bootout`) and reports `removed` from the pre-bootout state. `createMotelLifecycle` gains a `route` helper that fails with an actionable `LaunchAgentError` when the definition is divergent or an orphan job is loaded, instead of silently signalling the PID.
- **solves:** A stale or hand-edited plist used to make `motel stop` kill a KeepAlive-managed child that launchd immediately respawned; the CLI now reports drift and tells the user to `motel service install --replace`.
- **candidates:** `launchagent` `fail-closed-routing` `service-drift`
- **labels:** `service/fail-closed`
- **port-risk:** medium — concentrated in `src/launchAgent.ts`, but rewrites the routing contract that entries 11-13 build on.

#### 11. Assert the Effect command tree in release validation

- **diff-id:** `acb35907af` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `eda00f30a43c947baf9df86e96b45a3b57b33cbc` · 2026-07-23 · fix(release): validate Effect CLI help · [diff](https://github.com/aryasaatvik/motel/commit/eda00f30a43c947baf9df86e96b45a3b57b33cbc)
- **implements:** `scripts/validate-release.ts` now requires the packed binary's `--help` to contain `motel <subcommand>`, `daemon, start` and `service` instead of only `motel daemon`.
- **solves:** The old assertion only passed with the hand-written usage text, so it would have failed (or passed vacuously) after the Effect command tree landed.
- **candidates:** `release-validation` `effect-cli`
- **labels:** `tooling/cli`
- **port-risk:** low — one assertion in `scripts/validate-release.ts`.

#### 12. Restrict service management to macOS hosts

- **diff-id:** `a80a0e0296` · **area:** `platform` · **upstream check:** gap (2% of added lines already in upstream tree)
- **commits (1):**
  - `1b04a71f4e2c7cdeb0d1a0cda0e994df5430cd92` · 2026-07-23 · fix(service): keep detached lifecycle portable · [diff](https://github.com/aryasaatvik/motel/commit/1b04a71f4e2c7cdeb0d1a0cda0e994df5430cd92)
- **implements:** Adds `platform: process.platform` to `LaunchAgentOperations` and `available` plus a `macOnly` wrapper to `createLaunchAgentManager`, so every manager effect fails with `Motel service management is available only on macOS LaunchAgent hosts.` off darwin; `createMotelLifecycle` gates the whole launchd branch on `service.available` and falls back to the detached manager.
- **solves:** Prevents `launchctl`/`plutil` spawns and bogus plist paths on Linux/Windows, where the fork must keep working with the detached daemon.
- **candidates:** `launchagent` `cross-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** low — additive guard inside `src/launchAgent.ts`.

#### 13. Require a target bootout before mutating the service

- **diff-id:** `5057a2a5c8` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `56b38617a4c58b3a80298f18d53bb078ceadc9ea` · 2026-07-23 · fix(service): require bootout before replacement · [diff](https://github.com/aryasaatvik/motel/commit/56b38617a4c58b3a80298f18d53bb078ceadc9ea)
- **implements:** In `src/launchAgent.ts`, `install`, `stop` and `uninstall` now probe `launchctl print <target>` and, when loaded, run `required(..., "bootout", spec.target)` — the target form, not `bootout <domain> <plistPath>` — before bootstrapping, unlinking or writing; `uninstall` returns `removed` from the booleans it captured before bootout.
- **solves:** `bootout <domain> <path>` silently no-ops when the plist on disk has already diverged from the loaded job, leaving a loaded job the following `bootstrap`/`unlink` could not replace; the target form always addresses the loaded job and a failed bootout now aborts the mutation.
- **candidates:** `launchagent` `launchctl-bootout` `service-drift`
- **labels:** `service/launchagent`
- **port-risk:** low — one file, but it changes install/uninstall ordering that later entries assume.

#### 14. Isolate the LaunchAgent from custom runtime directories

- **diff-id:** `6cd46b9b91` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `33dc8f51dfe0f5f14f1a8211edda3e7420fc61fc` · 2026-07-23 · fix(service): isolate LaunchAgent lifecycle · [diff](https://github.com/aryasaatvik/motel/commit/33dc8f51dfe0f5f14f1a8211edda3e7420fc61fc)
- **implements:** Adds `usesLaunchAgentRuntime(runtimeDirectory)` (a custom `MOTEL_RUNTIME_DIR` never equals the spec working directory), gates `createMotelLifecycle` on `service.available && usesLaunchAgentRuntime(...)`, preflights the two `programArguments` executables in `install`, and makes `restart` bootstrap first when the job is not loaded. `StartupGate.startDaemon` becomes `lifecycle.start` and gains `src/StartupGate.test.ts`.
- **solves:** A test or packaged-release run with an isolated state directory was inspecting and controlling the user's real global LaunchAgent; it now uses the detached manager and never touches the plist.
- **candidates:** `launchagent` `runtime-isolation` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** medium — `src/launchAgent.ts`, `src/StartupGate.tsx`, two test files; the TUI entry point is shared.

#### 15. Route TUI conflict recovery through the service

- **diff-id:** `d1e7a9ca8f` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `750de55667d21579c5b0a835047b5d0ccffaf66b` · 2026-07-23 · fix(tui): protect supervised conflict recovery · [diff](https://github.com/aryasaatvik/motel/commit/750de55667d21579c5b0a835047b5d0ccffaf66b)
- **implements:** `stopConflictingDaemon` in `src/StartupGate.tsx` becomes exported and takes injectable `service`/`createManager` options; when the runtime is a LaunchAgent runtime and `service.available`, it reads the service status and calls `service.stop` if the loaded job's `health.pid` matches the conflicting PID, otherwise falls through to a scoped `createDaemonManager(...).stop`. `src/StartupGate.test.ts` covers the matching and non-matching PID paths.
- **solves:** The startup conflict screen used to signal whatever PID owned the port, which for a KeepAlive-managed child meant killing a process launchd would respawn; the loaded job is now stopped through launchd.
- **candidates:** `launchagent` `tui-startup-gate` `conflict-recovery`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](#daemon-startup) — also implemented in [femitubosun](#fork-femitubosun)
- **port-risk:** medium — `src/StartupGate.tsx` is the TUI bootstrap path; conflicts with any StartupGate change.

#### 16. Fail closed when service inspection errors

- **diff-id:** `c2c442948e` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `38623be0a9804698fbfcd92e48209e1956dff0f1` · 2026-07-23 · fix(tui): fail closed on service inspection · [diff](https://github.com/aryasaatvik/motel/commit/38623be0a9804698fbfcd92e48209e1956dff0f1)
- **implements:** Replaces `.catch(() => null)` in `stopConflictingDaemon` with a catch that throws `Refusing detached recovery until Motel LaunchAgent ownership can be inspected: …`, and adds a test asserting no `daemon:stop` event fires.
- **solves:** An unreadable plist or failing `launchctl print` used to be treated as "not supervised", so conflict recovery signalled a PID it could not prove it owned.
- **candidates:** `launchagent` `fail-closed-routing` `tui-startup-gate`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](#daemon-startup) — also implemented in [femitubosun](#fork-femitubosun)
- **port-risk:** low — six lines in `src/StartupGate.tsx` plus a test.

#### 17. Move startup lifecycle helpers out of the TUI module

- **diff-id:** `3821e405aa` · **area:** `tui` · **upstream check:** check (39% of added lines already in upstream tree)
- **commits (1):**
  - `6576d6d51e1cac55a26e4cc734f30e7dc86033f8` · 2026-07-23 · fix(test): isolate startup lifecycle helpers · [diff](https://github.com/aryasaatvik/motel/commit/6576d6d51e1cac55a26e4cc734f30e7dc86033f8)
- **implements:** Extracts `startDaemon`, `stopConflictingDaemon`, `parsePort` and the `ConflictStatus` type from `src/StartupGate.tsx` into new `src/startupLifecycle.ts` (48 lines, no JSX), and points `src/StartupGate.test.ts` at the new module.
- **solves:** `bun test` importing a `.tsx` module pulled in `@opentui/react` and the whole App tree for four pure helpers; tests now load a JSX-free module.
- **candidates:** `tui-startup-gate` `module-split` `test-isolation`
- **labels:** `daemon/startup`
- **Overlap:** [`daemon-startup`](#daemon-startup) — also implemented in [femitubosun](#fork-femitubosun)
- **port-risk:** low — pure move, but any branch touching `src/StartupGate.tsx` conflicts on the deleted block.

#### 18. Treat unknown launchctl state as an error

- **diff-id:** `b243a6026c` · **area:** `daemon` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `9cc8ac30e963f437ededafeaf76cbbbae3e28876` · 2026-07-23 · fix(service): fail closed on uncertain ownership · [diff](https://github.com/aryasaatvik/motel/commit/9cc8ac30e963f437ededafeaf76cbbbae3e28876)
- **implements:** Adds `launchctlState` in `src/launchAgent.ts` (exit 0 → `loaded`; exit 113 or `ESRCH`/`Could not find service`/`No such process` → `not-loaded`; anything else → `unknown`) and `requireKnownLaunchctlState`, which throws `Unable to determine Motel LaunchAgent state from launchctl…`; install/start/stop/restart/uninstall and the lifecycle `route`/`status` all go through it. `usesLaunchAgentRuntime` is widened to compare runtime dir, database path, base/query URL, host and port against the spec, honouring `XDG_STATE_HOME` and every `MOTEL_OTEL_*` override, and `startupLifecycle` refuses recovery for a loaded job belonging to another PID or an unknown state.
- **solves:** Any non-zero `launchctl print` used to mean "not loaded", so a permission error or launchd hiccup could be read as "safe to signal directly"; unknown now aborts the mutation with a diagnostic.
- **candidates:** `launchagent` `fail-closed-routing` `runtime-isolation`
- **labels:** `service/fail-closed`
- **port-risk:** medium — rewrites status derivation and every mutation entry point in `src/launchAgent.ts`; touches `src/startupLifecycle.ts`.

#### 19. Refuse recovery while a service definition exists

- **diff-id:** `72b91b5484` · **area:** `tui` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `54cc2faa2b6aba95510078ed0f28400c9e4c3fe9` · 2026-07-23 · fix(tui): require absent service before recovery · [diff](https://github.com/aryasaatvik/motel/commit/54cc2faa2b6aba95510078ed0f28400c9e4c3fe9)
- **implements:** `stopConflictingDaemon` in `src/startupLifecycle.ts` adds a third guard after the loaded/unknown checks: if `serviceStatus?.configuration !== "missing"` it throws `Refusing detached recovery while a Motel LaunchAgent definition is present.` The test helper `serviceStatus` gains `configuration`/`manager` overrides plus a not-loaded-but-present case.
- **solves:** A present-but-unloaded definition was still treated as absent, letting the TUI kill a detached daemon that launchd would take over on the next load.
- **candidates:** `launchagent` `conflict-recovery` `fail-closed-routing`
- **labels:** `service/fail-closed`
- **Overlap:** [`daemon-startup`](#daemon-startup) — also implemented in [femitubosun](#fork-femitubosun)
- **port-risk:** low — three lines in `src/startupLifecycle.ts` plus tests.

#### 20. Land the Effect CLI branch as PR #2 (squash merge)

- **diff-id:** `e260238c25` · **area:** `cli` · **upstream check:** gap (12% of added lines already in upstream tree)
- **commits (2):**
  - `96e8426d11a5ca4ce96934aaa7759995e100f014` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2) · [diff](https://github.com/aryasaatvik/motel/commit/96e8426d11a5ca4ce96934aaa7759995e100f014)
  - `0abff9a76744478d3124e0979986722cc587330e` · 2026-07-24 · refactor(cli): adopt Effect command tree (#2) · [diff](https://github.com/aryasaatvik/motel/commit/0abff9a76744478d3124e0979986722cc587330e)
- **implements:** Squash-merge of the `refactor/effect-cli` branch (entries 1-5 above) onto a newer base; `src/cli.ts`, `src/motel.ts`, `src/motel.test.ts`, `package.json` scripts and `AGENTS.md` are byte-identical to the branch tip `63cb3aae`. It also carries the dependency work the branch needed: `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` 4.0.0-beta.90 → 4.0.0-beta.101, `@effect/language-service` → 0.87.1, the matching `web/package.json` and `bun.lock` entries, and `Schema.Unknown` → `Schema.Any` for the `QueryRpcs.query` success schema.
- **solves:** Puts the command tree on the base the rest of the fork builds from, and moves the fork onto the Effect beta whose `effect/unstable/cli` API the refactor depends on.
- **candidates:** `effect-cli` `effect-upgrade` `dependency-bump`
- **labels:** `tooling/cli`
- **port-risk:** medium — touches `bun.lock`, root and `web/package.json` plus `src/services/queryRpc.ts`; the Effect beta bump will collide with any other dependency work.

#### 21. Load an equivalent unloaded definition instead of no-op

- **diff-id:** `b03fd2489a` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `8a6e8f10d17fe8b329fa81919f484429c01a880d` · 2026-07-24 · fix(service): reconcile linked LaunchAgent installs (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/8a6e8f10d17fe8b329fa81919f484429c01a880d)
- **implements:** In `src/launchAgent.ts`, `install` no longer returns early on `comparison.kind === "equivalent"`; it reads the manager state first, returns unchanged only when loaded, and otherwise runs `requireExecutables()` then `bootstrap`/`enable`/`kickstart` without rewriting the plist. The executable preflight moves into `requireExecutables()` and its message points at `~/.bun/bin/bun` and `bun link` for `~/.bun/bin/motel`. README gains a "macOS service from the maintained checkout" section documenting `bun install`, `web:build`, `bun link`, `motel service install`.
- **solves:** A definition written by an earlier install stayed unloaded after `motel service install` claimed success, because the equivalent check short-circuited before launchd was touched; also documents the `bun link` topology the pinned paths require.
- **candidates:** `launchagent` `service-install` `documentation`
- **labels:** `service/fail-closed`
- **port-risk:** low — one install branch plus README, though it assumes `requireExecutables` and `launchctlState` from earlier entries.

#### 22. Land the LaunchAgent branch as PR #3 (squash merge)

- **diff-id:** `a8c558801b` · **area:** `daemon` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (2):**
  - `b741ae24bd1e916ee9610e4286e5c6c7723468f9` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3) · [diff](https://github.com/aryasaatvik/motel/commit/b741ae24bd1e916ee9610e4286e5c6c7723468f9)
  - `7398a29853c344ac01b9f7ae4ac88718f52d622f` · 2026-07-24 · feat(service): manage per-user LaunchAgent (#3) · [diff](https://github.com/aryasaatvik/motel/commit/7398a29853c344ac01b9f7ae4ac88718f52d622f)
- **implements:** Squash-merge of the `feat/launchagent` stack (entries 7-19) onto `96e8426d11`; `src/launchAgent.ts` (462 lines), `src/launchAgent.test.ts` (430), `src/startupLifecycle.ts`, `src/StartupGate.tsx`, `src/StartupGate.test.ts`, `src/motel.ts`, `src/motel.test.ts`, `README.md` and `scripts/validate-release.ts` end byte-identical to the branch tip `8a6e8f10d1`.
- **solves:** Lands the whole service feature on the CLI base; the commit message documents the contract — pinned `~/.bun/bin` executables, equivalent-loaded no-op, divergent/orphan/unknown states failing closed, macOS-only boundary, and exact-identity gating so packaged-release runs never control user service state.
- **candidates:** `launchagent` `service-management` `macos-platform` `daemon-lifecycle`
- **labels:** `service/launchagent`
- **port-risk:** high — nine files including the TUI entry point and release validation; it is the landed form of ten other entries and should be ported as one unit.

#### 23. Adopt Tegami for changelog-driven local releases

- **diff-id:** `1e487e8f61` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `788cd16a918701d3cc70f722d908044ea15e8269` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4) · [diff](https://github.com/aryasaatvik/motel/commit/788cd16a918701d3cc70f722d908044ea15e8269)
  - `011f119e25cef10d0e8266fddf0b3cd88a0d3ddd` · 2026-07-26 · chore(release): adopt Tegami for local releases (#4) · [diff](https://github.com/aryasaatvik/motel/commit/011f119e25cef10d0e8266fddf0b3cd88a0d3ddd)
- **implements:** Deletes `.github/workflows/publish.yml` (the tag-triggered OIDC publisher), pins `tegami@1.2.6`, adds `scripts/tegami.mts` (a `tegami()` config with `ignore: ["motel-web"]`, `npm.client: "bun"`, the `github` plugin targeting `aryasaatvik/motel` with `versionPr.branch: tegami/version-packages` / `base: dev`, and a `motelTag` post-plugin that sets `git.tag = v<version>`), adds `tegami`/`version:packages`/`release:check`/`release` npm scripts, `docs/release.md`, and the first changelog entry `.tegami/maintained-fork.md`.
- **solves:** Replaces a tag-push GitHub Action that could race or duplicate a release with an attended version-PR flow, and gives the fork a changelog source of truth (`CHANGELOG.md` generated from `.tegami/*.md`).
- **candidates:** `tegami` `release-automation` `changelog` `version-pr` `release-scripts`
- **labels:** `release/pipeline`
- **port-risk:** medium — deletes `.github/workflows/publish.yml`, which upstream owns, and adds `scripts/tegami.mts`; any port that keeps GitHub Actions publishing must drop that deletion.

#### 24. Release Motel 0.3.0 (first owned publish)

- **diff-id:** `785f94b50e` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `4aa65b5b6b056f682976fc5700ab8e173a8c816e` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5) · [diff](https://github.com/aryasaatvik/motel/commit/4aa65b5b6b056f682976fc5700ab8e173a8c816e)
  - `a803adb0a2c6c1d51a74bf8500aecbb25e8ddcbf` · 2026-07-26 · chore(release): prepare Motel 0.3.0 (#5) · [diff](https://github.com/aryasaatvik/motel/commit/a803adb0a2c6c1d51a74bf8500aecbb25e8ddcbf)
- **implements:** Tegami version-PR output: consumes `.tegami/maintained-fork.md` into a new `CHANGELOG.md` (`## @aryasaatvik/motel@0.3.0`) covering fork ownership, the Effect-native CLI, LaunchAgent management and the Effect upgrade; writes `.tegami/publish-lock.yaml`; bumps `package.json` `0.2.6` -> `0.3.0`.
- **solves:** Produces the first publishable version under the new scope, which the attended first `npm publish` needs before npm trusted publishing can be configured against the repo.
- **candidates:** `release-versioning` `changelog` `publish-lock`
- **labels:** `release/version-bump`
- **port-risk:** low — `package.json` version, `CHANGELOG.md`, `.tegami/*` only.

#### 25. Ignore the generated pkg.tgz archive

- **diff-id:** `c915b6157a` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `78493edfa0040ca381f8fc4f51c965e159e8b101` · 2026-07-26 · chore(release): ignore generated package archive · [diff](https://github.com/aryasaatvik/motel/commit/78493edfa0040ca381f8fc4f51c965e159e8b101)
  - `610cd1b2e9d4185dd447a6f790698dc6a0607058` · 2026-07-26 · chore(release): ignore generated package archive · [diff](https://github.com/aryasaatvik/motel/commit/610cd1b2e9d4185dd447a6f790698dc6a0607058)
- **implements:** Adds `pkg.tgz` to `.gitignore`.
- **solves:** `npm pack`/`bun pm pack` scratch artifacts from a local release were showing up as untracked files in the release worktree.
- **candidates:** `gitignore` `release-hygiene`
- **labels:** `release/identity`
- **port-risk:** low — `.gitignore` only.

#### 26. Release Motel 0.3.1 (daemon stop fix)

- **diff-id:** `bd7c822de3` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `17fc1ab639ea9305ab6b6fee6e5ad36b526fbe21` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8) · [diff](https://github.com/aryasaatvik/motel/commit/17fc1ab639ea9305ab6b6fee6e5ad36b526fbe21)
  - `bec77875f49044a7335bd8c710a7efa58a1556a1` · 2026-07-26 · chore(release): prepare Motel 0.3.1 (#8) · [diff](https://github.com/aryasaatvik/motel/commit/bec77875f49044a7335bd8c710a7efa58a1556a1)
- **implements:** Tegami version PR: consumes `.tegami/stop-unloaded-daemon.md` ("Stop detached daemons during LaunchAgent transitions") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, bumps `0.3.0` -> `0.3.1`.
- **solves:** Publishes the patch that makes `motel stop` terminate a verified detached daemon when the LaunchAgent plist exists but is not loaded.
- **candidates:** `release-versioning` `launchagent` `daemon-stop`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 27. Derive CLI version assertions from the manifest

- **diff-id:** `7dd7f4c9db` · **area:** `tests` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `7158b39acb026c50f273e7414d34643395efb40c` · 2026-07-26 · test(cli): derive version assertions from manifest (#6) · [diff](https://github.com/aryasaatvik/motel/commit/7158b39acb026c50f273e7414d34643395efb40c)
  - `2e0822372a807be7882c99a1f18f729e619bf7de` · 2026-07-26 · test(cli): derive version assertions from manifest (#6) · [diff](https://github.com/aryasaatvik/motel/commit/2e0822372a807be7882c99a1f18f729e619bf7de)
- **implements:** `src/motel.test.ts` imports `../package.json` with `{ type: "json" }`, computes `expectedVersion = \`${rootPackage.version}\n\`` and uses it for both the `--version`/`-v` assertions and the packed-binary assertion, replacing the hardcoded `"0.2.6\n"`.
- **solves:** Every version bump broke the fork's own test suite until someone edited two literals; the tests now follow the manifest through Tegami release bumps.
- **candidates:** `cli-contract-tests` `release-versioning`
- **labels:** `tooling/cli`
- **port-risk:** low — test file only, needs `resolveJsonModule`-style JSON import support that Bun provides.

#### 28. Stop a detached daemon when the service is unloaded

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

#### 29. Release Motel 0.3.2 (ingest readiness)

- **diff-id:** `fd7531d907` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `804d62632b45946a1350f59fd1e630e401f9ab12` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9) · [diff](https://github.com/aryasaatvik/motel/commit/804d62632b45946a1350f59fd1e630e401f9ab12)
  - `2e8f329b132c848815be3d7247f2a38926c9a80c` · 2026-08-11 · chore(release): prepare Motel 0.3.2 (#9) · [diff](https://github.com/aryasaatvik/motel/commit/2e8f329b132c848815be3d7247f2a38926c9a80c)
- **implements:** Tegami version PR consuming `.tegami/2026-08-11-ingest-readiness.md` ("Stabilize managed telemetry ingestion": managed services wait for trace/log readiness before reporting startup success, aborted requests no longer replace shared workers, SQLite init waits for writer locks) into `CHANGELOG.md`; bumps `0.3.1` -> `0.3.2`.
- **solves:** Ships the readiness/lock-ordering fixes so `motel start` no longer reports success against a store that cannot write.
- **candidates:** `release-versioning` `ingest-readiness` `worker-lifecycle`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 30. Wait for ingest readiness and stop churning the writer

- **diff-id:** `16ee9ae9b4` · **area:** `ingest` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (2):**
  - `11fb1365b096e79701693a2e61935928e35163e8` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion · [diff](https://github.com/aryasaatvik/motel/commit/11fb1365b096e79701693a2e61935928e35163e8)
  - `794435ca4a8a9400b2f5c100aa81cbac90932360` · 2026-08-11 · fix(service): stabilize managed telemetry ingestion · [diff](https://github.com/aryasaatvik/motel/commit/794435ca4a8a9400b2f5c100aa81cbac90932360)
- **implements:** `src/launchAgent.ts` gains `probeDaemonIngest` (POST `{}` to `/v1/traces` and `/v1/logs` on 127.0.0.1:27686 with a 3s timeout) and a `waitForReady` loop (30s deadline, 100ms poll) requiring `health.running && health.managed` and a successful probe; `install`/`start`/`restart` return `readyStatus()` instead of `status`. `src/services/AsyncIngest.ts` and `src/services/TelemetryQuery.ts` replace `Effect.cachedInvalidateWithTTL(...)` with `Effect.cached` and drop the `onError` scope-close/invalidate, so one lazy writer generation per server scope. `src/services/TelemetryStore.ts` sets `PRAGMA busy_timeout = 15000` before header pragmas and no longer swallows SQLite lock errors during bootstrap.
- **solves:** A managed service reported success before it could ingest, and a storm of aborted client requests could invalidate a newer cached worker and orphan its SQLite writer/maintenance fibers; a writer starting during lock contention also continued with a half-initialised store.
- **candidates:** `ingest-readiness` `launchagent` `sqlite-busy-timeout` `worker-lifecycle`
- **labels:** `ingest/readiness`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** medium — spread across `src/launchAgent.ts`, two RPC service modules and `TelemetryStore.ts`; the `Effect.cached` change alters retry behaviour and collides with store work.

#### 31. Pin @effect/platform-node-shared in the packaged dependency set

- **diff-id:** `35d6bcf583` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `deca1e99a384aa02d3a43a99f8226e8f34225c9d` · 2026-08-11 · fix(release): pin packaged Effect runtime · [diff](https://github.com/aryasaatvik/motel/commit/deca1e99a384aa02d3a43a99f8226e8f34225c9d)
  - `a5ebbcceecb481f15a0ca9d5411badb090040145` · 2026-08-11 · fix(release): pin packaged Effect runtime · [diff](https://github.com/aryasaatvik/motel/commit/a5ebbcceecb481f15a0ca9d5411badb090040145)
- **implements:** Adds `"@effect/platform-node-shared": "4.0.0-beta.101"` to `dependencies` in `package.json` and to the root workspace entry in `bun.lock`.
- **solves:** The package resolved a transitive `@effect/platform-node-shared` by hoisting, so a packed/installed binary could load a different Effect runtime generation than the rest of the tree.
- **candidates:** `dependency-bump` `effect-upgrade` `packaged-binary`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** low — two dependency lines, but the version must match whatever Effect beta the fork uses.

#### 32. Upgrade Effect beta.101 to 4.0.0-rc.110

- **diff-id:** `e648852982` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `da2ce0d28057e42fd56500c233dd9a3c0deab0b9` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110 · [diff](https://github.com/aryasaatvik/motel/commit/da2ce0d28057e42fd56500c233dd9a3c0deab0b9)
  - `b0659fb2ea504e875be6061ea310a164d883bf48` · 2026-08-23 · chore(deps): upgrade Effect to 4.0.0-rc.110 · [diff](https://github.com/aryasaatvik/motel/commit/b0659fb2ea504e875be6061ea310a164d883bf48)
- **implements:** Moves `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0-rc.110` in root, `web/package.json` and `bun.lock`; adds the `2026-08-23-effect-rc.md` changelog entry. Source adjustments: `src/mcp.ts` passes an explicit `protocols` list (`McpProtocol.v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05`) to `McpServer.layerStdio`, `src/services/ingestRpc.ts` and `src/services/queryRpc.ts` switch `Schema.TaggedErrorClass` to `Schema.TaggedError`, `src/motel.ts` gives `Flag.boolean("replace")` an explicit `Flag.withDefault(false)`, and `src/motel.test.ts` raises one timeout to 20s.
- **solves:** Leaves the beta line for published RC APIs — tagged errors, defaulted optional CLI booleans, and the MCP protocol adapter — that the CLI and MCP server had been working around.
- **candidates:** `effect-upgrade` `tagged-error` `mcp-protocol` `cli-flags`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — touches `src/mcp.ts`, `src/motel.ts`, `src/services/{ingestRpc,queryRpc}.ts`; the tagged-error and MCP protocol changes collide with any upstream Effect bump.

#### 33. Release Motel 0.3.3 (Effect 4 RC)

- **diff-id:** `121d0e3976` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `a96d7d8d01819be945f03df5ad4089c032868e95` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10) · [diff](https://github.com/aryasaatvik/motel/commit/a96d7d8d01819be945f03df5ad4089c032868e95)
  - `4ab8ec432457b7f44d14bd5946f0e204fc2b4ceb` · 2026-08-23 · chore(release): prepare Motel 0.3.3 (#10) · [diff](https://github.com/aryasaatvik/motel/commit/4ab8ec432457b7f44d14bd5946f0e204fc2b4ceb)
- **implements:** Tegami version PR consuming `.tegami/2026-08-23-effect-rc.md` ("Run Motel on Effect 4 RC", noting the MCP server advertises published protocol revisions and `service install` still treats `--replace` as optional) into `CHANGELOG.md`; bumps `0.3.2` -> `0.3.3`.
- **solves:** Publishes the rc.110 migration so downstream installs stop resolving a beta.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 34. Automate Tegami publishing in GitHub Actions on rc.112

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

#### 35. Release Motel 0.3.4 (CI publish path)

- **diff-id:** `16304ac135` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e08074e553161038b10dab054e3b42ddef10de9d` · 2026-08-30 · chore(release): prepare Motel 0.3.4 (#13) · [diff](https://github.com/aryasaatvik/motel/commit/e08074e553161038b10dab054e3b42ddef10de9d)
- **implements:** Tegami version PR consuming `.tegami/2026-08-30-effect-rc.md` ("Run Motel on Effect 4 RC 112" plus trusted publishing without `NPM_TOKEN`) into `CHANGELOG.md`; bumps `0.3.3` -> `0.3.4`.
- **solves:** First version published through the new `publish.yml` OIDC path instead of a local attended release.
- **candidates:** `release-versioning` `trusted-publishing`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 36. Allow release validation on non-tag workflows

- **diff-id:** `a5adeb5c4e` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `a79d3719cbef4d7e9998258e95045319ecdc8048` · 2026-08-30 · fix(release): allow validation on branch workflows · [diff](https://github.com/aryasaatvik/motel/commit/a79d3719cbef4d7e9998258e95045319ecdc8048)
  - `e254654bdf6e0604650df588310a334179a2e662` · 2026-08-30 · fix(release): allow validation on branch workflows (#12) · [diff](https://github.com/aryasaatvik/motel/commit/e254654bdf6e0604650df588310a334179a2e662)
- **implements:** In `scripts/validate-release.ts`, the tag-identity assertion now runs only when `process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_REF_TYPE === "tag"`.
- **solves:** `release:validate` failed on pull-request and branch CI runs because `GITHUB_ACTIONS` was true while `GITHUB_REF_NAME` was a branch, so validation could only be exercised on a release tag.
- **candidates:** `release-validation` `ci-workflows`
- **labels:** `release/pipeline`
- **port-risk:** low — one conditional in `scripts/validate-release.ts`.

#### 37. Queue upstream maintenance fixes as a release note

- **diff-id:** `2fd5e20051` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0a364c891afef6cc71ba7972e091580319dee059` · 2026-09-07 · chore(release): queue upstream maintenance fixes · [diff](https://github.com/aryasaatvik/motel/commit/0a364c891afef6cc71ba7972e091580319dee059)
- **implements:** Adds `.tegami/2026-09-07-upstream-maintenance.md` (`patch`) describing the explicit-service-before-remembered-selection TUI fix, case-insensitive severity search, consistent severity stats/facets, and the matching severity index, with no code or version change.
- **solves:** Attaches the user-facing note to the maintenance work so the next `version:packages` run folds it into `CHANGELOG.md`; split out because the code landed in other commits.
- **candidates:** `changelog-entry` `tegami` `severity-search` `tui-service-selection`
- **labels:** `release/pipeline`
- **port-risk:** low — one `.tegami/*.md` file.

#### 38. Release Motel 0.3.5 (severity and service selection)

- **diff-id:** `e1f8eb7c43` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `87a1bd81300ddece3d39f724336b7a2ed4579390` · 2026-09-07 · chore(release): prepare Motel 0.3.5 (#14) · [diff](https://github.com/aryasaatvik/motel/commit/87a1bd81300ddece3d39f724336b7a2ed4579390)
- **implements:** Tegami version PR consuming `.tegami/2026-09-07-upstream-maintenance.md` ("Honor explicit services and normalize severity queries") into `CHANGELOG.md`; bumps `0.3.4` -> `0.3.5`.
- **solves:** Publishes the TUI service-selection and severity-normalization fixes with their index.
- **candidates:** `release-versioning` `severity-search` `tui-service-selection`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 39. Release Motel 0.4.0 (readiness, bounded queries, retention)

- **diff-id:** `c2f7f13f16` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `2bcf61457e62d010ac2e0c341b44c3388270506a` · 2026-09-07 · chore(release): prepare Motel 0.4.0 (#19) · [diff](https://github.com/aryasaatvik/motel/commit/2bcf61457e62d010ac2e0c341b44c3388270506a)
- **implements:** Tegami version PR folding three pending entries (`.tegami/2026-09-07-ingest-readiness.md`, `2026-09-07-bounded-queries.md`, `2026-09-07-bounded-maintenance.md`) into `CHANGELOG.md`: `GET /api/readiness` + `motel status` diagnostics, atomic shared startup lock, bounded FIFO readonly queries with HTTP 503/504, TUI refresh coalescing, and checkpoint/retention batching. Bumps `0.3.5` -> `0.4.0` (minor for the new endpoint/semantic changes).
- **solves:** Publishes the 0.4.0 query-bounding and retention-release trio under one minor version so consumers can pin a coherent set.
- **candidates:** `release-versioning` `query-bounding` `readiness-endpoint` `size-eviction`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 40. Expose cached ingest readiness and contention diagnostics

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

#### 41. Bound retention work and defer checkpoints for readers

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
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — introduces `src/services/retention.ts` and rewrites ~300 lines of `TelemetryStore.ts` query paths plus `config.ts`; no other fork slice touches `retention.ts`, but any `TelemetryStore.ts` change collides.

#### 42. Bound query work and terminate cancelled SQLite readers

- **diff-id:** `88db0bb2a0` · **area:** `query` · **upstream check:** gap (5% of added lines already in upstream tree)
- **commits (2):**
  - `ac8dde6d025200e0a0ef5cc83b1afc363ddece13` · 2026-09-07 · perf: bound telemetry queries and cancel executing readers · [diff](https://github.com/aryasaatvik/motel/commit/ac8dde6d025200e0a0ef5cc83b1afc363ddece13)
  - `22c701b79b543a430f353a59b7044091a9f1d397` · 2026-09-07 · perf: bound query work and terminate cancelled SQLite readers (#18) · [diff](https://github.com/aryasaatvik/motel/commit/22c701b79b543a430f353a59b7044091a9f1d397)
- **implements:** Adds `src/services/queryScheduler.ts` (FIFO admission with `capacity` from `MOTEL_OTEL_QUERY_CAPACITY`, per-request `MOTEL_OTEL_QUERY_DEADLINE_MS`, abort/deadline → `SIGKILL` of the readonly child process) and `src/services/telemetryQueryProcess.ts` (Bun.spawn IPC shim owning a worker so a native SQLite call can be interrupted). `queryRpc.ts` drops the RPC group for `QueryRequest`/`QueryReply` schemas plus `QueryOverloaded`/`QueryDeadlineExceeded`/`QueryUnavailable`; `telemetryQueryWorker.ts` becomes a raw `postMessage` loop over `TelemetryStoreReadonly`; `TelemetryQuery.ts` drives the scheduler through `Effect.tryPromise`. `httpApi.ts` adds `QueryFailures` (503 overloaded/unavailable, 504 deadline) to every query endpoint, `localServer.ts` maps them via `queryErrorResponse` and sets `idleTimeout`, and the TUI loaders abort in-flight fetches on refresh/cancel.
- **solves:** A single long SQLite query in the readonly worker blocked the event loop and could not be cancelled, so one expensive search stalled every other request and a dead worker stayed dead. This bounds concurrency, enforces a deadline, and lets cancellation actually reclaim the process and its WAL snapshot.
- **candidates:** `query-bounding` `query-deadline` `reader-cancellation` `query-capacity` `query-worker`
- **labels:** `query/event-loop-blocking`
- **port-risk:** medium — replaces the RPC-based `queryRpc.ts`/`telemetryQueryWorker.ts`/`TelemetryQuery.ts` triple and touches `httpApi.ts`, `localServer.ts`, `config.ts`, and TUI loader/cache files.

#### 43. Align documented Bun requirement with engines.bun

- **diff-id:** `3f40d66837` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `60564fa71ba06cfc433eb05537b659717b2da847` · 2026-09-10 · docs: align Bun requirement with package engines (#20) · [diff](https://github.com/aryasaatvik/motel/commit/60564fa71ba06cfc433eb05537b659717b2da847)
- **implements:** Changes one `README.md` line from "Bun v1.1 or newer" to "matching `package.json` `engines.bun` (`>=1.3.0`)", making the manifest the single source of truth rather than repeating a version number in prose.
- **solves:** Installers were told Bun 1.1 was enough while `engines.bun` already required `>=1.3.0`.
- **candidates:** `docs-bun-version` `readme`
- **labels:** `docs`
- **port-risk:** low — one `README.md` line.

#### 44. Upgrade Effect rc.112 to 4.0.0-rc.117

- **diff-id:** `072f247589` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `bf4e9d45ba452c8fdca03566dcf5a45fd361c497` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117 · [diff](https://github.com/aryasaatvik/motel/commit/bf4e9d45ba452c8fdca03566dcf5a45fd361c497)
  - `1a52e70347fb57b8d721e8dfb0853eb5c3b8ffc7` · 2026-09-24 · chore(deps): upgrade Effect to 4.0.0-rc.117 (#21) · [diff](https://github.com/aryasaatvik/motel/commit/1a52e70347fb57b8d721e8dfb0853eb5c3b8ffc7)
- **implements:** Moves the Effect family from `4.0.0-rc.112` to `4.0.0-rc.117` and `@effect/language-service` `0.87.1` -> `0.87.2`. Code adaptation: `src/cli.ts` renames CLI constructors to PascalCase (`Argument.string`->`Argument.String`, `Argument.integer`->`Argument.Int`, `Argument.choice`->`Argument.Literals`), `src/motel.ts` uses `Flag.Boolean`, `src/mcp.ts` replaces `Logger.consolePretty({ stderr: true })` with `Layer.merge(Logger.layer([Logger.consolePretty()]), Layer.succeed(Logger.LogToStderr, true))`, and `RpcSerialization.layerMsgPack` provisions are dropped from `src/services/AsyncIngest.ts` and `src/services/telemetryWorker.ts`. Adds `.tegami/2026-09-24-effect-rc117.md`. The #21 variant additionally carries the worker-handshake `Latch`/`Scope.addFinalizer` code because its branch base predated it; that hunk belongs to the ingest slice, not this bump.
- **solves:** Hosts overriding `effect` to rc.113+ crashed at startup with `Argument.string is not a function`; MCP logs were being written to stdout and corrupting the stdio protocol.
- **candidates:** `effect-upgrade` `cli-constructors` `mcp-logging` `rpc-serialization`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** high — `src/cli.ts`, `src/motel.ts`, `src/mcp.ts` and both RPC service files; any upstream port that also renames CLI arguments or fixes MCP logging will conflict, and the `AsyncIngest` hunk overlaps another slice's commit.

#### 45. Release Motel 0.5.0 (rc.117)

- **diff-id:** `2feeb14bf9` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `096a4c5ecfca627dbd0c93375d2f9539649765b6` · 2026-09-24 · chore(release): prepare Motel 0.5.0 (#22) · [diff](https://github.com/aryasaatvik/motel/commit/096a4c5ecfca627dbd0c93375d2f9539649765b6)
- **implements:** Tegami version PR consuming `.tegami/2026-09-24-effect-rc117.md` ("Run on Effect 4.0.0-rc.117", naming the `Argument.string` startup crash and MCP logs moving to stderr) into `CHANGELOG.md`; bumps `0.4.0` -> `0.5.0`.
- **solves:** Publishes the rc.117 fix as a minor so consumers regaining the startup crash can pin past it.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 46. Wait for the worker handshake before closing the writer

- **diff-id:** `33a293edea` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `a77d4efa3a7ad019eafbc9a950b217c0d16f9fa1` · 2026-09-24 · fix(ingest): wait for the writer handshake before closing it · [diff](https://github.com/aryasaatvik/motel/commit/a77d4efa3a7ad019eafbc9a950b217c0d16f9fa1)
- **implements:** In `src/services/AsyncIngest.ts`, adds a `Latch` per spawned ingest worker that opens on the worker's first `message` (or `error`/`close`) and registers `Scope.addFinalizer(clientScope, handshake.await |> Effect.timeoutOption("5 seconds"))` after the RPC protocol's own finalizers so shutdown runs before them.
- **solves:** Effect's worker close message is only delivered after the platform handshake, so a shutdown during worker startup dropped it and the finalizer waited five seconds before killing the worker. Shutdown now waits for the handshake and closes the writer gracefully.
- **candidates:** `writer-handshake` `worker-shutdown` `graceful-stop`
- **labels:** `ingest/shutdown-race`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** low — a single `AsyncIngest.ts` edit, though that file already diverges upstream in the same function.

#### 47. Upgrade Effect rc.117 to stable 4.0.0

- **diff-id:** `3e0b1d790b` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `4df88a85a41ea3b4cdebeb93116c70babaf23307` · 2026-10-01 · chore(deps): upgrade to stable Effect v4 · [diff](https://github.com/aryasaatvik/motel/commit/4df88a85a41ea3b4cdebeb93116c70babaf23307)
  - `d8d927cc875200d3e3bfeb37bb07da251b7d02b2` · 2026-10-01 · chore(deps): upgrade to stable Effect v4 (#23) · [diff](https://github.com/aryasaatvik/motel/commit/d8d927cc875200d3e3bfeb37bb07da251b7d02b2)
- **implements:** Pins `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` to `4.0.0` in root, `web/package.json` and `bun.lock`, and mechanically rewrites 21 files to the un-prefixed module paths that stable v4 promotes: `effect/unstable/cli` -> `effect/cli` (`src/cli.ts`, `src/motel.ts`), `effect/unstable/httpapi` -> `effect/http-api` and `effect/unstable/http/*` -> `effect/http/*` (`src/httpApi.ts`, `src/localServer.ts`), `effect/unstable/ai` -> `effect/ai` (`src/mcp.ts`), `effect/unstable/rpc/*` -> `effect/rpc/*` (`src/services/{AsyncIngest,ingestRpc,telemetryWorker}.ts`), `effect/unstable/reactivity/*` -> `effect/reactivity/*` (`src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts`, three `web/src/pages/*.tsx`). Docs follow (`AGENTS.md`, `skills/motel-debug/references/effect.md`) and `.tegami/effect-v4-stable.md` is added.
- **solves:** Ends the `unstable/` import surface and the pinned-RC install story; stable v4 moves those modules to top-level paths, so the fork would not typecheck against the release otherwise.
- **candidates:** `effect-upgrade` `effect-module-paths` `stable-v4`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** high — 21 files of import rewrites across `src/` and `web/src/`; every upstream file that still imports `effect/unstable/*` collides.

#### 48. Release Motel 0.5.1 (stable Effect v4)

- **diff-id:** `a81a8ffe7c` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `80d7f90af4f767326f14313d400047c18b3c5780` · 2026-10-03 · chore(release): prepare Motel 0.5.1 (#24) · [diff](https://github.com/aryasaatvik/motel/commit/80d7f90af4f767326f14313d400047c18b3c5780)
- **implements:** Tegami version PR consuming `.tegami/effect-v4-stable.md` ("Use stable Effect v4") into `CHANGELOG.md`; bumps `0.5.0` -> `0.5.1`.
- **solves:** Publishes the stable-v4 migration as a patch so installs stop resolving an RC.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 49. Bound span search replacement and legacy mapping repair

- **diff-id:** `5a81d12b6f` · **area:** `search` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (3):**
  - `61f8bca79f9c02060d4c678ad58e279ea0c4ad5a` · 2026-10-21 · fix(telemetry): bound span search replacement by batch size · [diff](https://github.com/aryasaatvik/motel/commit/61f8bca79f9c02060d4c678ad58e279ea0c4ad5a)
  - `893a297f42072e43204e52cf6fca21ba24a42c3f` · 2026-10-21 · fix(retention): bound initial span mapping repair · [diff](https://github.com/aryasaatvik/motel/commit/893a297f42072e43204e52cf6fca21ba24a42c3f)
  - `876376b7539aec1cb154efa665d9e73acb119949` · 2026-10-22 · fix(telemetry): bound span search replacement by batch size (#25) · [diff](https://github.com/aryasaatvik/motel/commit/876376b7539aec1cb154efa665d9e73acb119949)
- **implements:** `src/services/retention.ts` gains `SPAN_SEARCH_MAPPING_READY_KEY` and a `spanMappingTarget` parser; `installRetentionSchema` seeds the marker as `complete` or `repairing:<last span_operation_fts rowid>`, and `repairSearchRows` scans only up to that fixed target row, advancing `repairing:<n>` and returning whether the span mapping is still pending. `TelemetryStore.ts` wraps operation-search replacement in a single `updateSpanOperationSearch` transaction chunked at 500, and when the marker is `complete` deletes FTS rows through `span_search_rows` (`deleteMappedSpanOperationSearch`) instead of scanning `span_operation_fts` by `(trace_id, span_id)`; the retention loop switches to the 100 ms cadence while `spanMappingPending`.
- **solves:** Replacing an operation name scanned retained FTS history, so ingest slowed as history grew, and a large backfill could roll back only part of a batch. Fixed-range, resumable repair plus rowid-mapped deletes keeps ingestion O(rows touched) and makes the FTS row and its mapping update atomic.
- **candidates:** `span-search-mapping` `fts-batching` `retention-repair` `search-index`
- **labels:** `store/search-index-repair`
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — extends `src/services/retention.ts` and the ingest/`updateSpanOperationSearchMany` path in `TelemetryStore.ts`; depends on change 2 landing first.

#### 50. Release Motel 0.5.2 (trace search ingest index)

- **diff-id:** `29aba5fba0` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `92db3f0a3a42aacd5bb0bd4344e527fb6eee3099` · 2026-10-22 · chore(release): prepare Motel 0.5.2 (#26) · [diff](https://github.com/aryasaatvik/motel/commit/92db3f0a3a42aacd5bb0bd4344e527fb6eee3099)
- **implements:** Tegami version PR consuming `.tegami/trace-search-ingestion.md` ("Keep trace ingestion fast as history grows": index-backed row mappings replace the span operation search entries, with a repair step for existing databases and atomic rollback on failed index updates) into `CHANGELOG.md`; bumps `0.5.1` -> `0.5.2`.
- **solves:** Publishes the ingestion-speed fix that previously degraded as retained history grew.
- **candidates:** `release-versioning` `trace-search-index` `ingest-throughput`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 51. Require Bun 1.4.4 for tooling and runtime

- **diff-id:** `fb12a9444d` · **area:** `platform` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ed96dbb645449ec4aa00d192687a9aed6b33ccfc` · 2026-10-22 · chore(tooling): require Bun 1.4.4 (#27) · [diff](https://github.com/aryasaatvik/motel/commit/ed96dbb645449ec4aa00d192687a9aed6b33ccfc)
- **implements:** Adds `"packageManager": "bun@1.4.4"` and raises `engines.bun` from `>=1.3.0` to `>=1.4.4` in `package.json`; switches both `/.github/workflows/ci.yml` and `publish.yml` from a hardcoded bun version to `bun-version-file: package.json`; updates the `README.md` install one-liner to `curl -fsSL https://bun.sh/install | bash -s "bun-v1.4.4"` and the requirement line to `>=1.4.4`; adds `.tegami/bun-1-4-4.md`.
- **solves:** CI, release and the documented install command could each run a different Bun, so a Bun 1.4.4-only behaviour could pass locally and fail in CI; the manifest now pins one version for all three.
- **candidates:** `bun-version-pin` `engines-field` `ci-toolchain`
- **labels:** `deps/toolchain-pin`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — `package.json` `engines`/`packageManager`, both workflows and `README.md` install docs; collides with any port that keeps `setup-bun: latest`.

#### 52. Document every motel environment variable and URL resolution

- **diff-id:** `e7e5b12433` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6d53c7d182106ef817de3edde2f1d190592b990b` · 2026-10-25 · docs: document motel environment variables (#29) · [diff](https://github.com/aryasaatvik/motel/commit/6d53c7d182106ef817de3edde2f1d190592b990b)
- **implements:** Rewrites the `AGENTS.md` "Env Vars" section and adds a "## Configuration" section plus a 22-row variable table to `README.md`. Documents the real precedence `MOTEL_OTEL_BASE_URL` -> `MOTEL_OTEL_QUERY_URL` -> `MOTEL_OTEL_COLLECTOR_URL` -> `http://127.0.0.1:27686`, the host/port defaulting rules in `src/config.ts` versus `src/daemon.ts`, blank/non-numeric/non-positive integer handling, `MOTEL_URL` for the MCP client, the query capacity/deadline caps, and that `MOTEL_OTEL_MAX_DB_SIZE_MB` is an active-data target computed as `(page_count - freelist_count) * page_size` rather than a file-size cap.
- **solves:** `MOTEL_OTEL_COLLECTOR_URL`, `MOTEL_URL`, `MOTEL_OTEL_QUERY_CAPACITY` and `MOTEL_OTEL_QUERY_DEADLINE_MS` were undocumented, and the old list implied `MOTEL_OTEL_HOST`/`PORT` were independent when they derive from the base URL.
- **candidates:** `env-vars-docs` `url-resolution` `readme` `agents-doc`
- **labels:** `docs`
- **port-risk:** low — `README.md` and `AGENTS.md` prose only (no code), but large enough that upstream doc edits collide.

#### 53. Release Motel 0.5.3 (Bun 1.4.4)

- **diff-id:** `301044472a` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `ace8d59c1acba577f6722b7b264d5e85ea133438` · 2026-10-27 · chore(release): prepare Motel 0.5.3 (#28) · [diff](https://github.com/aryasaatvik/motel/commit/ace8d59c1acba577f6722b7b264d5e85ea133438)
- **implements:** Tegami version PR consuming `.tegami/bun-1-4-4.md` ("Require Bun 1.4.4") into `CHANGELOG.md`; bumps `0.5.2` -> `0.5.3`.
- **solves:** Publishes the raised Bun floor as a patch so the package metadata stops advertising `>=1.3.0`.
- **candidates:** `release-versioning` `bun-version-pin`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 54. Release Motel 0.5.4 (LaunchAgent retention env)

- **diff-id:** `f2121f2de2` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `3b8ece5790f2942ff04617a0ac47fcf7d252f537` · 2026-10-30 · chore(release): prepare Motel 0.5.4 (#31) · [diff](https://github.com/aryasaatvik/motel/commit/3b8ece5790f2942ff04617a0ac47fcf7d252f537)
- **implements:** Tegami version PR consuming `.tegami/launchagent-retention-env.md` ("Keep retention settings in the LaunchAgent": `motel service install` writes retention values such as `MOTEL_OTEL_MAX_DB_SIZE_MB`/`MOTEL_OTEL_RETENTION_HOURS` into the plist, `service install --replace` preserves installed values, and `service status` reports mismatches) into `CHANGELOG.md`; bumps `0.5.3` -> `0.5.4`.
- **solves:** Publishes the fix for retention settings being silently dropped when the daemon runs under the LaunchAgent.
- **candidates:** `release-versioning` `launchagent` `retention-config`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 55. Carry retention settings into the LaunchAgent plist

- **diff-id:** `4b65b020f4` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `96590f0397800741e9428acc09011a934f85b717` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent · [diff](https://github.com/aryasaatvik/motel/commit/96590f0397800741e9428acc09011a934f85b717)
  - `ff807c9a8daf64462daa637fc6d5518a4c6f1578` · 2026-10-30 · fix(service): carry retention settings into the LaunchAgent (#30) · [diff](https://github.com/aryasaatvik/motel/commit/ff807c9a8daf64462daa637fc6d5518a4c6f1578)
- **implements:** `src/launchAgent.ts` adds `LAUNCH_AGENT_RETENTION_KEYS` (`MOTEL_OTEL_MAX_DB_SIZE_MB`, `MOTEL_OTEL_RETENTION_HOURS|INTERVAL_SECONDS|LOG_BATCH|ROW_BATCH|TRACE_BATCH`), `retentionEnvironment` (trimmed, only when set), `withInstalledRetention` (carry installed values the install environment omits), `requireValidRetention` (`/^[1-9]\d*$/`), and per-key `EnvironmentVariables.<name>` drift in `compareLaunchAgent` instead of one opaque `EnvironmentVariables` field. README documents `MOTEL_OTEL_MAX_DB_SIZE_MB=4096 motel service install --replace`; a test cross-checks the key list against every `process.env.MOTEL_OTEL_RETENTION_*`/`MAX_DB_SIZE_MB` read in `src/config.ts`.
- **solves:** `service install` rebuilt `EnvironmentVariables` from a fixed key set, so a reinstall or upgrade silently dropped hand-set retention knobs and the store reverted to defaults.
- **candidates:** `launchagent` `retention-config` `service-drift`
- **labels:** `service/launchagent`
- **port-risk:** medium — depends on `buildLaunchAgentSpec`/`compareLaunchAgent`/`install` in `src/launchAgent.ts` and on the exact `MOTEL_OTEL_RETENTION_*` names in `src/config.ts`.

#### 56. Release Motel 0.5.5 (oldest-first size eviction)

- **diff-id:** `56e013f5a5` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `017857e5924df762ea975e19fdb16ffef8cb4660` · 2026-10-31 · chore(release): prepare Motel 0.5.5 (#34) · [diff](https://github.com/aryasaatvik/motel/commit/017857e5924df762ea975e19fdb16ffef8cb4660)
- **implements:** Tegami version PR consuming `.tegami/size-eviction-oldest-first.md` ("Evict the oldest telemetry first when the database is over its size cap": age-ordered removal of traces and logs once `MOTEL_OTEL_MAX_DB_SIZE_MB` is exceeded) into `CHANGELOG.md`; bumps `0.5.4` -> `0.5.5`.
- **solves:** Publishes the fix where all logs became eligible at once under size pressure, so fresh logs vanished within milliseconds while older spans kept the database full.
- **candidates:** `release-versioning` `size-eviction` `retention`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 57. Queue the service-discovery speedup release note

- **diff-id:** `96422f9af1` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c289e5aa3cfe12354647c54150c6b70127ae3988` · 2026-10-31 · docs(release): note service discovery speedup · [diff](https://github.com/aryasaatvik/motel/commit/c289e5aa3cfe12354647c54150c6b70127ae3988)
- **implements:** Adds `.tegami/list-services-skip-scan.md` (`patch`) describing that service listing reads one index entry per service instead of every span and log in the lookback window, so `/api/services` and the TUI auto-refresh stay inside the query deadline; no code or version change.
- **solves:** The index-based service discovery change had no changelog entry, so the next version PR would have shipped it silently.
- **candidates:** `changelog-entry` `service-discovery` `query-bounding`
- **labels:** `docs`
- **port-risk:** low — one `.tegami/*.md` file.

#### 58. Release Motel 0.5.6 (index-backed service discovery)

- **diff-id:** `49510a2fc2` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9b2ec8192d7bd708d77ecf8d927c17d0a6d5c0e1` · 2026-10-31 · chore(release): prepare Motel 0.5.6 (#36) · [diff](https://github.com/aryasaatvik/motel/commit/9b2ec8192d7bd708d77ecf8d927c17d0a6d5c0e1)
- **implements:** Tegami version PR consuming `.tegami/list-services-skip-scan.md` ("Keep service discovery fast on large stores") into `CHANGELOG.md`; bumps `0.5.5` -> `0.5.6`.
- **solves:** Publishes the `/api/services` fix that previously exceeded the query deadline on multi-GB stores and starved queued searches.
- **candidates:** `release-versioning` `service-discovery`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 59. Release Motel 0.5.7 (bounded facets, warm query process)

- **diff-id:** `e3fc06b6c0` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `5a47ba40c29199d29fafd17de33b91543a397f8d` · 2026-10-31 · chore(release): prepare Motel 0.5.7 (#39) · [diff](https://github.com/aryasaatvik/motel/commit/5a47ba40c29199d29fafd17de33b91543a397f8d)
- **implements:** Tegami version PR folding two entries (`.tegami/bounded-facets.md`, `.tegami/query-warm-on-abort.md`) into `CHANGELOG.md`: the log service facet counts through an index and the attribute-key picker ranks keys over the newest 500 traces, and a client disconnect/timeout no longer kills the readonly query process (only a query overrunning `MOTEL_OTEL_QUERY_DEADLINE_MS` restarts it). Bumps `0.5.6` -> `0.5.7`.
- **solves:** Publishes the two latency fixes that took 5s and 10-43s queries down to tens of milliseconds and removed the cold-restart cascade behind short-timeout clients.
- **candidates:** `release-versioning` `bounded-facets` `query-worker-lifecycle`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 60. Release Motel 0.5.8 (AI span index)

- **diff-id:** `a0c4a9384f` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `0070d5575183cb3062703c7cd036cf0ccd9752e1` · 2026-10-31 · chore(release): prepare Motel 0.5.8 (#41) · [diff](https://github.com/aryasaatvik/motel/commit/0070d5575183cb3062703c7cd036cf0ccd9752e1)
- **implements:** Tegami version PR consuming `.tegami/ai-calls-index.md` ("Index AI spans for AI-call queries": `/api/ai/calls` and stats seek a partial index over `ai.*` spans instead of scanning every span in the lookback window, built once on first start under the write lock) into `CHANGELOG.md`; bumps `0.5.7` -> `0.5.8`.
- **solves:** Publishes the fix for `/api/ai/calls` taking ~6s on a 4GB store with no AI traffic and blocking searches queued behind it.
- **candidates:** `release-versioning` `ai-calls-index` `query-bounding`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 61. Evict the oldest telemetry first under size pressure

- **diff-id:** `c7580e6ed8` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (3):**
  - `8406402b5321293d3fef3319342cd2afa824edc1` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure · [diff](https://github.com/aryasaatvik/motel/commit/8406402b5321293d3fef3319342cd2afa824edc1)
  - `3a9da822223fcc5cb2ec1ca89ef14b7b11ed305b` · 2026-10-31 · test(retention): pin age order across interleaved partial size passes · [diff](https://github.com/aryasaatvik/motel/commit/3a9da822223fcc5cb2ec1ca89ef14b7b11ed305b)
  - `624c3139bd9cbfd9c209c54eafe07776e500102a` · 2026-10-31 · fix(retention): evict the oldest telemetry first under size pressure (#32) · [diff](https://github.com/aryasaatvik/motel/commit/624c3139bd9cbfd9c209c54eafe07776e500102a)
- **implements:** In `retainBatch` (`src/services/retention.ts`), size-only trace selection is gated by the timestamp of the oldest unmarked log, and a new `sizeCutoff()` returns one millisecond past the newest marked trace or the oldest eligible trace so log marking under `oversized` uses `Math.max(cutoff, sizeCutoff())` instead of `Number.MAX_SAFE_INTEGER`. The added test interleaves 20 traces of 8 spans with 20 logs, runs partial size passes, and asserts no unseen older telemetry of either kind is hidden while newer telemetry stays visible.
- **solves:** When the DB exceeded `MOTEL_OTEL_MAX_DB_SIZE_MB`, every log became eligible at once, so fresh logs were deleted within milliseconds while older spans kept the file full. Eviction now advances a shared age frontier across traces and logs.
- **candidates:** `size-eviction` `oldest-first-eviction` `retention-ordering`
- **labels:** `store/eviction-order`
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski)
- **port-risk:** low — a self-contained patch to `retainBatch` in `src/services/retention.ts`; requires change 2.

#### 62. List services with an index skip-scan

- **diff-id:** `2a7bd000b1` · **area:** `query` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (2):**
  - `f756be90a0c0576649c5fafa4b865d2e5a25adf0` · 2026-10-31 · fix(query): list services with an index skip-scan · [diff](https://github.com/aryasaatvik/motel/commit/f756be90a0c0576649c5fafa4b865d2e5a25adf0)
  - `9dc681312016b4544ee87675bf4471769ed0a4fc` · 2026-10-31 · fix(query): list services with an index skip-scan (#35) · [diff](https://github.com/aryasaatvik/motel/commit/9dc681312016b4544ee87675bf4471769ed0a4fc)
- **implements:** Adds `listServicesSql(hasRetention)` in `src/services/TelemetryStore.ts`: two `WITH RECURSIVE` CTEs (`span_services`, `log_services`) walk distinct `service_name` values upward with `MIN(service_name)`, and each candidate is kept only if an `EXISTS` probe hits `spans INDEXED BY idx_spans_service_time` / `logs INDEXED BY idx_logs_service_time` with `start_time_ms`/`timestamp_ms >= ?`. Because `INDEXED BY` cannot name a view, the probes re-apply the `retention_traces` / `retention_logs` `NOT EXISTS` filters inline, replacing the old `SELECT service_name FROM retained_spans … UNION … retained_logs` scan in `listServices`. Tests assert log-only activity is listed, stale-only is not, and an `EXPLAIN QUERY PLAN` shows the two index seeks and no `SCAN spans|logs`.
- **solves:** `listServices` read every span and log row in the lookback window through the retention views — 5 s+ on a 4.3 GB store — so `/api/services` and the TUI 5 s auto-refresh blew `QUERY_DEADLINE` through Motel's single serial query lane, delaying every queued search.
- **candidates:** `service-list-skip-scan` `query-bounding` `serial-query-lane` `sqlite-query-plan` `retention-views`
- **labels:** `query/service-list-scan`
- **port-risk:** medium — rewrites `listServices` in `src/services/TelemetryStore.ts` and hard-codes the existing `idx_spans_service_time` / `idx_logs_service_time` index names and retention table names, so it collides with any other TelemetryStore service-discovery or schema change.

#### 63. Keep the query process warm on caller aborts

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

#### 64. Bound log-service and attribute-key facet cost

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

#### 65. Add a partial index for AI-call span queries

- **diff-id:** `920ab26cb3` · **area:** `store` · **upstream check:** gap (12% of added lines already in upstream tree)
- **commits (3):**
  - `237ec7722c1f600da78ac26f6b966771f6b0c36d` · 2026-10-31 · fix(query): index AI spans for AI-call queries · [diff](https://github.com/aryasaatvik/motel/commit/237ec7722c1f600da78ac26f6b966771f6b0c36d)
  - `21f7996cd9ab937e5bb3de61e1239a12e5462edb` · 2026-10-31 · fix(query): let trace-scoped AI queries use the trace index (greptile) · [diff](https://github.com/aryasaatvik/motel/commit/21f7996cd9ab937e5bb3de61e1239a12e5462edb)
  - `0afcd97e2e5ce127a9df7175ca22959595a0c491` · 2026-10-31 · fix(query): index AI spans for AI-call queries (#40) · [diff](https://github.com/aryasaatvik/motel/commit/0afcd97e2e5ce127a9df7175ca22959595a0c491)
- **implements:** Writer startup in `makeTelemetryStoreEffect` creates `idx_spans_ai_time ON spans(start_time_ms DESC) WHERE operation_name LIKE 'ai.%'`; a reader that opens a store whose writer predates it detects the index in `sqlite_master` (`hasAiIndex`) and keeps the unindexed `retained_spans` source. `buildAiWhereClauses` now returns `{source, clauses, params}` and selects `spans AS s INDEXED BY idx_spans_ai_time` plus an inline `retention_traces` `NOT EXISTS` only when the index exists and the query is not trace-scoped (the `(greptile)` commit added that `!input.traceId` routing so trace lookups keep `idx_spans_trace_time`); `searchAiCalls` and both `aiCallStats` shapes consume the returned source. Tests check the index DDL, run a readonly reader on a `VACUUM INTO` copy with the index dropped to prove the fallback path, and assert trace-scoped results match the full search.
- **solves:** AI-call search and stats filtered on `operation_name LIKE 'ai.%'`, which no index covered, so each call read every span in the lookback window — 6 s returning nothing on a 4.3 GB store — holding the serial query lane long enough to delay or time out queued searches.
- **candidates:** `ai-call-index` `partial-index` `schema-migration` `ai-call-search` `sqlite-index` `query-plan`
- **labels:** `query/ai-index`
- **Overlap:** [`ai-call-index`](#ai-call-index) — also implemented in [notkadez](#fork-notkadez)
- **port-risk:** high — a schema migration at writer startup in `src/services/TelemetryStore.ts` plus a rewrite of `buildAiWhereClauses` consumed by `searchAiCalls` and both `aiCallStats` branches; first start on a large store holds the write lock while building the index and ingest waits on its 15 s busy timeout.

#### 66. Upgrade Effect family 4.0.0 to 4.1.2

- **diff-id:** `2a830bdefa` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `1322d0e948274bc65b3c59434738bf45bcd79f86` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2 · [diff](https://github.com/aryasaatvik/motel/commit/1322d0e948274bc65b3c59434738bf45bcd79f86)
  - `09d705328f788d50d3918e182685cc918202d62d` · 2026-11-03 · chore(deps): upgrade Effect family to 4.1.2 (#42) · [diff](https://github.com/aryasaatvik/motel/commit/09d705328f788d50d3918e182685cc918202d62d)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun`, `@effect/platform-node-shared` from `4.0.0` to `4.1.2` in root, `web/package.json` and `bun.lock`, with the `.tegami/effect-4-1-2.md` changelog entry. No source changes — the 4.0 -> 4.1 patch line needed none.
- **solves:** Picks up the 4.1 fix line for the runtime, OTEL integration and web client after the 4.0.0 stable pin.
- **candidates:** `effect-upgrade` `effect-4-1`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** low — three manifests and the lockfile.

#### 67. Release Motel 0.5.9 (Effect 4.1.2)

- **diff-id:** `39b5be60c1` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9973cf81a77cf4832edad15ba6ddccd0c045169f` · 2026-11-03 · chore(release): prepare Motel 0.5.9 (#44) · [diff](https://github.com/aryasaatvik/motel/commit/9973cf81a77cf4832edad15ba6ddccd0c045169f)
- **implements:** Tegami version PR consuming `.tegami/effect-4-1-2.md` ("Update to Effect 4.1.2") into `CHANGELOG.md`; bumps `0.5.8` -> `0.5.9`.
- **solves:** Publishes the 4.1.2 dependency move as a patch.
- **candidates:** `release-versioning` `effect-upgrade`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 68. Give the Effect upgrade note a changelog heading

- **diff-id:** `51e0caf3e5` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `da77cb3e3f3bfdd967b1edd3ad326d58422aec82` · 2026-11-03 · fix(release): make Effect upgrade note discoverable (#43) · [diff](https://github.com/aryasaatvik/motel/commit/da77cb3e3f3bfdd967b1edd3ad326d58422aec82)
- **implements:** Adds the missing `### Update to Effect 4.1.2` heading to `.tegami/effect-4-1-2.md`; the frontmatter `packages: { "@aryasaatvik/motel": patch }` mapping is unchanged.
- **solves:** Tegami 1.4.0 ignores changelog bodies without a Markdown heading, so the Effect 4.1.2 note produced no version bump; the release preview now predicts 0.5.8 → 0.5.9.
- **candidates:** `release-changelog` `tegami` `effect-upgrade`
- **labels:** `docs` `release/pipeline`
- **port-risk:** low — a two-line docs change scoped to the fork's `.tegami` release tooling.

#### 69. Accept compatible Effect 4.x releases with ^4.1.2

- **diff-id:** `ac504de2eb` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `fce2bd16a98f07f3c0f4699cecd0b1f2e1c11182` · 2026-11-04 · chore(deps): accept compatible Effect releases (#45) · [diff](https://github.com/aryasaatvik/motel/commit/fce2bd16a98f07f3c0f4699cecd0b1f2e1c11182)
- **implements:** Changes the `effect` and four `@effect/*` runtime specifiers from exact `4.1.2` to `^4.1.2` in root and `web/package.json` (lockfile still resolves 4.1.2); `@effect/language-service` stays pinned because it is tooling with an independent version line. Adds `.tegami/effect-caret-ranges.md`.
- **solves:** A consumer that installed Motel and moved to a later Effect patch got a second nested `effect` copy (or had to add `overrides`) because the exact pin could not satisfy both; caret ranges let Bun/hoisting share the consumer's copy.
- **candidates:** `effect-upgrade` `dependency-ranges` `dedupe`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** low — dependency specifiers only; note that widening to `^` means an upstream type break in a later 4.x reaches consumers without a Motel release.

#### 70. Release Motel 0.5.10 (Effect caret ranges)

- **diff-id:** `bf0985d883` · **area:** `release` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `baa8d2ba77dfd587d9ad3b4683fbbdaaa1f82a7b` · 2026-11-04 · Version Packages · [diff](https://github.com/aryasaatvik/motel/commit/baa8d2ba77dfd587d9ad3b4683fbbdaaa1f82a7b)
  - `2d69949daccab89190f85f81119921f73a7b109f` · 2026-11-04 · chore(release): prepare Motel 0.5.10 (#46) · [diff](https://github.com/aryasaatvik/motel/commit/2d69949daccab89190f85f81119921f73a7b109f)
- **implements:** The same Tegami version-PR diff under both its bot subject ("Version Packages") and the merged PR subject: consumes `.tegami/effect-caret-ranges.md` ("Accept compatible Effect releases") into `CHANGELOG.md`, rewrites `.tegami/publish-lock.yaml`, and bumps `0.5.9` -> `0.5.10`.
- **solves:** Publishes the caret-range change so consumers stop pulling a duplicate `effect`.
- **candidates:** `release-versioning` `dependency-ranges`
- **labels:** `release/version-bump`
- **port-risk:** low — version, changelog and `.tegami/*`.

#### 71. Reconcile API, service and verification docs

- **diff-id:** `f2eade0dc2` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `1b44dff96832705df9fe1f97aed4004334e4ca22` · 2026-11-16 · docs: reconcile API, service, and verification guidance · [diff](https://github.com/aryasaatvik/motel/commit/1b44dff96832705df9fe1f97aed4004334e4ca22)
- **implements:** Corrects three doc surfaces against the code. `AGENTS.md`: `bun run typecheck` covers `src/` only and `web/` needs `bun run web:typecheck`, adds `bun run release:check` as the full gate, and replaces the three-test inventory with the real boundaries (store/protocol, pure logic, runtime-lifecycle contracts) plus a warning that `src/ui/*.repro.test.ts` are no-op passes without `tuistory`. `README.md`: states the installed macOS LaunchAgent pins `MOTEL_RUNTIME_DIR` to `~/.local/state/motel` so `XDG_STATE_HOME` does not move an installed service's data, and splits `GET /api/spans/<span-id>` from the new `/logs` route. `docs/release.md`: records that `publish.yml` triggers on every push to `dev`, not only a version change, so a non-version run still executes `tegami ci`.
- **solves:** The docs claimed typecheck covered the web UI, listed `tuistory` tests as real coverage, and implied the publish workflow only ran for version PRs — all of which mislead a maintainer verifying or releasing.
- **candidates:** `docs-verification` `api-docs` `launchagent-runtime-dir` `release-docs`
- **labels:** `docs`
- **port-risk:** low — `AGENTS.md`, `README.md`, `docs/release.md` prose only; no code.

<a id="fork-chiefnoah"></a>

### chiefnoah

- fork: https://github.com/chiefnoah/motel
- created 2026-04-19 · last push 2026-04-19
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `ingest`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Keep the ingest worker pool alive for the whole service lifetime

- **diff-id:** `3a61e9774e` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `b5c0029be0b2aaee823ef8cba8b6f5bbf00bafe3` · 2026-04-19 · Fix AsyncIngest worker scope closing prematurely · [diff](https://github.com/chiefnoah/motel/commit/b5c0029be0b2aaee823ef8cba8b6f5bbf00bafe3)
- **implements:** Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts`: allocates its own `Scope.make()`, ties that scope to the layer scope with `Scope.addFinalizer(outerScope, Scope.close(workerScope, ...))`, builds the `WorkerProtocol` layer through `Layer.buildWithScope(WorkerProtocol, workerScope)`, and hands the resulting context to `RpcClient.make(IngestRpcs)` in place of `Effect.provide(WorkerProtocol)`. The `Effect.cached` lazy-client and `withScope` helper are kept, with `withScope` now injecting the outer scope.
- **solves:** `POST /v1/traces` and `POST /v1/logs` returned 503 with `InterruptError: All fibers interrupted` because `Effect.provide(WorkerProtocol)` built the worker pool in a temporary scope that closed as soon as the client was constructed, finalizing the pool before any RPC could run (fork issue #5).
- **candidates:** `async-ingest-scope` `worker-pool-lifetime` `otlp-ingest-503` `lazy-rpc-client`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** high — collides with `src/services/AsyncIngest.ts`; upstream v0.2.8 already rewrote `AsyncIngestLive` to build `WorkerProtocol` in a `Scope.fork(scope, "sequential")` child scope with `Effect.cachedInvalidateWithTTL` and an eager warm-up, so the defect this commit fixes is already absent upstream and the patch will not apply.

#### 2. Persist an empty OTLP parent span id as NULL

- **diff-id:** `54ef730991` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `57244c97176953362287924bdb747e3b714c497a` · 2026-04-19 · Fix missing parent span errors · [diff](https://github.com/chiefnoah/motel/commit/57244c97176953362287924bdb747e3b714c497a)
- **implements:** One-line change in the `ingestTraces` transaction inside `makeTelemetryStoreLayer` in `src/services/TelemetryStore.ts`: the `insertSpan.run(...)` argument `span.parentSpanId ?? null` becomes `span.parentSpanId || null`, so a falsy (empty-string) `parentSpanId` is written to `spans.parent_span_id` as SQL `NULL` instead of `''`.
- **solves:** `buildTrace` in the same file treats every non-null `parentSpanId` missing from the trace's `spanIds` set as a dangling reference and synthesises an error-status `[missing parent …]` span plus a `missing span  (1 child)` trace warning, inflating `errorCount` and `spanCount`; exporters that emit root spans with `parentSpanId: ""` rather than omitting it hit that path on every root span. Writing NULL restores the correct root detection (`rootSpan` lookup and `orderTraceSpans`). Note the fix only covers falsy ids, not all-zero hex ids.
- **candidates:** `missing-parent-span` `synthetic-parent-span` `otlp-id-normalization` `trace-tree-build`
- **labels:** `query/missing-parent`
- **port-risk:** low — one line in `src/services/TelemetryStore.ts`, but upstream v0.2.8 routes ids through `normalizeOtlpBinaryId` (which returns `null` for falsy values) before the insert, so the line no longer matches verbatim and the behaviour is largely already present upstream.

<a id="fork-davemooreuws"></a>

### davemooreuws

- fork: https://github.com/davemooreuws/motel
- created 2026-09-23 · last push 2026-09-23
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `daemon`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Give processIdentity a real Windows implementation via kernel32 FFI

- **diff-id:** `05b97cc6be` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `f404acd0bced036ccbe8c4ba70bf6e9b89b2ce6d` · 2026-09-23 · fix(daemon): verify process identity on Windows · [diff](https://github.com/davemooreuws/motel/commit/f404acd0bced036ccbe8c4ba70bf6e9b89b2ce6d)
- **implements:** Adds `windowsProcessStartTime(pid)` to `src/registry.ts`, which `dlopen`s `kernel32.dll` through `bun:ffi` and calls `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, …)` + `GetProcessTimes` to read the process creation FILETIME (returned as a decimal string), closing the handle in a `finally`. `processIdentity` now branches on `process.platform === "win32"` to use it instead of `Bun.spawnSync(["ps","-p",…,"-o","lstart="])`, which does not exist on Windows and previously caused the function to return `null` there. The symbols table is cached in a module-level `kernel32` lazy, and `src/daemon.test.ts` wraps the SIGSTOP-based force-kill test in `test.skipIf(process.platform === "win32")`.
- **solves:** On Windows `isManagedDaemonProcess` could never match, so every registry entry written by a live daemon looked unverified and was deleted by `listAliveEntries`; the daemon also could not safely identify or force-kill its own stale instances. Using FFI rather than spawning PowerShell keeps the identity check cheap enough for the daemon polling loops.
- **candidates:** `process-identity` `windows-support` `daemon-registry` `bun-ffi` `stale-daemon-cleanup`
- **labels:** `platform/windows`
- **port-risk:** low — self-contained addition to `src/registry.ts` next to the existing `processIdentity` (present at upstream `3118621`) plus a one-line test annotation in `src/daemon.test.ts`.

<a id="fork-domir"></a>

### domir

- fork: https://github.com/DomiR/motel
- created 2026-05-01 · last push 2026-06-19
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `ingest`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Accept OTLP/HTTP protobuf ingest and normalize base64 IDs

- **diff-id:** `3fb7e22a2d` · **area:** `ingest` · **upstream check:** likely-present (55% of added lines already in upstream tree)
- **commits (1):**
  - `0df85ff68ce56b51b5145b6ea410629a9c1490c2` · 2026-06-20 · feat(ingest): accept OTLP/HTTP protobuf and tolerate base64 binary IDs · [diff](https://github.com/DomiR/motel/commit/0df85ff68ce56b51b5145b6ea410629a9c1490c2)
- **implements:** Adds `src/otlpProtobuf.ts`, which imports the protobufjs root from `@opentelemetry/otlp-transformer/build/esm/generated/root.js`, grabs `opentelemetry.proto.collector.trace.v1.ExportTraceServiceRequest` and `…logs.v1.ExportLogsServiceRequest`, and returns `Type.toObject(Type.decode(bytes), { bytes: String, longs: String, defaults: false, enums: Number, arrays: true, objects: true })` — i.e. `bytes` IDs as base64 strings and `uint64` times as strings, the same plain shape JSON ingest already produces. `src/localServer.ts` gains `readOtlpBody(request, decodeProtobuf)`, which lowercases `content-type` and routes to `request.arrayBuffer` + the protobuf decoder when it contains `application/x-protobuf` or `application/protobuf`, otherwise falls back to `request.json`, and both `handleRaw("ingestTraces")` / `handleRaw("ingestLogs")` now go through it (the `payload: Schema.Unknown` endpoint definitions in `src/httpApi.ts` are untouched). `src/otlp.ts` adds `normalizeOtlpBinaryId(value, 8 | 16)`: null/empty → `null`, exact-length lowercase hex passes through, exact-length mixed-case hex is lowercased, otherwise it tries `Buffer.from(value, "base64")` and accepts the result only if `bytes.length === expectedBytes` AND `bytes.toString("base64") === value` (canonical round-trip), anything else is stored verbatim. `src/services/TelemetryStore.ts` calls it for `span.traceId`/`span.spanId`/`span.parentSpanId` before `insertSpan`/`deleteSpanAttributes`/`insertSpanAttributesMany`, `continue`s on a span with no usable trace or span ID, and uses it on log trace/span IDs sourced from `attributes.traceId | trace_id | record.traceId`. `src/otlp.test.ts` (new, 87 lines) covers null/empty, hex passthrough, mixed-case lowercasing, base64→hex, the `ai-stream-1` / `ai-stream-2` / `trace-ai` collision case, unknown-shape passthrough, and encode→decode round-trips for traces and logs. `@opentelemetry/otlp-transformer` `^0.214.0` is promoted from transitive to a direct dependency in `package.json`/`bun.lock` so the deep `build/esm/generated/root.js` import is declared rather than relying on hoisting.
- **solves:** Motel's `POST /v1/traces` and `/v1/logs` only spoke OTLP/JSON, so SDKs whose default transport is OTLP/HTTP+protobuf had their bodies fed to `request.json` and failed; and JSON exporters built on `google.protobuf.json_format` emit base64 `bytes` (proto3 JSON default) where the OTLP/JSON spec mandates hex, producing ID-shaped garbage in the store. This accepts both wire formats without changing the downstream pipeline, and converts base64 IDs to hex at insert time so trace/span correlation keeps working across mixed exporter fleets.
- **candidates:** `otlp-protobuf` `otlp-content-negotiation` `base64-binary-ids` `otlp-ingest` `binary-id-normalization`
- **labels:** `ingest/protobuf` `ingest/base64-ids`
- **Overlap:** [`otlp-protobuf`](#otlp-protobuf) — also implemented in [Actabl](#fork-actabl), [phall1](#fork-phall1), [sms-swe](#fork-sms-swe)
- **port-risk:** low — self-contained to `src/otlpProtobuf.ts` + `src/otlp.ts` (+ `src/otlp.test.ts`), with small call-site edits in `src/localServer.ts` (`readOtlpBody` around `handleRaw`) and `src/services/TelemetryStore.ts` (span/log ID resolution in `ingestTraces`/`ingestLogs`); the `bun.lock` hunk means deps must be re-resolved. Note: this exact code already exists in the local `yriveiro/motel` checkout (`src/otlpProtobuf.ts`, `src/otlp.ts` `normalizeOtlpBinaryId`, `src/localServer.ts` content-type branch, and a `daemon.test.ts` x-protobuf case the fork commit does not have), so porting is a verify-and-reconcile rather than a re-apply.

<a id="fork-endalk200"></a>

### endalk200

- fork: https://github.com/endalk200/motel
- created 2026-06-03 · last push 2026-06-03
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `store`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Normalize log severity casing across store queries and web badges

- **diff-id:** `f2a948f418` · **area:** `store` · **upstream check:** likely-present (50% of added lines already in upstream tree)
- **commits (1):**
  - `170809b32592d317e15e5e947606b8acada91cb3` · 2026-06-03 · fix: normalize log severity casing · [diff](https://github.com/endalk200/motel/commit/170809b32592d317e15e5e947606b8acada91cb3)
- **implements:** In `src/services/TelemetryStore.ts` the log search severity clause becomes `severity_text = ? COLLATE NOCASE` (param still uppercased via `input.severity.toUpperCase()`), the in-memory `logStats` severity grouping maps `log.severityText.toUpperCase()`, the SQL `logStats` group expression becomes `UPPER(severity_text)`, and the log facets severity branch selects `UPPER(severity_text) AS value` grouped by that alias. In `web/src/components/shared.tsx` `SeverityBadge` uppercases the incoming value once into `normalizedSeverity` and uses it for both the `SEVERITY_STYLES` lookup and the rendered label. `src/telemetry.test.ts` changes the seeded log record to `severityText: "Info"` and adds the test "filters logs by stored severity casing case-insensitively" asserting the returned `severityText` stays `"Info"`.
- **solves:** OTLP severity text arrives with provider-specific casing (`Info`) while the API filter, stats grouping, facet list, and web filter pills all use uppercase (`INFO`), so severity filters dropped visible rows, stats/facets split the same level into multiple buckets, and badges fell through to the unknown gray style even for known levels.
- **candidates:** `log-severity-casing` `severity-filter-nocase` `log-facets-uppercase` `severity-badge-normalization`
- **labels:** `ui/severity-casing`
- **Overlap:** [`log-severity`](#log-severity) — also implemented in [phall1](#fork-phall1)
- **port-risk:** low — self-contained edits in `src/services/TelemetryStore.ts` (`searchLogs` params, both `logStats` group paths, the log facets query) plus `web/src/components/shared.tsx` and one test case; only collides if `logStats` or the facet SQL has been restructured.

#### 2. Rework web trace/log detail views into an expandable log table and bottom span inspector

- **diff-id:** `daee0077f8` · **area:** `web` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (1):**
  - `bf426b54a019cf203eca04f46fb871a369c70fcd` · 2026-06-03 · feat(web): overhaul trace and log detail views · [diff](https://github.com/endalk200/motel/commit/bf426b54a019cf203eca04f46fb871a369c70fcd)
- **implements:** Adds `web/src/components/LogTable.tsx` — a shared table with a `LogRecord` interface (id, timestamp, serviceName, severityText, body, traceId, spanId, scopeName, attributes), a `traceScoped` flag that hides the Service column, controlled/uncontrolled expansion via `expandedId`/`initialExpandedId`/`onExpandedIdChange`, and a `LogDetail` sub-row (Context dl with Log ID/Scope/Trace/Span plus an "Open in trace" `Link` to `/trace/<id>?span=<spanId>`, and an attributes dl). `LogsPage.tsx` drops its inline table and renders `<LogTable logs={logs} className="h-full" />` via a renamed `LogsResult` component. `TraceDetailPage.tsx` adds `useSearchParams()`-backed state for `span`, `tab`, and `log` query params (`selectSpan`, `selectTab`, `openLogDetail`, `closeLogDetail`, all `setSearchParams(..., { replace: true })`) wired through effects, and routes the trace logs tab through `LogTable` with `traceScoped`. `SpanDetail.tsx` changes `SpanDetailPanel` from a fixed 440px right rail (`w-[440px] min-w-80 border-l`) to a bottom inspector (`max-h-[46vh] min-h-64 border-t ... shadow-[0_-24px_80px_...]`) laid out as a responsive 3-column grid (Overview / Attributes / Events+Logs), moves service/status/duration/kind/log-count/event-count into header badges, and takes a new `onOpenLog` callback so each span log renders as a clickable button. `Waterfall.tsx` replaces the fixed `LABEL_WIDTH = 440` with `MIN_LABEL_WIDTH = 260` / `MAX_LABEL_WIDTH = 440` and a `labelWidth` derived from a `ResizeObserver`-tracked container width (`Math.max(MIN, Math.min(MAX, containerWidth * 0.46))`), used by the wheel handler, drag-pan, gridlines, and row label columns.
- **solves:** In the old web UI the log body itself was the trace link, so inspecting a log and jumping to its trace could not be told apart, trace detail competed with a narrow fixed side rail for horizontal waterfall space, and selected span/tab/log state was lost on reload or deep link. This makes log inspection expandable in place with an explicit "Open in trace" action, makes span/tab/log selection URL-backed and reloadable, and gives the waterfall a responsive label column with span detail in a bottom inspector that keeps overview, attributes, events, and correlated logs visible.
- **candidates:** `expandable-log-table` `trace-detail-url-state` `span-bottom-inspector` `responsive-waterfall-label` `log-deep-link`
- **labels:** `ui/detail-layout`
- **port-risk:** medium — rewrites `web/src/components/SpanDetail.tsx` and the body layout of `web/src/pages/TraceDetailPage.tsx`, edits `web/src/components/Waterfall.tsx` layout constants and `web/src/pages/LogsPage.tsx`, and adds `web/src/components/LogTable.tsx`; any other change to those four files (e.g. the fork's preceding Waterfall/react-hooks edits) conflicts textually. It depends on the pre-existing `@motel/domain` `TraceSpanItem` type, which upstream already has.

<a id="fork-fbehrens"></a>

### fbehrens

- fork: https://github.com/fbehrens/motel
- created 2026-10-05 · last push 2026-11-21
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths

- **diff-id:** `13cfe52a6a` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `d506917d2c6dcced6645dcb04cd28d867ed0d3f0` · 2026-10-05 · chore(deps): update effect to 4.0.1 · [diff](https://github.com/fbehrens/motel/commit/d506917d2c6dcced6645dcb04cd28d867ed0d3f0)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.1` in `package.json`, `web/package.json` and `bun.lock`, then rewrites the import surface: `effect/unstable/httpapi` → `effect/http-api` and `effect/unstable/http/*` → `effect/http/*` (`src/httpApi.ts`, `src/localServer.ts`), `effect/unstable/ai` → `effect/ai` (`src/mcp.ts`), `effect/unstable/rpc/*` → `effect/rpc/*` (`src/services/ingestRpc.ts`, `queryRpc.ts`, `AsyncIngest.ts`, `TelemetryQuery.ts`, both workers), `effect/unstable/workers/*` → `effect/workers/*`, `effect/unstable/reactivity*` → `effect/reactivity*` (`src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts`, the three web pages); renames `Schema.TaggedErrorClass` → `Schema.TaggedError` in `ingestRpc.ts`/`queryRpc.ts`; drops the removed `RpcSerialization.layerMsgPack` from all four worker layers now that `layerProtocolWorker`/`layerProtocolWorkerRunner` default to the JSON codec; adds `src/services/rpcSchema.ts` exporting a pass-through `StructuredClone` schema (`Schema.declare` with `toCodecJson: () => undefined`) used for the `ingestTraces`/`ingestLogs`/`query` payloads and the `query` success type so `Date`s and other non-JSON values survive unchanged over structured clone; changes `Scope.Scope` to `Scope.Closeable` in the `QueryClientEntry` type; gives `McpServer.layerStdio` the explicit `protocols` list (`McpProtocol.v2025_11_25`, `v2025_06_18`, `v2025_03_26`, `v2024_11_05`) and swaps `Logger.consolePretty({ stderr: true })` for `consolePretty()` plus `Layer.succeed(Logger.LogToStderr, true)`; and updates the `effect/unstable/observability` → `effect/observability` wording in `AGENTS.md` and `skills/motel-debug/references/effect.md`.
- **solves:** Upstream HEAD (`3118621`, v0.2.8) is pinned to the `4.0.0-beta.90` prerelease line; this is the migration off the beta onto stable Effect 4.0, which is the precondition for every later `@effect/*` bump and for the JSON-codec worker RPC that stable 4.0 ships.
- **candidates:** `effect-upgrade` `effect-stable-module-paths` `worker-rpc-json-codec` `mcp-stdio-protocols` `structured-clone-rpc-payload`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — collides with any local work in `src/services/AsyncIngest.ts`, `TelemetryQuery.ts`, `ingestRpc.ts`, `queryRpc.ts`, both worker files, `src/mcp.ts`, `src/httpApi.ts`, `src/localServer.ts` and every `effect/unstable` import in `web/`; the changes are mechanical renames plus one behaviour-bearing piece (`rpcSchema.ts` and the msgpack removal), so a port must be replayed file by file rather than cherry-picked.

#### 2. Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5

- **diff-id:** `3c656f5356` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `6ff6de6433ee83352c592e99fb7e65fa17d21c2a` · 2026-11-21 · chore(deps): update effect to 4.1.5 · [diff](https://github.com/fbehrens/motel/commit/6ff6de6433ee83352c592e99fb7e65fa17d21c2a)
- **implements:** Raises `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.1` to `4.1.5` in `package.json` and `web/package.json`, and `@effect/language-service` from `^0.86.2` to `^0.87.5`; refreshes `bun.lock` accordingly, pulling `@effect/platform-node-shared@4.1.5` (same version as the platform bump) and resolving `@types/ws@8.18.2`, while `ws` stays pinned at `8.21.0` by the lockfile catalog. Only the three manifest/lock files change — no source edits, because the `effect/unstable` → stable path migration already happened in the 4.0.1 commit.
- **solves:** Carries the fork onto the current 4.1.5 line so it stays compatible with `@effect/atom-react`/`@effect/opentelemetry` peer ranges and gains the 0.87 language-service diagnostics; this is a straight baseline move, not a fix, and it presupposes entry 1 has landed.
- **candidates:** `effect-upgrade` `effect-language-service` `dependency-lockfile-refresh`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** low — self-contained to `package.json`, `web/package.json` and `bun.lock`; must be applied after entry 1 and re-locked, since upstream at `3118621` is still on `4.0.0-beta.90`.

<a id="fork-femitubosun"></a>

### femitubosun

- fork: https://github.com/femitubosun/motel
- created 2026-04-18 · last push 2026-04-18
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `daemon`, `ingest`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Fix daemon spawn to resolve server entry from repo root

- **diff-id:** `a8b37e8448` · **area:** `daemon` · **upstream check:** likely-present (50% of added lines already in upstream tree)
- **commits (1):**
  - `01eb5299f854d0f98e813cdef73d21f1f13a6e6f` · 2026-04-18 · fix: configure repo root in Bun.spawn · [diff](https://github.com/femitubosun/motel/commit/01eb5299f854d0f98e813cdef73d21f1f13a6e6f)
- **implements:** Rewrites the `Bun.spawn` call inside `createDaemonManager().ensure()` in `src/daemon.ts`. `cmd` changes from `[process.execPath, "run", "src/server.ts"]` to `[process.execPath, "run", path.join(config.repoRoot, "src/server.ts")]`, and `cwd` changes from `config.repoRoot` to `process.cwd()`; the surrounding block is also re-indented one tab shallower. Nothing else in the file changes.
- **solves:** `bun run src/server.ts` resolved the script relative to the spawn cwd, so a daemon started from any directory other than the repo root could fail to find `src/server.ts` (or run the wrong one); an absolute entry path makes startup cwd-independent.
- **candidates:** `daemon-spawn` `daemon-startup` `repo-root-resolution`
- **labels:** `daemon/spawn-cwd`
- **Overlap:** [`daemon-startup`](#daemon-startup) — also implemented in [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — only `src/daemon.ts` collides, and upstream already superseded it: commit 5d50816 ("Harden daemon startup and shutdown") added `config.serverEntry = path.join(repoRoot, "src/server.ts")` and spawns with `cwd: config.workdir`, which is strictly better than this fork's `cwd: process.cwd()`.

#### 2. Accept gzip-compressed OTLP ingest bodies

- **diff-id:** `e0b4986bd8` · **area:** `ingest` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (1):**
  - `9a79d602a6ddd3676cdb05da2e8a11e1ec7b437c` · 2026-04-18 · feat: allow gzip-compressed trace payloads · [diff](https://github.com/femitubosun/motel/commit/9a79d602a6ddd3676cdb05da2e8a11e1ec7b437c)
- **implements:** Adds a `parseJsonBody(request)` helper in `src/localServer.ts` that reads `request.arrayBuffer`, wraps it in a `Buffer`, and calls `gunzipSync` only when `request.headers["content-encoding"]` is exactly `"gzip"`, then `JSON.parse`s the UTF-8 result; errors are re-failed as `Failed to parse request body: …`. Both `handleRaw("ingestTraces")` and `handleRaw("ingestLogs")` swap `request.json` for `parseJsonBody(request)`. `src/daemon.test.ts` gains an `OTLP ingest` suite that spawns the daemon via `makeHarness` and POSTs a `gzipSync`-ed `resourceSpans` payload with `Content-Encoding: gzip`, asserting HTTP 200.
- **solves:** OTLP/HTTP exporters (including the OTel SDK's default JSON/gzip exporter path) send `Content-Encoding: gzip` bodies, which previously reached `JSON.parse` as binary and were rejected, so gzipped traces and logs never ingested.
- **candidates:** `gzip-ingest` `content-encoding` `otlp-json-ingest` `http-body-decompression`
- **labels:** `ingest/gzip`
- **Overlap:** [`ingest-http-body`](#ingest-http-body) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [phall1](#fork-phall1)
- **port-risk:** medium — collides with `src/localServer.ts`, where upstream now routes ingest through `readOtlpBody()` (JSON *or* `application/x-protobuf`); the decompression belongs before that branch, not in a JSON-only helper. Also note the fork only matches the literal `"gzip"` (no case folding, no `x-gzip`) and decompresses synchronously with no size cap, which conflicts with this repo's stated goal of keeping `localServer.ts` off the event loop for heavy work.

<a id="fork-hynj"></a>

### hynj

- fork: https://github.com/hynj/motel
- created 2026-04-20 · last push 2026-04-26
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `ingest`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Add debug logging across the worker RPC ingest paths

- **diff-id:** `b56e2f1f1d` · **area:** `ingest` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `6f00b71a1ddfee6f0e5f168f57696eac216edd98` · 2026-04-20 · Fix scoped worker RPC ingest · [diff](https://github.com/hynj/motel/commit/6f00b71a1ddfee6f0e5f168f57696eac216edd98)
- **implements:** In `src/services/AsyncIngest.ts` it provides an `RpcClient.ConnectionHooks` layer (onConnect/onDisconnect `Effect.logInfo`/`logWarning`), rewrites `ingestTraces`/`ingestLogs` as `Effect.gen` generators that log a dispatch line carrying `summarizeTracePayload`/`summarizeLogPayload` counts (resourceSpans/resourceLogs, span/log counts) and a `tapCause` error line with `Cause.pretty`, and builds the service with `AsyncIngest.of`. In `src/services/telemetryWorker.ts` it adds the same two summarizers and wraps `IngestHandlers.ingestTraces`/`ingestLogs` in `Effect.gen` that log a worker-entry line and a `tapCause` line before the existing `Effect.mapError(... new IngestError ...)`. Every annotation is a `debug: { session: "motel-ingest-503-2026-04-20", hypothesis, step, label }` object around `// #region motel debug` blocks.
- **solves:** Makes ingest-time 503s traceable: the logs show whether the RPC protocol connected, whether the main thread dispatched a payload (and how big), whether the worker received it, and the pretty-printed cause at each failure site. Note the diff adds no scoping or functional fix despite the subject line — it is instrumentation only.
- **candidates:** `ingest-rpc-diagnostics` `worker-rpc-connection-hooks` `otlp-payload-summary` `debug-log-annotations`
- **labels:** `ingest/diagnostics`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [tim-smart](#fork-tim-smart)
- **port-risk:** medium — `src/services/AsyncIngest.ts` at upstream `3118621` has since replaced the `Effect.cached` lazy client with `Effect.cachedInvalidateWithTTL` plus per-call `Scope.fork`/`invalidateClient` handling, so the main-thread half needs rework; `src/services/telemetryWorker.ts` is byte-identical to upstream, so that half applies as-is.

#### 2. Expose the Vite web dev server on all interfaces

- **diff-id:** `b93c88e5fd` · **area:** `web` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `97589cbbec56478659270ad1b6e64cc30ee3a14e` · 2026-04-26 · Expose web dev server on host · [diff](https://github.com/hynj/motel/commit/97589cbbec56478659270ad1b6e64cc30ee3a14e)
- **implements:** Changes the `web:dev` script in `package.json` from `bun run --cwd web dev` to `bun run --cwd web dev --host`, so Vite binds 0.0.0.0 instead of localhost on the port 5173 set in `web/vite.config.ts`. The proxy entries for `/api`, `/v1` and `/openapi.json` still target `http://127.0.0.1:27686`, i.e. the proxy hop stays local to the dev machine.
- **solves:** Lets a browser outside the dev machine (container, VM, phone or another host on the LAN) open the web UI during development, without changing the production `web:build` path or the server-side proxy target.
- **candidates:** `web-dev-host-binding` `vite-dev-server-lan`
- **labels:** `ui/lan-access`
- **Overlap:** [`http-api-surface`](#http-api-surface) — also implemented in [tim-smart](#fork-tim-smart)
- **port-risk:** low — one line in the `scripts` block of `package.json`; upstream `3118621` still carries the unmodified `"web:dev": "bun run --cwd web dev"`.

<a id="fork-isaac-renner"></a>

### isaac-renner

- fork: https://github.com/isaac-renner/motel
- created 2026-04-22 · last push 2026-04-22
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `platform`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Add flake-based Nix packaging for Home Manager

- **diff-id:** `34eee148c2` · **area:** `platform` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c1d5c495954c6b46a6c848fe54968bcaf3c10253` · 2026-04-22 · Add flake-based Nix packaging for Home Manager · [diff](https://github.com/isaac-renner/motel/commit/c1d5c495954c6b46a6c848fe54968bcaf3c10253)
- **implements:** Adds `flake.nix` (186 lines) and `flake.lock` (pinning `NixOS/nixpkgs` `nixpkgs-unstable` at rev `b86751bc4085`), plus a new `## Nix / Home Manager` README section and two `.gitignore` entries (`.direnv/`, `.envrc`). `flake.nix` builds `mkMotel` with `stdenvNoCC`: a `fileset`-based `source` excluding `.git`, `node_modules` (root and `web/`), `web/dist`, `.motel-data`, `.otel-data`, `.direnv`, `.envrc`, and `result`; a fixed-output derivation `motel-node-modules` running `bun install --frozen-lockfile` into `$out/lib/node_modules` with `outputHashMode = "recursive"` and hardcoded `outputHash = "sha256-6cvUQ2Q0FWSbqHYPU0NlAM53gQVLSGdqTQ1pVpK2Ra8="`; and the package derivation that copies those modules back, runs `bun run web:build`, installs `src/`, `web/dist/`, `package.json`, `bun.lock`, `tsconfig.json`, `LICENSE`, `README.md`, `AGENTS.md`, and wraps `${pkgs.bun}/bin/bun` into `$out/bin/motel` (flag `src/motel.ts`) and `$out/bin/motel-mcp` (flag `src/mcp.ts`). Exposes `overlays.default`, `packages.<system>.{motel,default}` for x86_64/aarch64 linux and darwin, matching `apps.<system>.{motel,default}`, and a `devShells.<system>.default` containing `pkgs.bun`. Version comes from `lib.importJSON ./package.json`.
- **solves:** There was no way to install motel declaratively on NixOS or via Home Manager, so users had to hand-install Bun and clone the repo; this makes motel an overlay/package input (`motel.packages.${system}.default`) and gives contributors a reproducible `nix develop` shell with Bun.
- **candidates:** `nix-flake` `home-manager-packaging` `nix-overlay` `devshell` `fixed-output-bun-node-modules`
- **labels:** `platform/nix`
- **port-risk:** medium — self-contained as new files, but the `outputHash` is bound to a specific `bun.lock` (must be refreshed for this fork's lockfile), the flake copies an explicit file allowlist (`AGENTS.md`, `tsconfig.json`, `src/motel.ts`, `src/mcp.ts`, `web:build`) that drifts as the tree grows, and the commit also edits `README.md` and `.gitignore`, which collide with any concurrent docs/gitignore change.

<a id="fork-julianarchila"></a>

### julianarchila

- fork: https://github.com/julianarchila/motel
- created 2026-07-15 · last push 2026-07-15
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Detect AI calls from GenAI semantic convention attributes

- **diff-id:** `9c687151a1` · **area:** `store` · **upstream check:** gap (14% of added lines already in upstream tree)
- **commits (1):**
  - `3e7f8c65112a96fdc2f4c1530e0644601d48f6f9` · 2026-07-15 · Support GenAI semantic convention calls · [diff](https://github.com/julianarchila/motel/commit/3e7f8c65112a96fdc2f4c1530e0644601d48f6f9)
- **implements:** Adds `genAiOperation` (`gen_ai.operation.name`), `genAiConversationId` (`gen_ai.conversation.id`) and `genAiToolName` (`gen_ai.tool.name`) to `AI_ATTR_MAP` in `src/domain.ts`, then widens the AI-call SQL in `src/services/TelemetryStore.ts`: `buildAiWhereClauses` accepts a span as an AI call when it has a `gen_ai.operation.name` attribute (limited to `execute_tool` unless the span lacks `ai.operationId`, so AI SDK spans are not double-counted), matches the `operation` and `sessionId` filters against either the `ai.*` keys or their `gen_ai.*` counterparts via `EXISTS` subqueries on `span_attributes`, counts `execute_tool` children as tool calls, and `getAiCall` resolves spans by `gen_ai.operation.name` while falling back to `gen_ai.conversation.id` / `gen_ai.tool.name` for session and tool name. `src/telemetry.test.ts` adds a GenAI `execute_tool` fixture, keeps a legacy `ai.toolCall` sibling, and adds tests for GenAI detection via `sessionId` and `getAiCall`.
- **solves:** Motel's AI call list, stats, detail and tool-call counting only recognized Vercel AI SDK `ai.*` spans, so calls instrumented with the OpenTelemetry GenAI semantic conventions (`gen_ai.*`, emitted by non-AI-SDK frameworks) were invisible in `/api/ai/calls` and the AI pages. Enables cross-vendor AI observability without a separate ingest path.
- **candidates:** `genai-semconv` `ai-call-detection` `ai-session-filter` `tool-call-count` `ai-calls-query`
- **labels:** `query/ai-semconv`
- **Overlap:** [`ai-call-detection`](#ai-call-detection) — also implemented in [phall1](#fork-phall1)
- **port-risk:** low — applies to `src/services/TelemetryStore.ts` and `src/telemetry.test.ts`; current `main` (0.2.8) differs from the patch base (0.2.6) only in unrelated severity/`COLLATE NOCASE` hunks and one test hunk at line 667, so the AI-query and fixture regions are untouched.

<a id="fork-jyecusch"></a>

### jyecusch

- fork: https://github.com/jyecusch/motel
- created 2026-09-24 · last push 2026-09-24
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `daemon`, `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Pin LC_ALL=C when reading daemon process identity via ps

- **diff-id:** `4d0c06ca9a` · **area:** `daemon` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `954c8c85c673c99fbaa055efb122ce682454d95e` · 2026-09-24 · fix(daemon): read process identity in a fixed locale · [diff](https://github.com/jyecusch/motel/commit/954c8c85c673c99fbaa055efb122ce682454d95e)
- **implements:** In `src/registry.ts`, `processIdentity(pid)` now spawns `ps -p <pid> -o lstart=` with `env: { ...process.env, LC_ALL: "C" }` instead of inheriting the caller's locale; adds `src/registry.test.ts`, which spawns a child Bun process importing `registry.ts` under `LANG=en_AU.UTF-8` and `LANG=C.UTF-8` (with `LC_ALL`/`LC_TIME` cleared) and asserts `processIdentity(process.pid)` is byte-identical in both.
- **solves:** `ps` localises the `lstart` string, so a daemon registered from a shell with one `LANG` was assigned a different identity string than the one a TUI under another `LANG` computed, causing a live daemon to be pruned from the instance registry as stale.
- **candidates:** `daemon-registry` `process-identity` `instance-liveness` `locale-pinning`
- **labels:** `daemon/identity-locale`
- **Overlap:** [`daemon-registry`](#daemon-registry) — also implemented in [msutkowski](#fork-msutkowski)
- **port-risk:** low — self-contained in `src/registry.ts` (plus a new `src/registry.test.ts`); only collides if the target repo has restructured the registry/`processIdentity` symbol.

#### 2. Pin @effect/platform-node-shared to the pinned effect beta

- **diff-id:** `b4172033f4` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `61b78ba2e11f075e83c46d1d87ee2f0e3e42dce4` · 2026-09-24 · fix(deps): pin @effect/platform-node-shared to match effect · [diff](https://github.com/jyecusch/motel/commit/61b78ba2e11f075e83c46d1d87ee2f0e3e42dce4)
- **implements:** Adds `"@effect/platform-node-shared": "4.0.0-beta.90"` to the root dependencies in `package.json` (alongside `@effect/platform-bun`, `@effect/opentelemetry`, `@effect/atom-react` at the same exact version) and regenerates `bun.lock` so the transitive edge from `@effect/platform-bun` resolves to `4.0.0-beta.90`; the lock also collapses `jiti` to a single hoisted `2.7.0` entry.
- **solves:** `@effect/platform-bun@4.0.0-beta.90` declares `^4.0.0-beta.90`, so a fresh install floats to a newer rc that requires a later `effect` than the repo pins, and motel failed at startup with `Cannot find module 'effect/ByteSize'`.
- **candidates:** `effect-upgrade` `effect-pinning` `dependency-lockfile` `beta-version-lockstep`
- **labels:** `deps/toolchain-pin`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — collides with any other fork's Effect beta bump in `package.json` + `bun.lock`; the correct pinned version must be re-chosen against whatever `effect` version the target repo pins.

<a id="fork-maxandron"></a>

### maxandron

- fork: https://github.com/maxandron/motel
- created 2026-10-16 · last push 2026-10-16
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*`

- **diff-id:** `ab28ef1104` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `7a24896e2c2768585f348f138033bee7d074f36e` · 2026-10-16 · chore(deps): upgrade Effect to 4.0.5 · [diff](https://github.com/maxandron/motel/commit/7a24896e2c2768585f348f138033bee7d074f36e)
- **implements:** Bumps `effect` and `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.5` in `package.json` and `web/package.json`, plus `@effect/language-service` to `^0.87.4` and a regenerated `bun.lock`; rewrites every `effect/unstable/*` import to its promoted path (`httpapi`→`effect/http-api` in `src/httpApi.ts` and `src/localServer.ts`, `effect/unstable/http/*`→`effect/http/*`, `effect/unstable/rpc/*`→`effect/rpc/*`, `effect/unstable/workers/WorkerError`→`effect/workers/WorkerError` across `src/services/{ingestRpc,queryRpc,AsyncIngest,TelemetryQuery,telemetryWorker,telemetryQueryWorker}.ts`, `effect/unstable/reactivity*`→`effect/reactivity*` in `src/ui/atoms.ts`, `src/ui/aiState.ts`, `src/ui/serviceSelection.test.ts`, `web/src/api.ts` and `web/src/pages/{Traces,Logs,AiCalls}Page.tsx`, `effect/unstable/ai`→`effect/ai` in `src/mcp.ts`) and flips `Schema.TaggedErrorClass`→`Schema.TaggedError` in the `IngestError` and `QueryError` classes; adds the three behavioural fixes the bump forces — an explicit `protocols` list (`McpProtocol.v2026_07_28` … `v2024_11_05`) on `McpServer.layerStdio` with `Logger.consolePretty()` and `Layer.succeed(Logger.LogToStderr, true)` so MCP stdout stays clean, removal of `RpcSerialization.layerMsgPack` from all four worker layers (worker protocols now use structured clone), and a new `src/services/workerSchema.ts` exporting `StructuredCloneable = Schema.declare((_): _ is unknown => true, { toCodecJson: () => undefined })` that replaces `Schema.Unknown` in the `ingestTraces`/`ingestLogs`/`query` RPC payloads and the `query` success type so `Date` values survive the JSON codec; `TelemetryQuery.ts`'s client-cache entry type moves from `Scope.Scope` to `Scope.Closeable`, and `AGENTS.md` plus `skills/motel-debug/references/effect.md` rename `effect/unstable/observability` to `effect/observability`.
- **solves:** Closes the gap between motel and a released Effect 4.0.x line — everything pinned at `4.0.0-beta.90` is otherwise frozen out of upstream fixes, and once the pre-release `unstable` namespace was dissolved, bumping any `@effect/*` package alone broke typecheck on removed module paths and on `RpcSerialization.layerMsgPack`, which the worker RPC boundary had been relying on for payload encoding.
- **candidates:** `effect-upgrade` `effect-import-paths` `worker-rpc-serialization` `structured-clone-schema` `mcp-protocol-versions` `mcp-stderr-logging`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — the fork's parent is exactly `3118621` (upstream head) and the target tree is identical there, so the patch applies without conflict, but it spans 22 files over the whole Effect surface (`src/httpApi.ts`, `src/localServer.ts`, both RPC groups and all four worker layers, `src/mcp.ts`, `src/ui/atoms.ts`, `web/src/api.ts`, three web pages) plus both `package.json` files and `bun.lock`, and it is a beta→stable jump that must be re-verified with `bun run typecheck` and `bun run test` rather than cherry-picked blind; `src/services/ingestRpc.ts` imports `./workerSchema.ts` while `queryRpc.ts` imports `./workerSchema.js` (harmless under Bun, worth normalising on port).

<a id="fork-meeladdawood"></a>

### meeladdawood

- fork: https://github.com/meeladdawood/motel
- created 2026-08-30 · last push 2026-08-30
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift

- **diff-id:** `a8c6221eae` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e3b6995bcc4d03996b89fe45041f656710b9e979` · 2026-08-29 · build: upgrade Effect to rc.112 · [diff](https://github.com/meeladdawood/motel/commit/e3b6995bcc4d03996b89fe45041f656710b9e979)
- **implements:** Moves `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` (and transitively `@effect/platform-node-shared`) from `4.0.0-beta.90` to `4.0.0-rc.112` in `package.json`, `web/package.json`, and `bun.lock`; Effect's own dependency set shrinks (`@standard-schema/spec`, `find-my-way-ts`, `ini`, `kubernetes-types`, `multipasta`, `toml`, `uuid` dropped, `fast-check` 4.8.0→4.9.0, `msgpackr` 2.0.4→2.1.0, `yaml` 2.9.0→2.8.3). Adapts three call sites to renamed/required APIs: `src/mcp.ts` imports `McpProtocol` and passes an explicit `protocols: [v2025_11_25, v2025_06_18, v2025_03_26, v2024_11_05]` list to `McpServer.layerStdio`; `src/services/ingestRpc.ts` `IngestError` and `src/services/queryRpc.ts` `QueryError` switch from `Schema.TaggedErrorClass<X>()(...)` to `Schema.TaggedError<X>()(...)`; `QueryRpcs`'s `query` RPC changes `payload.args` and `success` from `Schema.Unknown` to `Schema.Any` so Date/undefined survive the worker's structured-clone boundary.
- **solves:** Unblocks the codebase from the final Effect v4 pre-release line: `McpServer.layerStdio` in rc.112 requires an explicit protocol list, the `TaggedErrorClass` constructor was renamed to `TaggedError`, and `Schema.Unknown` no longer round-trips non-JSON values across the query worker RPC (previously Date/undefined results from `TelemetryQuery` calls would fail decoding).
- **candidates:** `effect-upgrade` `mcp-protocol-negotiation` `schema-tagged-error-migration` `worker-rpc-schema-any`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [notkadez](#fork-notkadez), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** medium — bumps `package.json`/`web/package.json`/`bun.lock` repo-wide and collides with every file still on beta.90 APIs beyond the three patched here (`src/mcp.ts`, `src/services/ingestRpc.ts`, `src/services/queryRpc.ts` are the minimum, not necessarily the full blast radius of a beta.90→rc.112 jump).

<a id="fork-msutkowski"></a>

### msutkowski

- fork: https://github.com/msutkowski/motel
- created 2026-05-20 · last push 2026-10-10
- unique commits vs upstream `3118621`: **7**
- logical changes: **7**
- areas: `daemon`, `search`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL

- **diff-id:** `f11709909d` · **area:** `daemon` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `7f27eaba4bb051c7af1826a8e24cc3da6fac2eac` · 2026-06-01 · feat: support protobuf, add db reset cmd and show usage, actually handle env vars for ports · [diff](https://github.com/msutkowski/motel/commit/7f27eaba4bb051c7af1826a8e24cc3da6fac2eac)
- **implements:** Env `MOTEL_OTEL_HOST`/`MOTEL_OTEL_PORT` now drive `src/daemon.ts:resolveConfig`, which defaults `host`/`port` to `config.otel.host`/`config.otel.port` instead of the hardcoded `DEFAULT_HOST`/`DEFAULT_PORT` constants. Env `MOTEL_OTEL_BASE_URL`, `MOTEL_OTEL_QUERY_URL`, `MOTEL_OTEL_PORT`, `MOTEL_OTEL_HOST` are filled at module-eval time from the live daemon registry: new `src/registry.ts:pickRegistryEntryForWorkdir` + `adoptRunningDaemonEnv` (skipped when any of BASE_URL/QUERY_URL/PORT is already set, and only when the registry URL carries an explicit port), wired through new side-effect module `src/registryEnvBootstrap.ts` imported first in `src/motel.ts` ahead of `./daemon.js` so `config.ts`'s top-level consts see the adopted env; `src/motel.importOrder.test.ts` statically guards that first-import position. Same commit adds protobuf + `Content-Encoding: gzip` OTLP ingest (`src/otlpProto.ts`, `readOtlpBody` in `localServer.ts`, `@opentelemetry/otlp-transformer` dep), a `GET /api/db-stats` endpoint (`httpApi.ts`, `TelemetryStore.databaseStats`, `TraceQueryService`, TUI `dbStatsAtom`/`loadDatabaseStats`/`formatBytes` header label reading `MOTEL_OTEL_DB_PATH`, `MOTEL_OTEL_RETENTION_HOURS`, `MOTEL_OTEL_MAX_DB_SIZE_MB`), and `motel reset` (`daemon.ts:resetManagedDaemon`, deletes `telemetry.sqlite`/`-wal`/`-shm` at `MOTEL_OTEL_DB_PATH`, then `ensure`).
- **solves:** The daemon ignored `MOTEL_OTEL_PORT`/`MOTEL_OTEL_HOST` unless a CLI option was passed, and the TUI/CLI emitted exporter URLs, `o`/`O` browser links and `c` setup snippets pointing at the default 27686 even when a daemon was running on another port from the same workdir.
- **candidates:** `port-env-honor` `registry-env-bootstrap` `daemon-port-selection` `otlp-protobuf` `gzip-content-encoding` `db-stats-endpoint` `db-reset-command`
- **labels:** `daemon/port-env`
- **port-risk:** medium — rewrites `src/daemon.ts` config resolution and `src/motel.ts` import order; adds `otlpProto.ts`, a `db-stats` route in `httpApi.ts` + `localServer.ts`, and a `databaseStats` member on the `TelemetryStore`/`TraceQueryService` service interfaces.

#### 2. Survive retention SQLITE_BUSY, bound eviction, shed ingest

- **diff-id:** `1c7b0bf04f` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `56c3d5c4551420a0cb9744993297b28151ab98cc` · 2026-07-01 · Fix retention death spiral: guard maintenance loops, shed ingest load, reap idle sockets · [diff](https://github.com/msutkowski/motel/commit/56c3d5c4551420a0cb9744993297b28151ab98cc)
- **implements:** No env var is added or re-read here; the pass limits are code constants and the size cap still comes from `MOTEL_OTEL_MAX_DB_SIZE_MB`. `src/services/TelemetryStore.ts` wraps the `reclaimSpace` and `cleanupExpired` `Effect.sync` bodies in try/catch that `console.warn`s, so the `Effect.repeat` loops can no longer stop on the first `SQLITE_BUSY`; adds `EVICT_MAX_TRACES_PER_PASS = 5000` and applies `ORDER BY ended_at_ms ASC LIMIT 5000` to the age query plus `Math.min(..., 5000)` on the 20% size cut. `src/localServer.ts` adds `INGEST_SHED_TIMEOUT = Duration.seconds(30)` and pipes both `ingestTraces`/`ingestLogs` worker round-trips through `Effect.timeoutOrElse` to `shedIngestLoad` (an `IngestError`, i.e. a 500), and passes `idleTimeout: 120` to `Bun.serve`.
- **solves:** One transient `SQLITE_BUSY` silently killed retention for the life of the process (DB grew to 25GB against a 1GB cap), an unbounded eviction sweep froze the main thread, and hung/abandoned OTLP sockets accumulated until ephemeral ports ran out.
- **candidates:** `retention-resilience` `eviction-bounding` `ingest-shed-timeout` `idle-socket-reaping`
- **labels:** `store/retention-blocking`
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** medium — edits `cleanupExpired`/`reclaimSpace` in `TelemetryStore.ts` and both ingest handlers plus the `Bun.serve` options in `localServer.ts`; superseded in part by #3.

#### 3. Move retention into the ingest worker and bound each pass

- **diff-id:** `82f38efcc5` · **area:** `store` · **upstream check:** gap (19% of added lines already in upstream tree)
- **commits (1):**
  - `f2258b9766cfcb073699cd18294b4e6dfb2264ca` · 2026-10-10 · Move retention into the ingest worker and bound each pass · [diff](https://github.com/msutkowski/motel/commit/f2258b9766cfcb073699cd18294b4e6dfb2264ca)
- **implements:** No env var is added; `maxDbSizeBytes` still derives from `MOTEL_OTEL_MAX_DB_SIZE_MB`, and the ingest worker that now owns retention is built at layer construction through `AsyncIngestLive`'s `warmup`, so maintenance starts without waiting for the first OTLP POST. `src/services/TelemetryStore.ts` flips the layer presets — new `TelemetryStoreDaemonLive` (`runRetention: false`, schema only) and `TelemetryStoreWorkerLive` (`runRetention: true`) — splits `cleanupExpired` into `step()`-isolated `select`/`evict`/`checkpoint` bodies separated by `EVICT_BATCH_PAUSE = Duration.millis(5)` so ingest RPCs interleave, adds partial index `idx_trace_summaries_completed_ended_at` for the age query, and exposes `runRetentionPass`. `src/services/AsyncIngest.ts` replaces the cached/`invalidateClient` client with `makeAsyncIngest`: a single-flight `Slot` (forked `Scope` + `Deferred`) that retires the worker only on `RpcClientError`/`WorkerError`, keeps it on `IngestError`/interrupt, and warms it at layer build. `src/daemon.ts` adds `KILL_TIMEOUT_MS` and escalates `stop` from SIGTERM to SIGKILL when the daemon ignores the signal, which `resetManagedDaemon` relies on. `localServer.ts` swaps `TelemetryStoreLive` for `TelemetryStoreDaemonLive`.
- **solves:** Retention on the daemon's main thread froze HTTP for minutes per multi-GB pass (ingest timed out, the size cap never held), and the old ingest client leaked one worker thread plus SQLite connection per failed request.
- **candidates:** `retention-worker-offload` `ingest-worker-lifecycle` `daemon-sigkill-escalation` `retention-batch-yield`
- **labels:** `store/retention-blocking`
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** high — restructures `src/services/AsyncIngest.ts` and the writer layer presets consumed by `localServer.ts`; assumes the retention code has already been reshaped by #2.

#### 4. Key search indexes on rowid, migrate once, reopen after reset

- **diff-id:** `4cf03d0771` · **area:** `search` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `c9cef38daec853d3f8ed7a17b755f9432b22d87d` · 2026-10-10 · Stop search index deletes from scanning, hold the size cap · [diff](https://github.com/msutkowski/motel/commit/c9cef38daec853d3f8ed7a17b755f9432b22d87d)
- **implements:** No env var is added; it consumes `MOTEL_OTEL_DB_PATH` for connection identity and `MOTEL_OTEL_MAX_DB_SIZE_MB` for the size loop. `src/services/TelemetryStore.ts` replaces the `trace_id`/`span_id`/`log_id UNINDEXED` FTS5 tables with external-content `SEARCH_INDEXES` (`span_operation_fts` on `spans.rowid`, `log_body_fts` on `logs.id`) kept in sync by insert/delete/update triggers, adds `searchIndexLayout`/`migrateSearchIndex` (one-time `'rebuild'`, run only when `runRetention` is set) and a `searchReady()` probe that falls back to LIKE, rewrites span-operation and log-body search to join on `rowid`, drops all manual FTS writes from ingest/retention, and rebuilds the indexes after an `auto_vacuum` VACUUM renumbers rowids. Size-cap eviction becomes its own loop (`EVICT_MAX_SIZE_BATCHES_PER_PASS = 200`, `liveBytes()`, `selectOldestTraces`, per-trace `bytesPerTrace`) that stops only when live bytes fit. `TelemetryStoreReadonlyLive` becomes a self-reopening layer keyed on `dev:ino` of `config.otel.databasePath`, so the TUI picks up the new file after `motel reset`.
- **solves:** Delete/index maintenance against the old FTS layout scanned the whole index (486ms per 20-span export at 500k spans, blowing the 30s ingest timeout at 44GB), the size cap was only enforced against a pre-pass snapshot, and the TUI stayed pinned to the deleted DB with "disk I/O error" after a reset.
- **candidates:** `search-index-rowid` `fts5-external-content` `fts-schema-migration` `size-eviction-loop` `readonly-store-reopen`
- **labels:** `store/search-index-migration`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [notkadez](#fork-notkadez)
- **port-risk:** high — own FTS schema and a startup migration inside `TelemetryStore.ts`, plus a rewritten `TelemetryStoreReadonlyLive`; must land before #6.

#### 5. Only stop the daemon registered on our own URL

- **diff-id:** `f4c379b0b8` · **area:** `daemon` · **upstream check:** likely-present (52% of added lines already in upstream tree)
- **commits (1):**
  - `f89d77d77522abdf4097de42f1e56e1d8959c0d6` · 2026-10-10 · Only stop the daemon on our own port · [diff](https://github.com/msutkowski/motel/commit/f89d77d77522abdf4097de42f1e56e1d8959c0d6)
- **implements:** No env var is read directly, but identity comes from `config.baseUrl`, which `resolveConfig` builds from `config.otel.host`/`config.otel.port` (i.e. `MOTEL_OTEL_HOST`/`MOTEL_OTEL_PORT`, #1). `src/daemon.ts:createDaemonManager` filters `listAliveEntries()` with `entry.url === config.baseUrl` inside `readRegistryEntry`, so `pickByWorkdir` can no longer hand `stop`/`status` a daemon bound to a different port in the same workdir, and the now-redundant URL check is deleted from `getStatusFromRegistry`. `src/daemon.test.ts` gains "stop leaves a daemon registered on another port alone".
- **solves:** A daemon started on another port from the same workdir could be adopted and killed by `stop`, and every daemon test run killed the developer's real daemon.
- **candidates:** `daemon-port-identity` `registry-url-match` `daemon-stop-safety`
- **labels:** `daemon/wrong-instance-stop`
- **Overlap:** [`daemon-registry`](#daemon-registry) — also implemented in [jyecusch](#fork-jyecusch)
- **port-risk:** low — self-contained change in `src/daemon.ts` plus a test; depends on #1 for `config.baseUrl`.

#### 6. Evict from 95% down to 90% of the size cap

- **diff-id:** `2b7727f86f` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `3d03f89082f25344989c9a2811d699575647f87e` · 2026-10-10 · Keep the DB under its size cap between passes · [diff](https://github.com/msutkowski/motel/commit/3d03f89082f25344989c9a2811d699575647f87e)
- **implements:** No env var is added; the band is computed from `maxDbSizeBytes`, which comes from `MOTEL_OTEL_MAX_DB_SIZE_MB`. `src/services/TelemetryStore.ts` adds `SIZE_EVICT_START_BYTES = maxDbSizeBytes * 0.95` and `SIZE_EVICT_STOP_BYTES = maxDbSizeBytes * 0.9` and makes the size loop start only above 95%, batch-size from `(live - STOP)`, and keep going until live bytes reach the 90% target (`retention.test.ts` expectations updated).
- **solves:** A full minute of ingest (~28MB observed) between 60s passes pushed live data back over the cap, so the database sat at or above `MOTEL_OTEL_MAX_DB_SIZE_MB` instead of under it.
- **candidates:** `size-eviction-hysteresis` `size-cap-hold`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — a constant block plus the size loop in `TelemetryStore.ts`; requires #4's `liveBytes()`/`selectOldestTraces`/`bytesPerTrace` structure.

#### 7. Rebuild trace summaries in a single transaction

- **diff-id:** `23572d88d4` · **area:** `store` · **upstream check:** gap (11% of added lines already in upstream tree)
- **commits (1):**
  - `0e2ed659f70e065631a8ed19824b369716c84175` · 2026-10-10 · Rebuild trace summaries in one transaction · [diff](https://github.com/msutkowski/motel/commit/0e2ed659f70e065631a8ed19824b369716c84175)
- **implements:** No env var involved; it edits `reconcileTraceSummaries` in `src/services/TelemetryStore.ts` so the startup `DELETE FROM trace_summaries` and `rebuildTraceSummaries.run()` execute inside one `db.transaction(...).immediate()` (lock-error skip behaviour unchanged), with `src/traceSummaries.test.ts` covering it.
- **solves:** The two-step startup rebuild exposed an empty `trace_summaries` table to readers, so the TUI briefly showed no traces on every daemon start and a failed refill left the table empty.
- **candidates:** `trace-summary-rebuild` `startup-transaction`
- **labels:** `store/search-index-migration`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [notkadez](#fork-notkadez)
- **port-risk:** low — self-contained 6-line change in `TelemetryStore.ts` plus a new test.

<a id="fork-notkadez"></a>

### notkadez

- fork: https://github.com/notkadez/motel
- created 2026-05-15 · last push 2026-05-19
- unique commits vs upstream `3118621`: **14**
- logical changes: **10**
- areas: `deps`, `docs`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Port Effect 4.0.0-beta.66 service-tag access

- **diff-id:** `6c1f2af65d` · **area:** `deps` · **upstream check:** likely-present (51% of added lines already in upstream tree)
- **commits (1):**
  - `00e107acfa774968603e13abf7011d78c52153f3` · 2026-05-15 · fix(effect): support beta 66 service access · [diff](https://github.com/notkadez/motel/commit/00e107acfa774968603e13abf7011d78c52153f3)
- **implements:** Bumps `effect`, `@effect/atom-react` and `@effect/opentelemetry` from `^4.0.0-beta.49` and `@effect/platform-bun` from `^4.0.0-beta.50` to exact `4.0.0-beta.66` in `package.json`, `web/package.json` and the corresponding `bun.lock` entries (the `@effect/opentelemetry` lock entry also gains `@opentelemetry/api-logs` as an optional peer). Then replaces 73 `Effect.flatMap(Tag.asEffect(), f)` call sites with `Effect.flatMap(Tag, f)` — `Tag` itself is the Effect in beta.66 — across `src/cli.ts`, `src/localServer.ts` (`withStore`/`withTraceQuery`/`withLogQuery`, the OTLP ingest handlers), `src/ui/loaders.ts`, `src/ui/aiState.ts`, `src/telemetry.test.ts`, `src/ui/{traceSortNav,waterfallNav}.repro.seed.ts` and `scripts/bench-{ingest-logs,ingest-traces,search-spans}.ts`.
- **solves:** Upstream was pinned to `beta.49`/`beta.50`; beta.66 removed the `Service.asEffect()` accessor, so the tree no longer typechecked or ran against current Effect betas. Porting this is the prerequisite for any other Effect-era change from this fork.
- **candidates:** `effect-upgrade` `effect-service-access` `dependency-pinning`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [phall1](#fork-phall1), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** high — rewrites `bun.lock`, `package.json`, `web/package.json` and touches every host of a service tag (`src/cli.ts`, `src/localServer.ts`, `src/telemetry.test.ts`, `src/ui/loaders.ts`, `src/ui/aiState.ts`); it only compiles together with the exact beta.66 bump, so it collides with any other dependency change and with `yriveiro/motel`'s current Effect pin.

#### 2. Document the AI text-search key alias and pin it with a test

- **diff-id:** `e4882042f4` · **area:** `docs` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `2773e6ee16e744f745d1e6096f9569d69b95cd05` · 2026-05-18 · docs(domain): clarify AI text search keys · [diff](https://github.com/notkadez/motel/commit/2773e6ee16e744f745d1e6096f9569d69b95cd05)
  - `2d90a5d9a8fad26cade37a26c273ee88d5d772cd` · 2026-05-18 · docs(domain): clarify AI text search keys · [diff](https://github.com/notkadez/motel/commit/2d90a5d9a8fad26cade37a26c273ee88d5d772cd)
- **implements:** Rewrites two doc comments in `src/domain.ts` — `AI_FTS_KEYS` is now described as the single source of truth for AI content indexing, AI-span detection and text-search fallback predicates (and as the input to the search-index version), and `AI_TEXT_SEARCH_KEYS` is described as a public compatibility alias for package consumers rather than a second key list — and adds a `describe("AI text search keys")` case to `src/domain.test.ts` asserting `expect(AI_TEXT_SEARCH_KEYS).toBe(AI_FTS_KEYS)`. No executable code changes: the alias binding `export const AI_TEXT_SEARCH_KEYS = AI_FTS_KEYS` already existed on the base.
- **solves:** The old comments claimed FTS indexing came from SQL triggers and that removing a key left orphan FTS rows, and left it ambiguous which list a consumer should import. This states the canonical list and locks the alias identity so a future edit cannot silently fork the two names.
- **candidates:** `ai-text-search-keys` `ai-fts-keys-alias` `domain-docs`
- **labels:** `docs`
- **Overlap:** [`ai-call-index`](#ai-call-index) — also implemented in [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — comment-only edits in `src/domain.ts` plus one test in `src/domain.test.ts`; collides only with a rewrite of those two comments or of the `AI_FTS_KEYS` block.

#### 3. Repair and version the FTS search indexes

- **diff-id:** `13a22ee251 (c1b5b79d) / 1152abeccb (fe7c610)` · **area:** `store` · **upstream check:** gap (17% of added lines already in upstream tree)
- **commits (2):**
  - `c1b5b79de5b47217a2ed4e036e4210952daa117e` · 2026-05-18 · perf(telemetry): repair search indexes · [diff](https://github.com/notkadez/motel/commit/c1b5b79de5b47217a2ed4e036e4210952daa117e)
  - `fe7c61092b1fe235d68e87c068989480b978bb1a` · 2026-05-18 · perf(telemetry): repair search indexes · [diff](https://github.com/notkadez/motel/commit/fe7c61092b1fe235d68e87c068989480b978bb1a)
- **implements:** Rewrites `src/services/TelemetryStore.ts` (+893/−254) and adds `src/services/searchIndexRepairWorker.ts`. New `telemetry_store_meta(key, value)` table stores per-index version markers (`spanOperation` → `rowid-v1`, `aiText` → `keys:<AI_FTS_KEYS joined>`, `logBody` → `rowid-v1`) with `readMetaValue`/`writeMetaValue`/`hasCurrentSearchIndex`; new `span_operation_index(trace_id, span_id, fts_rowid)` side table (unique index on `fts_rowid`) replaces the old `DELETE FROM span_operation_fts WHERE …` scan, and `updateSpanOperationSearchMany` now resolves rowids, deletes FTS rows by rowid and reinserts with `MAX(rowid)+1`. `createAiTextSearchIndexSchema` drops the `span_attr_fts_ai/ad/au` triggers and the `span_attr_fts_index(rowid)` side table is maintained by batched ingest statements (`deleteSpanAttributeFtsRowsBySpanKeys`, `insertSpanAttributeFtsRowsBySpanKeys`, 400-row batches, guarded by `hasAiAttributeRows`). It exports `repairTelemetrySearchIndexes(db)` (`rebuildSpanOperationSearchIndex`, `rebuildAiTextSearchIndex`, `rebuildLogBodySearchIndex`, each a no-op when the marker is current and otherwise a transactional DELETE+INSERT…SELECT from `spans`/`span_attributes`/`logs`). `createSearchIndexReadiness` gates every query path: `buildSpanOperationTraceFilter`, `buildSpanOperationJoinFilter` (with `LIMIT -1` to stop SQLite flattening the FTS subquery), `buildAiTextTraceFilter`, `buildAiTextSpanFilter` and the log-body branch emit `MATCH` only when the tables exist and the marker is current, else `LIKE` — replacing the `hasFts`/`hasAttrFts` booleans. Startup creates schemas, repairs synchronously only when the DB has no source rows, and otherwise spawns the Bun `Worker` for `searchIndexRepairWorker.ts` (1s settle, `PRAGMA busy_timeout = 15000`, file from `config.otel.databasePath`) and refreshes the markers on its `done` message; the old forked `backfillAttrFts` effect is deleted. `ingestTraces` now dedupes span writes in `spanWritesByKey` keyed `traceId\u0000spanId` before opening the transaction, and adds `deleteSpanAttributesMany`/`insertSpanAttributeRowsMany` batch-cached statements.
- **solves:** A stale or partially built FTS index silently returned empty search results with no way to rebuild it, index shapes changed between versions without invalidating old rows, the span-attribute triggers ran a key-list `WHEN` guard on every attribute insert (~60 per span), FTS deletes scanned by `trace_id`/`span_id` predicates, and a large rebuild on open blocked the daemon/API event loop. This makes index currency an explicit, self-healing invariant with query-time LIKE fallback while the repair runs.
- **candidates:** `fts-index-versioning` `search-index-repair` `search-index-worker` `fts-trigger-removal` `ingest-batching` `query-fallback` `ai-fts-keys`
- **labels:** `store/search-index-repair`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [UsefulSoftwareCo](#fork-usefulsoftwareco), [msutkowski](#fork-msutkowski)
- **port-risk:** high — a 1147-line rewrite of `src/services/TelemetryStore.ts` that every other fork touching the store collides with; the `aiText` marker is derived from `AI_FTS_KEYS`, so it must land with entry 2's canonical-list comment context, and the new `src/services/searchIndexRepairWorker.ts` depends on Bun `Worker` + `config.otel.databasePath` being importable from the store.

#### 4. Drop the redundant span-attribute (trace_id, span_id) index

- **diff-id:** `9cc64f2a3a` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `e7961d435b5b91cb9e0c54dfaf23175f42cb5752` · 2026-05-18 · perf(telemetry): drop span attribute lookup index · [diff](https://github.com/notkadez/motel/commit/e7961d435b5b91cb9e0c54dfaf23175f42cb5752)
  - `fefc531b0f8c42f969f4fea5d406d75d4cb18451` · 2026-05-18 · perf(telemetry): drop span attribute lookup index · [diff](https://github.com/notkadez/motel/commit/fefc531b0f8c42f969f4fea5d406d75d4cb18451)
- **implements:** In the writer schema exec in `src/services/TelemetryStore.ts`, replaces `CREATE INDEX IF NOT EXISTS idx_span_attributes_trace_span ON span_attributes(trace_id, span_id)` with `DROP INDEX IF EXISTS idx_span_attributes_trace_span`, so existing databases lose the index on next writer open.
- **solves:** `span_attributes` already has `PRIMARY KEY (trace_id, span_id, key)`, whose btree serves any `(trace_id, span_id)` prefix lookup, so the extra index only duplicated storage and added a second write per attribute row on every ingest; dropping it removes that ingest cost and the on-disk footprint.
- **candidates:** `span-attribute-index` `index-footprint` `ingest-write-cost`
- **labels:** `store/attribute-index`
- **Overlap:** [`attribute-index`](#attribute-index) — also implemented in [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — one line inside the `db.exec` schema block of `src/services/TelemetryStore.ts`; self-contained, though that block is rewritten wholesale by entry 3's lineage and any store schema change must keep the `DROP` ordering after the table creation.

#### 5. Drop the redundant log-attribute (log_id) index

- **diff-id:** `cd6620aff3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `54d96264bc66004114cb288e481d0e4c433b3778` · 2026-05-18 · perf(telemetry): drop log attribute lookup index · [diff](https://github.com/notkadez/motel/commit/54d96264bc66004114cb288e481d0e4c433b3778)
  - `288ece960a90143e559037304c61c5db8256defe` · 2026-05-18 · perf(telemetry): drop log attribute lookup index · [diff](https://github.com/notkadez/motel/commit/288ece960a90143e559037304c61c5db8256defe)
- **implements:** In the same writer schema exec in `src/services/TelemetryStore.ts`, replaces `CREATE INDEX IF NOT EXISTS idx_log_attributes_log_id ON log_attributes(log_id)` with `DROP INDEX IF EXISTS idx_log_attributes_log_id`, so existing databases drop the index on next writer open.
- **solves:** `log_attributes` has `PRIMARY KEY (log_id, key)`, whose btree already covers `log_id`-only lookups (retention deletes and `listTraceLogs`/`getLog` attribute fetches), so the separate index was pure write amplification on log ingest; dropping it removes that cost.
- **candidates:** `log-attribute-index` `index-footprint` `ingest-write-cost`
- **labels:** `store/attribute-index`
- **Overlap:** [`attribute-index`](#attribute-index) — also implemented in [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — one line in the `src/services/TelemetryStore.ts` schema block, adjacent to entry 4's line; self-contained, same schema-block caveat.

#### 6. Merge origin/main (beta-66) into ai-search-key-alias-main

- **diff-id:** `EMPTY` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `a34213fdfb728d6aadab273b5c07840f20aa0896` · 2026-05-18 · Merge remote-tracking branch 'origin/main' into kayden/ai-search-key-alias-main · [diff](https://github.com/notkadez/motel/commit/a34213fdfb728d6aadab273b5c07840f20aa0896)
- **implements:** Two-parent merge of `00e107ac` (branch `origin/main`, entry 1) into `2d90a5d` (branch `kayden/ai-search-key-alias-main`, entry 2). Carries no diff of its own: `git show` emits no patch, and its first-parent diff `2d90a5d..a34213f` has patch-id `6c1f2af65d…` — exactly entry 1.
- **solves:** Nothing on its own; it is where the beta-66 bump entered the fork's AI-search line so entries 3-5 could build on it.
- **candidates:** `effect-upgrade` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entry 1 directly.

#### 7. Merge ai-search-key-alias-main into search-index-repair-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** likely-present (100% of added lines already in upstream tree)
- **commits (1):**
  - `e93644350fe98da5d8aecc47bfa2c00448cb5ec1` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/ai-search-key-alias-main' into kayden/search-index-repair-main · [diff](https://github.com/notkadez/motel/commit/e93644350fe98da5d8aecc47bfa2c00448cb5ec1)
- **implements:** Two-parent merge of `a34213f` (branch `kayden/ai-search-key-alias-main`, entries 1-2) into `fe7c610` (branch `kayden/search-index-repair-main`, entry 3). No patch of its own; first-parent diff `fe7c610..e936443` has patch-id `6c1f2af65d…` (entry 1), meaning the repair branch already carried entry 2's domain text and only gained the beta-66 delta.
- **solves:** Nothing on its own; it aligns the search-index-repair branch with the beta-66 API before the index drops stack on top.
- **candidates:** `effect-upgrade` `search-index-repair` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-3.

#### 8. Merge search-index-repair-main into drop-span-attribute-index-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `e84a3e767786ab2b06d7496903633ff8a9ab8d48` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/search-index-repair-main' into kayden/drop-span-attribute-index-main · [diff](https://github.com/notkadez/motel/commit/e84a3e767786ab2b06d7496903633ff8a9ab8d48)
- **implements:** Two-parent merge of `e936443` (branch `kayden/search-index-repair-main`, entries 1-3) into `fefc531` (branch `kayden/drop-span-attribute-index-main`, entry 4). No patch of its own; first-parent diff `fefc531..e84a3e7` has patch-id `6c1f2af65d…` (entry 1), so the span-index drop already sat on entry 3 and only the beta-66 delta was integrated.
- **solves:** Nothing on its own; it makes the span-index drop a descendant of the index-repair change.
- **candidates:** `effect-upgrade` `span-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-4.

#### 9. Merge drop-span branch into kayden/drop-log-attribute-index-main

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `86b9f47741c6cded6be5b740bf5f0f632e011e14` · 2026-05-18 · Merge remote-tracking branch 'origin/kayden/drop-span-attribute-index-main' into kayden/drop-log-attribute-index-main · [diff](https://github.com/notkadez/motel/commit/86b9f47741c6cded6be5b740bf5f0f632e011e14)
- **implements:** Two-parent merge of `e84a3e7` (branch `kayden/drop-span-attribute-index-main`, entries 1-4) into `288ece9` (branch `kayden/drop-log-attribute-index-main`, entry 5). No patch of its own; first-parent diff `288ece9..86b9f47` has patch-id `6c1f2af65d…` (entry 1).
- **solves:** Nothing on its own; it makes the log-index drop a descendant of the span-index drop, which is the lineage the PR #8 merge then lands.
- **candidates:** `effect-upgrade` `log-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entries 1-5.

#### 10. Merge PR #8 (drop log attribute index) onto the fork mainline

- **diff-id:** `EMPTY` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `9295a9c6c370e9197dff671b4d3db0499f7e2551` · 2026-05-18 · perf(telemetry): drop log attribute lookup index (#8) · [diff](https://github.com/notkadez/motel/commit/9295a9c6c370e9197dff671b4d3db0499f7e2551)
- **implements:** Two-parent PR merge: first parent `e84a3e7` (entries 1-4), second parent `86b9f47` (branch `kayden/drop-log-attribute-index-main`, entry 5). Its tree is identical to the second parent's, `git show` emits no patch, and its first-parent diff `e84a3e7..9295a9c` has patch-id `cd6620aff3…` — exactly entry 5. The subject carries the backported change's message because GitHub labeled the merge after PR #8.
- **solves:** Nothing on its own; it is the integration point where the drop-log-attribute-index change joins the effect-66 + index-repair + drop-span lineage.
- **candidates:** `log-attribute-index` `release-merge`
- **labels:** `merge/upstream-sync`
- **port-risk:** low — no content; port entry 5 directly.

<a id="fork-pepijnsenders"></a>

### pepijnsenders

- fork: https://github.com/PepijnSenders/motel
- created 2026-07-04 · last push 2026-07-04
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `query`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Add decaying live polling to the web trace list and detail pages

- **diff-id:** `a3f87b9c4d` · **area:** `web` · **upstream check:** check (36% of added lines already in upstream tree)
- **commits (1):**
  - `6ad9a6cdf0b5a1c93a0ef73f16104214f5fd70e2` · 2026-07-04 · Live-update the web trace and list pages · [diff](https://github.com/PepijnSenders/motel/commit/6ad9a6cdf0b5a1c93a0ef73f16104214f5fd70e2)
- **implements:** Adds `web/src/useLivePolling.ts`, a hook that calls `useAtomRefresh(atom)` on a decaying `setTimeout` schedule driven by a `fingerprint` number (span count / list length): 1.5s while `pending`/`running` or the fingerprint changed inside `ACTIVE_WINDOW_MS` (30s), 10s while quiet under `STOP_AFTER_MS` (5min), then stopped; it re-arms a stopped loop from a second effect when the fingerprint/signals change, pauses on `document.visibilityState === "hidden"` and refreshes on return, and returns whether it is in the ACTIVE tier. `web/src/pages/TraceDetailPage.tsx` is restructured into `TraceDetailPage` + `WaitingForTrace` (rendered when the atom is `Failure`, showing `Waiting for spans…` instead of `ErrorState`) + a `memo`-wrapped `TraceContent` whose comparator keys on `fingerprint`/`logsFingerprint`/`isLive`, moving the selected-span and tab state inwards; `web/src/pages/TracesPage.tsx` runs the same hook over `tracesAtom`; `web/src/components/shared.tsx` `LiveBadge` gains a `pulse` prop that renders an `animate-bar-pulse` dot (keyframes already in `web/src/styles.css`).
- **solves:** The web UI fetched once on mount, so a trace page opened from a permalink never showed spans exported after load and required a manual reload; a trace opened before its spans were exported rendered "Trace not found" instead of waiting.
- **candidates:** `web-live-polling` `atom-refresh-polling` `live-badge-pulse` `trace-waiting-state` `waterfall-render-memo`
- **labels:** `ui/live-refresh`
- **port-risk:** low — `git apply --check` is clean against upstream `3118621` (v0.2.8); touches `web/src/pages/TraceDetailPage.tsx`, `web/src/pages/TracesPage.tsx`, `web/src/components/shared.tsx`, all of which a divergent web UI rewrite would collide with, and needs `@effect/atom-react`'s `useAtomRefresh` plus the existing `animate-bar-pulse` keyframes.

#### 2. Drop the HTML trace page so /trace/:id serves the SPA

- **diff-id:** `15e4e0fb4e` · **area:** `query` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `25b534908f8f11fb248fe0db3698f041d28b2a90` · 2026-07-04 · Serve the SPA for direct /trace/:traceId loads · [diff](https://github.com/PepijnSenders/motel/commit/25b534908f8f11fb248fe0db3698f041d28b2a90)
- **implements:** Removes the `tracePage` endpoint and the `HtmlText` schema from `src/httpApi.ts`, and from `src/localServer.ts` removes `renderTracePage`, `escapeHtml`, `htmlResponse`, the `handleRaw("tracePage", …)` handler (which called `store.getTrace` + `store.listTraceLogs`) and the `/trace/<trace-id>` line from the `root` index text. `GET /trace/:id` now falls through to the `HttpStaticServer.layer({ root: WEB_DIST_DIR })` static layer, which serves `web/dist` with SPA fallback to `index.html`; the JSON data stays at `/api/traces/:traceId`.
- **solves:** `/trace/:traceId` returned a bare pre-SPA HTML table with no styling or interactivity, shadowing the SPA's trace detail route for exactly the loads that matter most — the TUI's `o` key and CLI-printed permalinks.
- **candidates:** `spa-trace-permalinks` `trace-page-endpoint-removal` `static-spa-fallback` `permalink-routing`
- **labels:** `ui/spa-deeplink`
- **port-risk:** low — `git apply --check` is clean against upstream `3118621` (v0.2.8); only `src/httpApi.ts` and `src/localServer.ts`, and it is safe only because that version already has `HttpStaticServer` SPA fallback — on a branch without the static layer `/trace/:id` would become a plain 404.

<a id="fork-phall1"></a>

### phall1

- fork: https://github.com/phall1/motel
- created 2026-04-22 · last push 2026-06-03
- unique commits vs upstream `3118621`: **7**
- logical changes: **7**
- areas: `deps`, `ingest`, `platform`, `search`, `store`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Return typed HTTP statuses on OTLP ingest failures

- **diff-id:** `77561b3f5b` · **area:** `ingest` · **upstream check:** gap (1% of added lines already in upstream tree)
- **commits (1):**
  - `77a674e6d54b56ed41d4d31fc5623ea8fde1f602` · 2026-04-22 · Return typed HTTP statuses on OTLP ingest errors · [diff](https://github.com/phall1/motel/commit/77a674e6d54b56ed41d4d31fc5623ea8fde1f602)
- **implements:** Adds `src/otlpIngestResponse.ts` with `classifyContentType`, `isJsonParseError`, `classifyIngestError` and `respondOtlpIngest` (plus `src/otlpIngestResponse.test.ts`). `src/localServer.ts`'s `ingestTraces` / `ingestLogs` `handleRaw` branches now call `respondOtlpIngest(request, ingest)` instead of inlining `request.json` + `respondRaw`, so a non-`application/json` `Content-Type` returns 415 with a hint naming `OTEL_EXPORTER_OTLP_TRACES_PROTOCOL=http/json`, a JSON-parse-shaped message returns 400, and everything else stays 500 with `{ error }`.
- **solves:** A caller whose SDK defaults to `application/x-protobuf` previously got an empty 500 indistinguishable from a motel crash; the response now says "wrong protocol, here is the knob" or "your body is not JSON".
- **candidates:** `ingest-status-codes` `otlp-content-type-negotiation` `ingest-error-typing`
- **labels:** `ingest/status-codes`
- **port-risk:** high — the commit is cut from v0.2.5 era `src/localServer.ts` (branch `better-500-errors-on-ingest` is 13 commits behind `3118621`); upstream handlers now go through `parseListParams`/`readOtlpBody`/`respondRaw` and already accept protobuf, so only the 415/400 classification survives and it has to be re-expressed around `readOtlpBody`.

#### 2. Decode OTLP protobuf bodies on ingest

- **diff-id:** `21e783fada` · **area:** `ingest` · **upstream check:** gap (15% of added lines already in upstream tree)
- **commits (1):**
  - `b07e851d707ee0f8b62707dd1b33857a31588375` · 2026-04-23 · Add OTLP protobuf ingest support · [diff](https://github.com/phall1/motel/commit/b07e851d707ee0f8b62707dd1b33857a31588375)
- **implements:** Adds `src/otlpProtobuf.ts` (`decodeTraceProtobuf` / `decodeLogProtobuf` over `@opentelemetry/otlp-transformer`'s generated `root`, using `toObject(..., { bytes: Array, longs: String })` then `normalizeProtobufJson` to turn `traceId`/`spanId`/`parentSpanId` byte arrays into hex and `bytesValue` into base64, i.e. protobuf-JSON shape). `src/localServer.ts` gains `isProtobufContentType` (`application/x-protobuf` | `application/protobuf`) and `otlpRequestBody`, which reads `arrayBuffer` for protobuf and `request.json` otherwise; both ingest handlers use it. Adds the `@opentelemetry/otlp-transformer@0.214.0` dependency and updates README, `skills/motel-debug/SKILL.md`, `src/httpApi.ts` descriptions and `src/instructions.ts`. `src/otlpProtobuf.test.ts` round-trips an encoded trace and log request.
- **solves:** Exporters that default to OTLP/HTTP protobuf (the OTel spec default for the Go/Java/Collector paths) were rejected by the JSON-only ingest endpoint.
- **candidates:** `otlp-protobuf` `otlp-json-normalization`
- **labels:** `ingest/protobuf`
- **Overlap:** [`otlp-protobuf`](#otlp-protobuf) — also implemented in [Actabl](#fork-actabl), [DomiR](#fork-domir), [sms-swe](#fork-sms-swe)
- **port-risk:** high — upstream `main` already ships `src/otlpProtobuf.ts` (`decodeProtobufTraces` / `decodeProtobufLogs`, `bytes: String`) plus `readOtlpBody` in `src/localServer.ts`; this is a parallel implementation of an already-landed capability and only its hex/base64 choice differs, so porting means reconciling two modules rather than applying this one.

#### 3. Support Effect beta 66 service access

- **diff-id:** `6aa1416bae` · **area:** `deps` · **upstream check:** likely-present (51% of added lines already in upstream tree)
- **commits (1):**
  - `a300751b97336a53467877fc6f8737e52eb32a6a` · 2026-05-15 · fix(effect): support beta 66 service access · [diff](https://github.com/phall1/motel/commit/a300751b97336a53467877fc6f8737e52eb32a6a)
- **implements:** Pins `effect`, `@effect/atom-react` and `@effect/opentelemetry` to `4.0.0-beta.66` and `@effect/platform-bun` to `4.0.0-beta.66` in `package.json`, `web/package.json` and `bun.lock` (was `^4.0.0-beta.49` / beta.50, now exact). Mechanically rewrites every `Effect.flatMap(Service.asEffect(), f)` to `Effect.flatMap(Service, f)` across `src/localServer.ts`, `src/cli.ts`, `src/ui/loaders.ts`, `src/ui/aiState.ts`, `src/telemetry.test.ts`, `scripts/bench-*.ts` and the two `*.repro.seed.ts` files.
- **solves:** beta.66 removed `Context.Service#asEffect`, so the pinned beta.66 packages would not typecheck or run until the service references were updated.
- **candidates:** `effect-upgrade` `effect-service-access`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [timothy-taylor](#fork-timothy-taylor)
- **port-risk:** high — upstream `main` is already on `4.0.0-beta.90` and carries zero `.asEffect()` call sites, so this is a version downgrade plus a no-op rewrite, not a port.

#### 4. Support OTel GenAI semconv in AI call queries

- **diff-id:** `fe780b3ff6` · **area:** `store` · **upstream check:** gap (1% of added lines already in upstream tree)
- **commits (1):**
  - `997eb27c66252e37d9a90c9f3e28b94ea5130d5c` · 2026-06-03 · feat(ai-calls): support OTel GenAI semconv alongside Vercel AI SDK · [diff](https://github.com/phall1/motel/commit/997eb27c66252e37d9a90c9f3e28b94ea5130d5c)
- **implements:** Adds `AI_FIELD_KEYS` (ordered candidate attribute keys per normalized field, `ai.*` first then `gen_ai.*` including legacy `gen_ai.usage.prompt_tokens`/`completion_tokens`), `GEN_AI_MARKER_KEYS`, `GEN_AI_OPERATION_KEY`, `GEN_AI_EXECUTE_TOOL` and `GEN_AI_TOOL_NAME_KEY` to `src/domain.ts`. In `src/services/TelemetryStore.ts` it widens the `searchAiCalls` span predicate to `(ai.% span not ai.%.do%) OR (span has a gen_ai marker AND is not an execute_tool child)`, matches `operation`/`sessionId`/`functionId`/`provider`/`model` filters across all candidate keys, resolves summary fields through `firstAttr`/`fNum` over `AI_FIELD_KEYS`, drops the `operation_name LIKE 'ai.%'` gate in `getAiCall` in favour of an `isAiCallSpan` check, counts `execute_tool` children as tool calls (name from `gen_ai.tool.name`), and rewrites `aiCallStats` attribute grouping and token aggregation as a `coalesceAttrSql` COALESCE of correlated `span_attributes` subqueries.
- **solves:** Only Vercel AI SDK spans appeared in `/api/ai/calls`, `/api/ai/stats` and the AI detail view; spans instrumented with OTel GenAI semconv (Logfire, OpenLLMetry, OTel-native SDKs) were invisible and their token/model fields read null.
- **candidates:** `gen-ai-semconv` `ai-call-convention-normalization` `ai-call-detection`
- **labels:** `query/ai-semconv`
- **Overlap:** [`ai-call-detection`](#ai-call-detection) — also implemented in [julianarchila](#fork-julianarchila)
- **port-risk:** high — `src/services/TelemetryStore.ts` is the fork's most-diverged file relative to upstream (which kept `AI_ATTR_MAP` at `main:src/domain.ts:121` and still filters on `operation_name LIKE 'ai.%'`), so this needs a careful re-apply rather than a cherry-pick.

#### 5. Fix clipboard, ID-scoped log lookback and severity fallback

- **diff-id:** `0af84abaa8` · **area:** `platform` · **upstream check:** gap (10% of added lines already in upstream tree)
- **commits (1):**
  - `8614cc21332282e29cd5aaae70d863b3193fc19c` · 2026-06-03 · fix: Linux clipboard, ID-scoped log lookback, severity_number fallback · [diff](https://github.com/phall1/motel/commit/8614cc21332282e29cd5aaae70d863b3193fc19c)
- **implements:** Three independent fixes. (a) `src/ui/format.ts`: `copyToClipboard` walks `CLIPBOARD_BACKENDS` — `wl-copy`, `xclip -selection clipboard`, `xsel --clipboard --input`, `pbcopy`, `clip.exe` — and returns on the first exit 0, collecting per-backend stderr into the thrown error. (b) `src/localServer.ts`: new `parseOptionalLookbackMinutes` returns `undefined` when `lookback` is absent, `traceLogs`/`spanLogs` use it instead of `parseBoundedLookbackMinutes(..., LOG_DEFAULT_LOOKBACK, ...)`, and `listMeta` reports `lookback: "all"` for an unbounded window. (c) `src/otlp.ts`: adds `severityNumber` to `OtlpLogRecord` and `severityTextFromNumber` mapping 1-24 into the spec buckets TRACE/DEBUG/INFO/WARN/ERROR/FATAL; `TelemetryStore` log ingest now uses `record.severityText ?? severityTextFromNumber(record.severityNumber) ?? "INFO"`. Tests in `src/otlp.severity.test.ts`.
- **solves:** `y`/`c` copy failed on Linux, Wayland and WSL because only `pbcopy` was spawned; logs belonging to traces older than 60 minutes were silently dropped by `/api/traces/:id/logs` and `/api/spans/:id/logs`; emitters that send only `severityNumber` all collapsed to INFO.
- **candidates:** `clipboard-cross-platform` `id-scoped-log-lookback` `severity-number-fallback`
- **labels:** `ui/clipboard` `query/log-lookback` `ui/severity-casing`
- **Overlap:** [`log-severity`](#log-severity) — also implemented in [endalk200](#fork-endalk200)
- **port-risk:** medium — `src/ui/format.ts` and `src/otlp.ts` are still near-identical upstream, but the log handlers were refactored into `loadLogsPage(params, filters)` + `parseListParams`, so part (b) needs re-siting while (a) and (c) apply almost verbatim.

#### 6. Add duration filter and sort to span search

- **diff-id:** `b8b589533f` · **area:** `search` · **upstream check:** check (36% of added lines already in upstream tree)
- **commits (1):**
  - `dbe302d29a189e45afa79c918e3d2b001c02020c` · 2026-06-03 · feat(spans): add minDurationMs filter + duration sort to span search · [diff](https://github.com/phall1/motel/commit/dbe302d29a189e45afa79c918e3d2b001c02020c)
- **implements:** Threads `minDurationMs` and `sort: "duration_desc" | "start_desc"` through `searchSpans`: `src/httpApi.ts` (query schema + OpenAPI description), `src/localServer.ts` (parse and pass), `src/mcp.ts` (`motel_search_spans` tool args), `src/motelClient.ts`, `src/services/TraceQueryService.ts` and `SpanSearch` in `src/services/TelemetryStore.ts`. The store appends `s.duration_ms >= ?` and replaces the candidate query's fixed `ORDER BY s.start_time_ms DESC` with `duration_ms DESC, start_time_ms DESC` for `duration_desc`, so the slowest spans survive the `candidateLimit` cap before slicing to `limit`. Covered by a new `src/telemetry.test.ts` case.
- **solves:** Span search was always newest-first, so `GET /api/spans/search` could not answer "the slowest spans in this trace or service" — the top-N cap could discard them entirely.
- **candidates:** `span-duration-search` `span-search-sort` `query-filters`
- **labels:** `query/span-filters`
- **port-risk:** medium — the store predicate/ORDER BY change is small, but upstream now decodes span query params through `src/httpListPolicy.ts` (`parseListParams`, `SPAN_LIST`), a file this commit predates, so the new params and their OpenAPI annotations have to move there.

#### 7. Accept gzip-compressed OTLP bodies

- **diff-id:** `637ac6d17d` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `634e074e370c9c193b7086e202de3a250d4e5397` · 2026-06-03 · feat(ingest): accept gzip-compressed OTLP bodies · [diff](https://github.com/phall1/motel/commit/634e074e370c9c193b7086e202de3a250d4e5397)
- **implements:** In `src/localServer.ts`, adds `isGzipEncoding` (substring `gzip` in `Content-Encoding`) and `decodeOtlpBytes` (protobuf decoder, or `JSON.parse(new TextDecoder().decode(bytes))`), and changes `otlpRequestBody` so a gzip-encoded body is read as `arrayBuffer`, passed through `Bun.gunzipSync`, then decoded per `Content-Type`; the non-gzip path stays `request.json` / direct protobuf.
- **solves:** OTLP exporters and the OTel Collector gzip export bodies by default (Go SDK, Collector `sending_queue` configs), and those requests were rejected as unparseable.
- **candidates:** `gzip-ingest` `otlp-compression` `ingest-content-encoding`
- **labels:** `ingest/gzip`
- **Overlap:** [`ingest-http-body`](#ingest-http-body) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [femitubosun](#fork-femitubosun)
- **port-risk:** high — it is written against the fork's own `otlpRequestBody`/`decodeOtlpBytes` from entry 2; upstream's equivalent seam is `readOtlpBody` in `src/localServer.ts` (which has no `Content-Encoding` handling at all), so the change must be re-shaped around that function.

<a id="fork-sms-swe"></a>

### sms-swe

- fork: https://github.com/sms-swe/motel
- created 2026-04-24 · last push 2026-04-24
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `ingest`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Accept OTLP protobuf bodies on the ingest endpoints

- **diff-id:** `21e783fada` · **area:** `ingest` · **upstream check:** gap (15% of added lines already in upstream tree)
- **commits (1):**
  - `06663d3955adad5e28758a9bd8f37ffdcbc46386` · 2026-04-23 · Add OTLP protobuf ingest support · [diff](https://github.com/sms-swe/motel/commit/06663d3955adad5e28758a9bd8f37ffdcbc46386)
- **implements:** Adds `src/otlpProtobuf.ts` exporting `decodeTraceProtobuf` / `decodeLogProtobuf`, which run the generated `ExportTraceServiceRequest` / `ExportLogsServiceRequest` descriptors from `@opentelemetry/otlp-transformer/build/esm/generated/root.js` through `decode` + `toObject({ bytes: Array, longs: String })`, then pass the result through a recursive `normalizeProtobufJson` that hex-encodes `traceId`/`spanId`/`parentSpanId` byte arrays and base64-encodes `bytesValue` arrays into protobuf-JSON shape. `src/localServer.ts` gains `isProtobufContentType` (matches `application/x-protobuf` and `application/protobuf`, ignoring parameters/case), an `OtlpHttpRequest` type and `otlpRequestBody()`, and the `ingestTraces` / `ingestLogs` `handleRaw` handlers now call `otlpRequestBody(request, decodeTrace|LogProtobuf)` instead of `request.json`. Pins `@opentelemetry/otlp-transformer` at `0.214.0` in `package.json`/`bun.lock`, updates the OpenAPI descriptions in `src/httpApi.ts`, and documents the second content type in `README.md`, `src/instructions.ts` and `skills/motel-debug/SKILL.md`. `src/otlpProtobuf.test.ts` encodes a trace and a log request with the generated encoders and asserts hex ids, string longs and base64 `bytesValue`.
- **solves:** OTLP/HTTP exporters that emit `Content-Type: application/x-protobuf` (the default for several OTel SDK HTTP exporters) were fed through `request.json` and failed to ingest on `/v1/traces` and `/v1/logs`; the endpoint now dispatches on content type and accepts both protobuf-JSON and binary protobuf.
- **candidates:** `otlp-protobuf` `content-type-dispatch` `otlp-json-normalization`
- **labels:** `ingest/protobuf`
- **Overlap:** [`otlp-protobuf`](#otlp-protobuf) — also implemented in [Actabl](#fork-actabl), [DomiR](#fork-domir), [phall1](#fork-phall1)
- **port-risk:** medium — rewrites the ingest handlers in `src/localServer.ts` and adds a hard-pinned `@opentelemetry/otlp-transformer` dep in `package.json`/`bun.lock`, and upstream `3118621` already ships this capability as `decodeProtobufTraces`/`decodeProtobufLogs` + `readOtlpBody` (landed in `d449ac3`), so a port would replace that implementation rather than add to it.

<a id="fork-stephanschubert"></a>

### stephanschubert

- fork: https://github.com/stephanschubert/motel
- created 2026-07-14 · last push 2026-07-14
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service

- **diff-id:** `599a0df2f7` · **area:** `tui` · **upstream check:** likely-present (75% of added lines already in upstream tree)
- **commits (1):**
  - `aedc8ee644dca0a65f87aa3077017469fb14e9a9` · 2026-07-14 · Let explicit MOTEL_OTEL_SERVICE_NAME override the remembered TUI service · [diff](https://github.com/stephanschubert/motel/commit/aedc8ee644dca0a65f87aa3077017469fb14e9a9)
- **implements:** Adds `explicitServiceName` to `src/config.ts` (`process.env.MOTEL_OTEL_SERVICE_NAME?.trim() || null`, `null` for unset or blank) and reuses it for `config.otel.serviceName`, so the default `"motel-otel-tui"` only fills in afterwards. `src/ui/atoms.ts` reorders the `selectedTraceServiceAtom` initializer from `readLastService() ?? config.otel.serviceName` to `explicitServiceName ?? readLastService() ?? config.otel.serviceName`. `AGENTS.md` documents the new precedence in the `MOTEL_OTEL_SERVICE_NAME` env-var line.
- **solves:** Closes the gap where `last-service.txt` written by `readLastService()`/`writeLastService()` overrode a service the user named explicitly on the command line for that run, so `MOTEL_OTEL_SERVICE_NAME=foo bun run dev` opened on whatever service was last browsed.
- **candidates:** `explicit-service-name-precedence` `tui-service-selection` `env-override` `last-service-persistence`
- **labels:** `ui/service-selection`
- **Overlap:** [`tui`](#tui) — also implemented in [tim-smart](#fork-tim-smart)
- **port-risk:** low — self-contained in `src/config.ts` and `src/ui/atoms.ts` (plus one AGENTS.md line), but ALREADY UPSTREAM: `yriveiro/motel` @ `3118621` carries the identical mechanism from upstream commit `210a301` ("fix(tui): prioritize an explicitly requested service"), which also adds `src/ui/serviceSelection.test.ts`; this fork commit (2026-07-14, based on the fork's `Release 0.2.6` parent `c49ab0f`) predates it and differs only in comment wording and in having no regression tests. Nothing left to port.

<a id="fork-tim-smart"></a>

### tim-smart

- fork: https://github.com/tim-smart/motel
- created 2026-04-20 · last push 2026-04-23
- unique commits vs upstream `3118621`: **7**
- logical changes: **7**
- areas: `ingest`, `platform`, `query`, `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Recreate the ingest RPC client per acquisition via RcRef

- **diff-id:** `57b1ef4cae` · **area:** `ingest` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `ad53592429936f2faa53e1e165d355c8ebaa6475` · 2026-04-20 · fix ingest client scoping · [diff](https://github.com/tim-smart/motel/commit/ad53592429936f2faa53e1e165d355c8ebaa6475)
- **implements:** Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts` to wrap `RpcClient.make(IngestRpcs)` in `RcRef.make({ acquire, idleTimeToLive: Duration.minutes(5) })`, where acquire does `Layer.build(WorkerProtocol)` (BunWorker running `telemetryWorker.ts` over msgpack RPC) and provides that context to the client; `ingestTraces`/`ingestLogs` go through `RcRef.get(...)` + `Effect.scoped` instead of the old `Effect.cached` client created via `Effect.provide(WorkerProtocol)`. The same commit drops `Effect.fn("DaemonManager.*")()` wrappers in `src/daemon.ts` for `Effect.tryPromise(...).pipe(Effect.withSpan(...))`, adds `prettier` + `.prettierrc.json` (`semi: false`, `useTabs: true`), gitignores `.direnv`, and bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from 4.0.0-beta.49 to 4.0.0-beta.52.
- **solves:** The cached client outlived the worker scope: the layer supplied by `Effect.provide(WorkerProtocol)` inside `Effect.cached` was finalized once the first acquisition completed, so a later ingest call held a client whose worker was gone. RcRef keeps the worker alive across calls and releases it after 5 idle minutes.
- **candidates:** `ingest-rpc-client` `async-ingest-worker` `effect-beta-52` `prettier-tooling` `daemon-span-naming`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj)
- **port-risk:** medium — collides in `src/services/AsyncIngest.ts` and `src/daemon.ts`, and the bundled effect beta.49→beta.52 bump in `package.json`/`bun.lock` conflicts with any other dependency work.

#### 2. Hold the ingest worker client in one scoped fiber

- **diff-id:** `5e783175fc` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `40973ff29355c5efd84d3261ad8d20ea2576ef23` · 2026-04-20 · just use a fiber · [diff](https://github.com/tim-smart/motel/commit/40973ff29355c5efd84d3261ad8d20ea2576ef23)
- **implements:** In `src/services/AsyncIngest.ts`, replaces the `RcRef`/`Duration` machinery from the previous commit with `Effect.forkScoped({ startImmediately: true })` over the `Layer.build(WorkerProtocol)` + `RpcClient.make(IngestRpcs)` body, and serves each request through `Fiber.join(client).pipe(Effect.flatMap(f))`. The worker protocol and client are now built exactly once, on layer construction, and torn down with the layer scope.
- **solves:** Removes the lazy-acquire plus idle-TTL bookkeeping and the 5-minute stall/rebuild window; the daemon pays one worker spawn at startup and every ingest reuses the same live client fiber.
- **candidates:** `ingest-rpc-client` `async-ingest-worker` `scoped-fiber`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [UsefulSoftwareCo](#fork-usefulsoftwareco), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj)
- **port-risk:** low — self-contained rewrite of one `Layer.effect` body in `src/services/AsyncIngest.ts`; supersedes entry 1's RcRef approach, so port only the final shape.

#### 3. Serve CORS headers from the local HTTP server

- **diff-id:** `882c2b2e22` · **area:** `query` · **upstream check:** gap (19% of added lines already in upstream tree)
- **commits (1):**
  - `f7ceb6aac160423e6e946bd4db320352ff20dac5` · 2026-04-22 · enable cors for api · [diff](https://github.com/tim-smart/motel/commit/f7ceb6aac160423e6e946bd4db320352ff20dac5)
- **implements:** Adds `HttpRouter.cors({})` as a `Layer.provide` on `Layer.mergeAll(ApiLayer, StaticLayer, RegistryLayer)` inside `ServerLive` in `src/localServer.ts`, so every `/api/*`, `/v1/*` and static response passes through Effect's CORS middleware. The same commit removes the `{ middleware: HttpMiddleware.tracer }` argument from `HttpRouter.serve` and reformats the rest of the 953-line file with the new prettier config (tabs, wrapped argument lists, no other semantic edits in this file).
- **solves:** Lets the browser UI and any other origin call `http://127.0.0.1:27686/api/*` directly instead of through a dev proxy, and answers preflight requests. Side effect to note: `HttpMiddleware.tracer` is no longer installed by `HttpRouter.serve` here (the doc comment above `ServerLive` still claims it is), so per-request OTel spans for HTTP handlers stop.
- **candidates:** `cors` `http-server-middleware` `router-tracer` `local-server`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](#http-api-surface) — also implemented in [hynj](#fork-hynj)
- **port-risk:** medium — `src/localServer.ts` is the file every other HTTP-API change touches; the substantive change is one line, so it can be cherry-picked onto a different `ServerLive` body, but the dropped tracer middleware should be re-evaluated rather than copied.

#### 4. Reformat the whole repo with prettier

- **diff-id:** `5da100d0bf` · **area:** `platform` · **upstream check:** check (32% of added lines already in upstream tree)
- **commits (1):**
  - `6212f7d9b7bb157d61cb752c186a5c3048c52cf8` · 2026-04-22 · prettier · [diff](https://github.com/tim-smart/motel/commit/6212f7d9b7bb157d61cb752c186a5c3048c52cf8)
- **implements:** Repo-wide `prettier --write` run (config added in entry 1: `semi: false`, `useTabs: true`) over 67 files — `src/App.tsx`, `src/cli.ts`, `src/domain.ts`, `src/httpApi.ts`, `src/mcp.ts`, `src/motelClient.ts`, `src/services/TelemetryStore.ts` (3736 changed lines), `src/services/TraceQueryService.ts`, `src/services/LogQueryService.ts`, `src/telemetry.test.ts`, the `src/ui/*` tree including `useKeyboardNav.ts`, `Waterfall.tsx`, `waterfallNav.ts` and its tests, and the `src/storybook/fixtures/*` files. Spacing and line wrapping only; the diffs are tab re-indents and argument-list wrapping, no logic changes.
- **solves:** Puts the tree under one mechanical format so later feature diffs in this branch (and future ports) stop carrying formatting noise; it also makes the preceding and following commits readable, since they were written against the new style.
- **candidates:** `prettier-formatting` `code-style` `repo-wide-churn`
- **labels:** `tooling/formatting`
- **port-risk:** high — touches essentially every source file in `src/`, so it collides with any other port and should only be applied as the last step (or skipped and re-run locally with `prettier --write`).

#### 5. Select the first service that actually has traces

- **diff-id:** `acb4ae0659` · **area:** `tui` · **upstream check:** gap (15% of added lines already in upstream tree)
- **commits (1):**
  - `32476c590aad59465da6acdb47ff5d6eee6b0658` · 2026-04-22 · switch to first service with data · [diff](https://github.com/tim-smart/motel/commit/32476c590aad59465da6acdb47ff5d6eee6b0658)
- **implements:** Rewrites the load effect in `src/ui/app/useTraceScreenData.ts` as an `Effect.gen` program run through `Effect.runCallback`: it unions the selected service with `loadTraceServices()`, queries `loadTraceSummariesForService` for each with `Effect.orElseSucceed(() => [])`, sets `setSelectedTraceService(service)` for the first service returning rows, and repeats on `Schedule.spaced("3 seconds")` while `while: (hasData) => !hasData`, surfacing failures via `Cause.prettyErrors` in `catchCause`. `resolveEffectiveService` now falls back to `services[0] ?? config.otel.serviceName` (the helper is left unused). The commit also converts `Effect.fn("motel/TelemetryStore.listServices")()`, `Effect.fn("motel/TraceQueryService.listServices")()` and `MotelClientLive`'s `get` to `Effect.gen(...).pipe(Effect.withSpan(...))` / `Effect.fnUntraced`, drops the now-unused `Layer` import from `web/src/api.ts`, and bumps the `web` workspace to effect/beta.52.
- **solves:** An empty selection no longer lands on a service with no rows — the TUI polls every known service and settles on the first one with data, which fixes the "blank trace list until you switch services" case on a fresh database or a multi-service machine.
- **candidates:** `service-auto-select` `tui-data-loading` `poll-until-data` `effect-observability-api`
- **labels:** `ui/service-selection`
- **Overlap:** [`tui`](#tui) — also implemented in [stephanschubert](#fork-stephanschubert)
- **port-risk:** medium — the polling loop is in `src/ui/app/useTraceScreenData.ts` next to the atom wiring, and the same commit also edits `src/services/TelemetryStore.ts`, `src/services/TraceQueryService.ts`, `src/motelClient.ts` and `web/src/api.ts`; the web package bump to beta.52 is entangled with it.

#### 6. Resolve services once in the HTTP API group builder

- **diff-id:** `1476023fa4` · **area:** `query` · **upstream check:** check (37% of added lines already in upstream tree)
- **commits (1):**
  - `535f4e7e30f58f1acd1121ffa834f2113d0cefac` · 2026-04-22 · wip · [diff](https://github.com/tim-smart/motel/commit/535f4e7e30f58f1acd1121ffa834f2113d0cefac)
- **implements:** Changes `TelemetryGroupLive` in `src/localServer.ts` from `(handlers) => handlers.handleRaw(...)` to `Effect.fn(function* (handlers) { const ingest = yield* AsyncIngest; const store = yield* TelemetryStore; const logQuery = yield* LogQueryService; const traceQuery = yield* TraceQueryService; ... })`, hoisting one service instance per handler instead of `X.asEffect()` inside every request. All handlers lose their `respondJson`/`respondRaw` wrappers in favor of the hoisted bindings, `loadLogsPage`/`handleLogSearch` move inside the builder closure, and `withStore`/`withTraceQuery`/`withLogQuery` are left commented out. The `doc` handler swaps try/catch for `Effect.tryPromise(...).pipe(Effect.match(...))`.
- **solves:** Removes a service lookup and an extra effect wrapper per request, and shrinks each handler body so the whole route table reads as one chain; it is the intermediate step that makes the typed-handler rewrite in entry 7 possible.
- **candidates:** `http-api-handlers` `service-hoisting` `local-server`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](#http-api-surface) — also implemented in [hynj](#fork-hynj)
- **port-risk:** medium — one file (`src/localServer.ts`) but it rewrites every handler body, so it conflicts with any other `localServer.ts` port; note the leftover commented-out helper block that entry 7 deletes.

#### 7. Decode query params and errors through HttpApi schemas

- **diff-id:** `ef8420e85b` · **area:** `query` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `3f2f13e4b4ac0cb3cf51c9fc7233929717743fb9` · 2026-04-23 · cleanup · [diff](https://github.com/tim-smart/motel/commit/3f2f13e4b4ac0cb3cf51c9fc7233929717743fb9)
- **implements:** Moves the hand-rolled HTTP decoding out of `src/localServer.ts` and into `src/httpApi.ts` schemas: `Cursor` union + `CursorFromBase64` (`Schema.StringFromBase64Url` → `fromJsonString`), `Meta.nextCursor` typed as that cursor, `LookbackDuration` (`TemplateLiteral` of number + `s|m|h|d` decoded to `Schema.Duration` with a 1s–1d clamp, default `60m`), `TraceLimitParam`/`LogLimitParam`/`SpanLimitParam` with `withDecodingDefault(20|100|100)`, and a `NotFoundError` `Schema.ErrorClass` carrying `httpApiStatus: 404` added to the error unions of the trace/span/doc/tracePage endpoints. Handlers switch from `handleRaw` + `jsonResponse`/`notFoundResponse` to `handle` with typed `query`/`params`, `Duration.toMinutes(lookback)` for lookback minutes, `new NotFoundError({ error }).asEffect()` for misses, `Effect.orDie` for store errors, and `decodeAttributeFilters` reading `HttpServerRequest.toURL` for the still-unmodelled `attr.*` params; `respondJson`/`respondRaw`/`parseLimit`/`parseBoundedLimit`/`parseLookbackMinutes`/`encodeCursor`/`decodeCursor` and the `TRACE_*`/`LOG_*`/`SPAN_*` constants are deleted.
- **solves:** One source of truth for limits, lookbacks and cursors — bounds and defaults are now enforced by the schema that also produces `/openapi.json`, cursors round-trip as typed objects, and 404s are a declared error type instead of a hand-built JSON body. Caveat when porting: the limit checks are written `Schema.isBetween({ maximum: 1, minimum: 100 })` (and `{ maximum: 1, minimum: 500 }`), i.e. min and max swapped, which Effect's `isBetween` reads as `value >= minimum && value <= maximum`; explicit `?limit=` values then always fail decoding, so the fix is to swap the two keys.
- **candidates:** `http-api-schema` `cursor-codec` `lookback-duration` `limit-bounds` `not-found-error` `openapi`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](#http-api-surface) — also implemented in [hynj](#fork-hynj)
- **port-risk:** high — rewrites `src/httpApi.ts` schemas and every handler in `src/localServer.ts`, so it collides with any param, response-shape or error-handling work, and the swapped `isBetween` bounds must be corrected rather than copied.

<a id="fork-timothy-taylor"></a>

### timothy-taylor

- fork: https://github.com/timothy-taylor/motel
- created 2026-10-19 · last push 2026-11-12
- unique commits vs upstream `3118621`: **2**
- logical changes: **2**
- areas: `deps`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface

- **diff-id:** `13cfe52a6a` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `fd73df118807a8162bf3ceeaf44069954c021c46` · 2026-10-05 · chore(deps): update effect to 4.0.1 · [diff](https://github.com/timothy-taylor/motel/commit/fd73df118807a8162bf3ceeaf44069954c021c46)
- **implements:** Bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.0-beta.90` to `4.0.1` in `package.json` and `web/package.json`, then rewrites every `effect/unstable/*` import to the promoted stable path (`effect/unstable/httpapi` → `effect/http-api`, `effect/unstable/http/*` → `effect/http/*`, `effect/unstable/rpc/*` → `effect/rpc/*`, `effect/unstable/workers/WorkerError` → `effect/workers/WorkerError`, `effect/unstable/reactivity` → `effect/reactivity`, `effect/unstable/ai` → `effect/ai`). Renames `Schema.TaggedErrorClass` to `Schema.TaggedError` in `src/services/ingestRpc.ts` and `src/services/queryRpc.ts`, drops the now-deleted `RpcSerialization.layerMsgPack` provider from `src/services/AsyncIngest.ts`, `src/services/TelemetryQuery.ts`, `src/services/telemetryWorker.ts` and `src/services/telemetryQueryWorker.ts`, and adds `src/services/rpcSchema.ts` exporting a pass-through `StructuredClone` schema (`Schema.declare(..., { toCodecJson: () => undefined })`) that replaces `Schema.Unknown` in both RPC groups so the JSON codec no longer rejects `Date`/`undefined`/non-finite values crossing the worker boundary. `src/mcp.ts` gains an explicit `protocols` list (`v2025_11_25` … `v2024_11_05`) for `McpServer.layerStdio` and switches pretty logs to stderr via `Logger.LogToStderr` instead of `Logger.consolePretty({ stderr: true })`; `Scope.Scope` becomes `Scope.Closeable` in the `QueryClientEntry` type.
- **solves:** Upstream v0.2.8 is pinned to a pre-release Effect beta, so the codebase is stuck on `effect/unstable/*` paths that the stable 4.x line renames or removes. This lands the whole tree on published `4.0.1`, including the two real behavioural fixes the beta hid: worker RPC values containing `Date`/`undefined` now pass through the JSON codec intact via `StructuredClone`, and MCP stdio advertises explicit protocol versions.
- **candidates:** `effect-upgrade` `effect-stable-import-paths` `rpc-json-codec` `worker-rpc-serialization` `mcp-stdio-protocols` `tagged-error-rename`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1)
- **port-risk:** medium — touches the shared seams `src/httpApi.ts`, `src/localServer.ts`, `src/mcp.ts`, `src/services/{ingestRpc,queryRpc,AsyncIngest,TelemetryQuery,telemetryWorker,telemetryQueryWorker}.ts`, `src/ui/{atoms,aiState}.ts`, `web/src/api.ts` and the three `web/src/pages/*.tsx` imports, so any local edit to those files collides; the commit applies cleanly onto upstream `3118621` otherwise.

#### 2. Bump Effect 4.0.1 to 4.0.5

- **diff-id:** `ba7db6d08d` · **area:** `deps` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `8949aa0f690b90a5cb3d93d157ac9c7853786830` · 2026-10-19 · chore(deps): bump effect to 4.0.5 · [diff](https://github.com/timothy-taylor/motel/commit/8949aa0f690b90a5cb3d93d157ac9c7853786830)
- **implements:** Version-only bump of `effect`, `@effect/atom-react`, `@effect/opentelemetry` and `@effect/platform-bun` from `4.0.1` to `4.0.5` across `package.json`, `web/package.json` and `bun.lock`; the lockfile also drags `@effect/platform-node-shared` to `4.0.5` and `@types/ws` to `8.18.2`. No source file changes — no import paths, schemas or runtime layers are touched.
- **solves:** Picks up four patch releases of the stable 4.x line past the migration landing point, and widens the `@effect/atom-react` scheduler peer range to `<0.29.0`, which unblocks `scheduler ^0.27.0` without a peer warning.
- **candidates:** `effect-upgrade` `dependency-bump` `lockfile-refresh`
- **labels:** `deps/effect-upgrade`
- **Overlap:** [`effect-upgrade`](#effect-upgrade) — also implemented in [aryasaatvik](#fork-aryasaatvik), [fbehrens](#fork-fbehrens), [jyecusch](#fork-jyecusch), [maxandron](#fork-maxandron), [meeladdawood](#fork-meeladdawood), [notkadez](#fork-notkadez), [phall1](#fork-phall1)
- **port-risk:** low — self-contained to `package.json`, `web/package.json` and `bun.lock`; depends on entry 1 having landed first, otherwise the lockfile and the `effect/unstable/*` imports disagree.

<a id="fork-usefulsoftwareco"></a>

### usefulsoftwareco

- fork: https://github.com/UsefulSoftwareCo/motel
- created 2026-06-12 · last push 2026-11-12
- unique commits vs upstream `3118621`: **35**
- logical changes: **26**
- areas: `ingest`, `platform`, `query`, `release`, `store`, `tests`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

#### 1. Deep-copy query worker results; republish as @executor-js/motel

- **diff-id:** `ecc8fa05bf` · **area:** `query` · **upstream check:** likely-present (58% of added lines already in upstream tree)
- **commits (1):**
  - `5ae4219af4aa34e91e274f9e4be99a6b20bda3ce` · 2026-06-11 · Fix trace/span detail endpoints 500ing; republish as @executor-js/motel · [diff](https://github.com/UsefulSoftwareCo/motel/commit/5ae4219af4aa34e91e274f9e4be99a6b20bda3ce)
- **implements:** Adds `unshare`, a recursive deep-copy that rebuilds objects and `Date` instances, in `src/services/telemetryQueryWorker.ts` and wires it as `Effect.map(unshare)` before every RPC result leaves the query worker. `package.json` is renamed to `@executor-js/motel` 0.2.5-executor.1 with the fork's repository, homepage and bugs URLs.
- **solves:** `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` page answered 500 "Expected JSON value" because the RPC success channel is `Schema.Unknown` and its wire guard rejects object graphs that visit the same span/event object twice.
- **candidates:** `query-worker-rpc` `shared-object-wire-guard` `fork-package-rename`
- **labels:** `query/shared-objects` `release/identity`
- **Overlap:** [`worker-rpc-codec`](#worker-rpc-codec) — also implemented in [aryasaatvik](#fork-aryasaatvik)
- **port-risk:** low — touches only `src/services/telemetryQueryWorker.ts` plus the `package.json` name/version block.

#### 2. Fix detail endpoints failing on shared span objects

- **diff-id:** `b6db86f3f8` · **area:** `query` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `f9ffa66f1af72e4f90e8756999f1663363d7827f` · 2026-06-11 · Fix trace/span detail endpoints failing on shared span objects · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f9ffa66f1af72e4f90e8756999f1663363d7827f)
- **implements:** Adds a recursive `unshare` copier in `src/services/telemetryQueryWorker.ts` and pipes every `QueryRpcs` success value through `Effect.map(unshare)`; it rebuilds arrays, plain objects and `Date` instances (`new Date(getTime())`) so no object is referenced twice in the result graph.
- **solves:** The RPC success channel is `Schema.Unknown`, whose wire guard (`SchemaAST isJson`) rejects graphs that visit the same object twice; `getTrace`/`getSpan` share span and event objects across the tree, so `/api/traces/{id}`, `/api/spans/{id}`, `/api/spans/search` and the `/trace/{id}` web page returned 500 "Expected JSON value".
- **candidates:** `query-worker` `shared-object-serialization` `span-detail-endpoints`
- **labels:** `query/shared-objects`
- **port-risk:** low — self-contained to `src/services/telemetryQueryWorker.ts`; a plain `JSON.stringify` round-trip would break `httpListPolicy` pagination, which calls `getTime()` on summaries' `startedAt`.

#### 3. Merge upstream Motel 0.2.8 into the fork

- **diff-id:** `4616222642` · **area:** `release` · **upstream check:** likely-present (94% of added lines already in upstream tree)
- **commits (1):**
  - `f1789ad24b16604d8556f71c85bac34617db4951` · 2026-09-23 · Update the fork to Motel 0.2.8 · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f1789ad24b16604d8556f71c85bac34617db4951)
- **implements:** Merge of upstream `3118621` (v0.2.8) whose combined diff carries the upstream delta into the fork: new `src/otlpProtobuf.ts` and `readOtlpBody` in `src/localServer.ts` for `application/x-protobuf` exports, `normalizeOtlpBinaryId` in `src/otlp.ts` applied on ingest in `src/services/TelemetryStore.ts`, a `COLLATE NOCASE` severity index, `config.explicitServiceName`, `MOTEL_VERSION` read from `package.json`, `.github/workflows/ci.yml`, `scripts/validate-release.ts`, and the `TelemetryStoreReadonly` service tag replacing `.asEffect()` in `src/ui/loaders.ts` and `src/localServer.ts`. Version becomes `0.2.8-executor.1`.
- **solves:** The fork was pinned to 0.2.5 and could not ingest protobuf OTLP or run the 0.2.6–0.2.8 test/CI/Effect-service API changes; this brings the fork level with the last upstream release before the workerd work starts.
- **candidates:** `upstream-sync` `otlp-protobuf` `effect-service-reference` `release-validation` `binary-id-normalization`
- **labels:** `merge/upstream-sync`
- **port-risk:** high — rewrites `package.json`, `bun.lock`, `src/services/TelemetryStore.ts`, `src/localServer.ts` and `src/otlp.ts`; anything already ported from upstream collides.

#### 4. Run the collector on workerd behind a Durable Object

- **diff-id:** `ba52e3bad1` · **area:** `platform` · **upstream check:** check (45% of added lines already in upstream tree)
- **commits (2):**
  - `173a24d1029e5a36c3698d654b2b20ab0e7e5a84` · 2026-09-23 · Run the Motel collector on workerd · [diff](https://github.com/UsefulSoftwareCo/motel/commit/173a24d1029e5a36c3698d654b2b20ab0e7e5a84)
  - `1023fa0334596582aed7f8671f506b6cdce2b8bc` · 2026-09-23 · Merge pull request #1 from UsefulSoftwareCo/workerd-runtime · [diff](https://github.com/UsefulSoftwareCo/motel/commit/1023fa0334596582aed7f8671f506b6cdce2b8bc)
- **implements:** Moves the typed HTTP API out of `src/localServer.ts` into a runtime-neutral `src/httpServer.ts` (`motelApi({ health, docs })`), introduces the `TelemetryDatabase` interface with `src/services/TelemetryStoreBun.ts` and `src/services/TelemetryStoreWorkerd.ts` adapters, and adds `src/workerd.ts` with a `MotelCollector` Durable Object that serves the same routes over workerd SQLite with a durable alarm for retention. Ships `workerd/motel.capnp`, `scripts/build-workerd.ts` (esbuild bundle of `motel:documents`), `src/otlpSchema.ts` ingest schemas, `src/statePaths.ts`, `src/workerd.integration.test.ts`, and raises the HTTP list lookback ceiling to 7 days in `src/httpListPolicy.ts`. The merge `1023fa0` is PR #1 `workerd-runtime`, which additionally carries entries 2 and 4.
- **solves:** Motel could only run as a Bun process with a native SQLite handle; this makes the collector deployable on workerd/Cloudflare with one Durable Object as the single writer.
- **candidates:** `workerd-runtime` `durable-object-sqlite` `http-api-extraction` `sqlite-adapter` `workerd-build`
- **labels:** `platform/workerd`
- **port-risk:** high — splits `src/localServer.ts` and `src/services/TelemetryStore.ts` across new adapter files and rewrites `package.json` scripts plus `bun.lock`.

#### 5. Build web and workerd assets before running tests

- **diff-id:** `a5f4bc7bbe` · **area:** `tests` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `03276c40113d0fdec7fe9933d5bc601eabc1a17d` · 2026-09-23 · Build collector assets before running tests · [diff](https://github.com/UsefulSoftwareCo/motel/commit/03276c40113d0fdec7fe9933d5bc601eabc1a17d)
- **implements:** Changes `package.json` `test` to `bun run web:build && bun run workerd:build && bun test` and `workerd:test` to build both assets first, and removes the separate "Build web" step from `.github/workflows/ci.yml`. `src/httpListPolicy.test.ts` is updated to the 7-day lookback with a new `lookback=6d` case.
- **solves:** The workerd integration and bounds tests read `dist/workerd/motel.mjs` and `web/dist`, so a plain `bun test` failed on a clean checkout.
- **candidates:** `test-build-pipeline` `workerd-build` `ci-workflow`
- **labels:** `platform/workerd` `test/coverage`
- **port-risk:** low — self-contained in `package.json` scripts, `ci.yml` and one test file.

#### 6. Keep collector workers alive after request cancellation

- **diff-id:** `39f38aa17b` · **area:** `ingest` · **upstream check:** gap (29% of added lines already in upstream tree)
- **commits (2):**
  - `edca7f8dd4af18e70d95b81d0e0f4e9c1d208eab` · 2026-09-24 · Keep collector workers alive after request cancellation · [diff](https://github.com/UsefulSoftwareCo/motel/commit/edca7f8dd4af18e70d95b81d0e0f4e9c1d208eab)
  - `d100750a6b14661875886e9723c04ae0c49fe8bb` · 2026-09-28 · Merge pull request #2 from UsefulSoftwareCo/fix/ingest-cancellation · [diff](https://github.com/UsefulSoftwareCo/motel/commit/d100750a6b14661875886e9723c04ae0c49fe8bb)
- **implements:** Replaces `Effect.onError` with `Effect.tapError` in `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`, closing the client scope and invalidating the cached client only when the error is an `RpcClientError` or `WorkerError`; request cancellation and payload errors no longer tear down the shared worker. Merge `d100750` is PR #2 `fix/ingest-cancellation`.
- **solves:** A cancelled or invalid ingest request (client disconnect, malformed export) killed the ingest/query worker for every later request, so one bad caller could stall the collector until it respawned.
- **candidates:** `ingest-cancellation` `worker-rpc-client` `scope-invalidation`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** medium — `src/services/AsyncIngestBun.ts` and `src/services/TelemetryQuery.ts`; both were introduced by the workerd refactor, so it lands on top of entry 3.

#### 7. Verify cancelled ingestion preserves concurrent writes

- **diff-id:** `39fef0a8fb` · **area:** `tests` · **upstream check:** gap (11% of added lines already in upstream tree)
- **commits (1):**
  - `6e30aee60a9407b7b4ad016eba4cac7142bcc34b` · 2026-09-24 · Verify cancelled ingestion preserves concurrent writes · [diff](https://github.com/UsefulSoftwareCo/motel/commit/6e30aee60a9407b7b4ad016eba4cac7142bcc34b)
- **implements:** Adds `src/fixtures/collector.ts`, a `BunRuntime.runMain` process that mounts `ServerLive`, prints `{"port":…}` from the `TcpAddress` and then never exits, plus `src/ingest-cancellation.integration.test.ts`, which spawns it, takes `BEGIN IMMEDIATE` on the SQLite file from the test process, aborts one `/v1/traces` POST with an `AbortController`, releases the lock and asserts two concurrent and one later POST each store their span.
- **solves:** Pins that a cancelled request does not kill the shared ingest worker or block other callers' writes, and leaves a reusable real-collector fixture for transport integration tests.
- **candidates:** `ingest-cancellation` `collector-fixtures` `concurrent-writes`
- **labels:** `test/coverage` `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](#async-ingest-worker) — also implemented in [Actabl](#fork-actabl), [aryasaatvik](#fork-aryasaatvik), [chiefnoah](#fork-chiefnoah), [hynj](#fork-hynj), [tim-smart](#fork-tim-smart)
- **port-risk:** low — two new files; needs `ServerLive`/`localServer.ts` as it exists in the fork.

#### 8. Bound collector memory, ingest queue and stored spans

- **diff-id:** `c0f8eae19a` · **area:** `ingest` · **upstream check:** gap (13% of added lines already in upstream tree)
- **commits (2):**
  - `89fbfd3e2d6f4fcee1df040cad036eca2ec42782` · 2026-09-27 · Bound the workerd collector's memory, ingest queue and stored spans · [diff](https://github.com/UsefulSoftwareCo/motel/commit/89fbfd3e2d6f4fcee1df040cad036eca2ec42782)
  - `e59404f080bcfdeef80cdf5ec2f10f106af85b25` · 2026-09-28 · Merge pull request #5 from UsefulSoftwareCo/fix/bounded-collector-memory · [diff](https://github.com/UsefulSoftwareCo/motel/commit/e59404f080bcfdeef80cdf5ec2f10f106af85b25)
- **implements:** Adds `MOTEL_OTEL_MAX_SPANS`, `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS`, `MOTEL_OTEL_MAX_PENDING_INGEST` and `MOTEL_OTEL_MAX_INGEST_BYTES` to `src/config.ts`; rewrites the retention pass (`cleanupExpired`) in `src/services/TelemetryStore.ts` to loop bounded delete batches inside a time budget until the age, span-count and size targets all hold; and in `src/workerd.ts` builds the router once per actor, tracks `pending`, reads undeclared bodies through `boundedText`, answers 429 with `Retry-After` / 413, and exposes `GET /api/ingest`. Merge `e59404f` is PR #5 `fix/bounded-collector-memory`, which also carries entry 7.
- **solves:** The workerd collector buffered unlimited exports and stored unlimited spans, so a burst or a large bound could exhaust the worker's memory and the store's disk without any bound holding.
- **candidates:** `ingest-queue-bounding` `size-eviction` `span-count-bound` `retention-pass-budget` `ingest-status-endpoint`
- **labels:** `ingest/queue-bound`
- **port-risk:** medium — `src/services/TelemetryStore.ts` retention block and `src/workerd.ts`; the store hunk overlaps entries 9, 11, 12 and 15.

#### 9. Count every unstored export and hold the size bound per export

- **diff-id:** `7326fc04fc` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c9422c309fbef813450d58b7d94bbd1a7bf85aa2` · 2026-09-27 · Count every export the collector does not store and hold its size bound per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c9422c309fbef813450d58b7d94bbd1a7bf85aa2)
- **implements:** Replaces the two-counter `refused` field in `src/workerd.ts` with `LossCounts` (`queueFull`, `tooLarge`, `invalid`, `storeFailed`, plus `refusedBytes` and `lastRefusedAt`) persisted in Durable Object storage under `motel:ingest-losses`, splits malformed payloads (400) from store failures (500/503 with `Retry-After`), and adds `holdSizeBound` to `src/services/TelemetryStore.ts`, run after every stored export.
- **solves:** Refusals and store failures were invisible after a restart and a failed store was reported as a 400, so exporters dropped data instead of retrying.
- **candidates:** `ingest-loss-counters` `ingest-status-endpoint` `size-bound-per-export` `export-retry-semantics`
- **labels:** `ingest/queue-bound`
- **Overlap:** [`ingest-http-body`](#ingest-http-body) — also implemented in [Actabl](#fork-actabl), [femitubosun](#fork-femitubosun), [phall1](#fork-phall1)
- **port-risk:** medium — depends on the `pending`/`refuse`/`ingestStatus` shape added by entry 6 in `src/workerd.ts`, plus one service member in `src/services/TelemetryStore.ts`.

#### 10. Test workerd memory, queue and retention bounds

- **diff-id:** `571a36d974` · **area:** `tests` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (3):**
  - `04c1d7156df4fd8f38fca8b3b163e5615f6ad6c8` · 2026-09-27 · Test the workerd collector's memory, queue and retention bounds · [diff](https://github.com/UsefulSoftwareCo/motel/commit/04c1d7156df4fd8f38fca8b3b163e5615f6ad6c8)
  - `25cabff78c518abd2d787e1722619c73cb3aad4a` · 2026-09-27 · Test the collector's heap before collection, its file size and its loss counts · [diff](https://github.com/UsefulSoftwareCo/motel/commit/25cabff78c518abd2d787e1722619c73cb3aad4a)
  - `9eeda59ba3810ce84ae393d202bff629c4d29232` · 2026-09-28 · Merge pull request #6 from UsefulSoftwareCo/test/bounded-collector-memory · [diff](https://github.com/UsefulSoftwareCo/motel/commit/9eeda59ba3810ce84ae393d202bff629c4d29232)
- **implements:** Adds `src/workerd.bounds.test.ts`, which starts a real workerd process over a temp data directory and asserts sustained ingest holds the memory and retention bounds, queue/size refusals are counted, the database file stays within the size bound between retention passes, and malformed exports are counted as final refusals whose counts survive a restart. Merge `9eeda59` is PR #6 `test/bounded-collector-memory` (commits `04c1d71` and `25cabff`).
- **solves:** Entries 6 and 7 shipped bounds with no test proving them, so a later change could silently return to unbounded buffering or per-pass over-eviction.
- **candidates:** `workerd-bounds-tests` `retention-tests` `loss-counter-tests`
- **labels:** `platform/workerd` `test/coverage`
- **port-risk:** low — a single new test file, though it needs the `workerd:build`-before-test wiring from entry 4.

#### 11. Bind SQL lists as one JSON parameter

- **diff-id:** `901c0cee29` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `ce0c446fd7bbb2bacf319d158ff3d6d1bbfa6fdd` · 2026-09-29 · Bind SQL lists as one JSON parameter · [diff](https://github.com/UsefulSoftwareCo/motel/commit/ce0c446fd7bbb2bacf319d158ff3d6d1bbfa6fdd)
  - `b94957cbfa2282a617b7fcabddda62cc7cc705c2` · 2026-09-30 · Merge pull request #7 from UsefulSoftwareCo/fix/workerd-sql-param-limit · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b94957cbfa2282a617b7fcabddda62cc7cc705c2)
- **implements:** Adds the `jsonValues` / `jsonPairs` fragments (`SELECT value FROM json_each(?)`) in `src/services/TelemetryStore.ts` and rewrites every list-valued statement to bind one JSON string: span/log attribute bulk inserts, `span_operation_fts` and `log_body_fts` writes, trace-id deletes in the retention pass, `loadTracesByIds`, span search, stats attribute lookup and `loadSpanAttrValues`, deleting the per-length placeholder query caches. Merge `b94957c` is PR #7 `fix/workerd-sql-param-limit`.
- **solves:** workerd binds at most 100 parameters per statement, so exports and result sets beyond that limit failed to store or to load on the workerd collector.
- **candidates:** `workerd-sql-param-limit` `json-parameter-binding` `bulk-insert`
- **labels:** `store/sql-param-limit`
- **port-risk:** medium — most of `src/services/TelemetryStore.ts` query construction; conflicts textually with entries 11 and 15 in the same region.

#### 12. Test exports larger than one statement's parameters

- **diff-id:** `0c6335734f` · **area:** `tests` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (2):**
  - `15bcdea051ac7b1d9722aa68db5dd0f7ad3951d4` · 2026-09-29 · Test workerd exports larger than one statement's parameters · [diff](https://github.com/UsefulSoftwareCo/motel/commit/15bcdea051ac7b1d9722aa68db5dd0f7ad3951d4)
  - `7cbec5a9244858114b4b7f7825ad768ddb61738b` · 2026-09-30 · Merge pull request #8 from UsefulSoftwareCo/test/workerd-sql-param-limit · [diff](https://github.com/UsefulSoftwareCo/motel/commit/7cbec5a9244858114b4b7f7825ad768ddb61738b)
- **implements:** Extracts `prepareCollector` in `src/workerd.integration.test.ts` and adds a second test that posts 60 spans (one with 41 attributes) and 120 fan-out traces against a real workerd process, then asserts the spans and their attributes are inserted and searchable past the 100-parameter limit. Merge `7cbec5a` is PR #8 `test/workerd-sql-param-limit`.
- **solves:** Nothing proved entry 9's JSON binding works at the export and result sizes that used to exceed the workerd parameter limit.
- **candidates:** `workerd-sql-param-limit` `integration-tests` `bulk-insert`
- **labels:** `store/sql-param-limit` `test/coverage`
- **port-risk:** low — one test file, but shares `prepareCollector` with the original workerd integration test.

#### 13. Evict down to a low-water mark instead of once per export

- **diff-id:** `2e8c933ba3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (2):**
  - `e65842b8776e9de34040f11dcae1078f85fcb224` · 2026-10-07 · Evict down to a low-water mark instead of once per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/e65842b8776e9de34040f11dcae1078f85fcb224)
  - `c1902da5f1f876b0f6fafec5ae9042201da98f1d` · 2026-11-02 · Merge pull request #15 from UsefulSoftwareCo/test/cap-churn · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c1902da5f1f876b0f6fafec5ae9042201da98f1d)
- **implements:** Adds `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT` (default 90) to `src/config.ts`; `src/services/TelemetryStore.ts` gains a `draining` flag with `lowWaterBytes` / `lowWaterSpans` targets that `cleanupExpired` evicts toward, an `evictions()` counter on the service, and `holdSizeBound` keeps running while draining; `src/workerd.ts` `GET /api/ingest` reports `evictions` and `README.md` documents the setting. Merge `c1902da` is PR #15 `test/cap-churn`, which also carries entries 13 and 14.
- **solves:** A pass evicted only back to the bound, leaving the store full so the next export crossed it again and every single export paid for another eviction pass.
- **candidates:** `size-eviction` `low-water-mark` `eviction-metrics`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — `src/services/TelemetryStore.ts` retention pass and a `src/workerd.ts` status route; entry 13 edits the same `draining` variable.

#### 14. Rewrite a span's attribute rows only on re-export

- **diff-id:** `d32bd8d653` · **area:** `store` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (1):**
  - `11225cd49af635c76c1ef0e815351336f0e3df3e` · 2026-10-07 · Replace a span's attribute rows and search entry only when an export repeats it · [diff](https://github.com/UsefulSoftwareCo/motel/commit/11225cd49af635c76c1ef0e815351336f0e3df3e)
- **implements:** In `ingestTraces` (`src/services/TelemetryStore.ts`) probes `spans` by primary key (`spanExists`); only a pre-existing span gets `DELETE FROM span_attributes` and a `span_operation_fts` delete. Attribute rows are collected as `[traceId, spanId, key, value]` tuples and written by `insertSpanAttributeRows` through `json_each` in 2000-row chunks, and a span listed twice in one export keeps only its last listing (earlier attribute/operation rows are filtered out).
- **solves:** Every export deleted and re-inserted attribute rows and the search entry for spans it had never stored, so ingest cost and index churn grew with store size; now only an exporter resend pays for replacement.
- **candidates:** `indexed-span-replacement` `attribute-row-batching` `span-upsert`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)
- **port-risk:** medium — restructures the `ingestTraces` transaction in `src/services/TelemetryStore.ts` and is an unmerged alternative to the narrower `988e2d6` variant whose patch is already on UsefulSoftwareCo main.

#### 15. Test spans an export sends again

- **diff-id:** `588c16fe56` · **area:** `tests` · **upstream check:** gap (9% of added lines already in upstream tree)
- **commits (1):**
  - `57427ceb62eb098e9e8432f18bdc57655f4a5688` · 2026-10-07 · Test spans an export sends again · [diff](https://github.com/UsefulSoftwareCo/motel/commit/57427ceb62eb098e9e8432f18bdc57655f4a5688)
- **implements:** Appends a case to `src/workerd.integration.test.ts` that POSTs the same trace/span id twice with different name and `stage` attribute, and one export listing a span twice, then asserts `/api/spans/search?operation=` and `?attr.stage=` return only the last listing.
- **solves:** Covers the re-export replacement semantics of `11225cd` end-to-end through the workerd collector and the span search API.
- **candidates:** `indexed-span-replacement` `span-replay-tests` `workerd-integration-tests`
- **labels:** `store/index-churn` `test/coverage`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)
- **port-risk:** low — one appended test in `src/workerd.integration.test.ts`; needs the workerd collector (absent from upstream v0.2.8).

#### 16. Test that eviction stops at the low-water mark

- **diff-id:** `b69891b4e8` · **area:** `tests` · **upstream check:** gap (5% of added lines already in upstream tree)
- **commits (1):**
  - `92c9ee42dcd3041bd53cb14fb3928922914e1719` · 2026-10-07 · Test that eviction stops at the low-water mark · [diff](https://github.com/UsefulSoftwareCo/motel/commit/92c9ee42dcd3041bd53cb14fb3928922914e1719)
- **implements:** Adds a case to `src/workerd.bounds.test.ts` that starts the collector with `MOTEL_OTEL_MAX_DB_SIZE_MB=4` and `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT=50`, posts 120 100-span exports, and asserts `/api/ingest.evictions.passes` is above 0 and at most exports/4 while the file stays within 4 MiB; extends `startCollector`'s settings type with the new env var.
- **solves:** Proves a pass drains below the bound, so later exports do not each re-cross it and pay for another pass.
- **candidates:** `size-bound-hysteresis` `eviction-low-water` `retention-tests`
- **labels:** `store/size-eviction` `test/coverage`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** low — test-only edit to `src/workerd.bounds.test.ts`; depends on `373a47e` and the fork-only workerd collector.

#### 17. Evict down to a low-water mark instead of once per export

- **diff-id:** `2e8c933ba3` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `373a47e2520117ac6ed04b089d5b62272cc71bd8` · 2026-10-07 · Evict down to a low-water mark instead of once per export · [diff](https://github.com/UsefulSoftwareCo/motel/commit/373a47e2520117ac6ed04b089d5b62272cc71bd8)
- **implements:** Adds `evictionLowWaterPercent` (default 90) to `src/config.ts`; `makeTelemetryStoreEffect` derives `lowWaterBytes`/`lowWaterSpans`, latches a `draining` flag when `maxSpans` or `maxDbSizeBytes` is exceeded, uses the low-water targets in `cleanupExpired`'s excess calculation and loop breaks, clears the flag at the mark, counts passes/evicted traces in an `evictions` accessor, exposes that on `TelemetryStore` and `/api/ingest`, and makes `holdSizeBound` run while draining; README documents the new env var.
- **solves:** Evicting only back to the bound left the store full, so the next export crossed it again and every export paid for another eviction pass.
- **candidates:** `size-bound-hysteresis` `eviction-low-water` `eviction-metrics`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — edits the `cleanupExpired` loop in `src/services/TelemetryStore.ts`, `src/config.ts` and `src/workerd.ts`; the exact patch is already on UsefulSoftwareCo main as `e65842b8776e9de34040f11dcae1078f85fcb224`, which is the commit to port.

#### 18. Delete operation index rows only for re-exported spans

- **diff-id:** `9643c0b975` · **area:** `store` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` · 2026-10-10 · Delete operation index rows only for re-exported spans (#13) · [diff](https://github.com/UsefulSoftwareCo/motel/commit/45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26)
- **implements:** Splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany` in `src/services/TelemetryStore.ts` and only queues a delete when a `spanExists` probe finds the span already stored; new spans are inserted into `span_operation_fts` without a delete. Adds a re-export test in `src/telemetry.test.ts`.
- **solves:** `span_operation_fts` names its span only in UNINDEXED columns, so deleting by span scanned the whole index on every ingest and made each export cost time proportional to everything already stored.
- **candidates:** `operation-index` `fts-search-index` `re-export-handling`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)
- **port-risk:** medium — `src/services/TelemetryStore.ts` ingest transaction; entry 15 rewrites the same `spanExists` probe into a full row read.

#### 19. Delete operation index rows only for re-exported spans

- **diff-id:** `9643c0b975` · **area:** `store` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `988e2d6becb3d0df14698ac4e8fb16d6d1f99334` · 2026-10-10 · Delete operation index rows only for re-exported spans · [diff](https://github.com/UsefulSoftwareCo/motel/commit/988e2d6becb3d0df14698ac4e8fb16d6d1f99334)
- **implements:** In `src/services/TelemetryStore.ts` splits `updateSpanOperationSearchMany` into `deleteSpanOperationSearchMany` and `insertSpanOperationSearchMany`; a `spanExists` probe records only already-stored spans in `replacedSpans`, their rows are deleted from `span_operation_fts`, and all touched spans are inserted; adds a `telemetry.test.ts` case for a re-sent then renamed span.
- **solves:** `span_operation_fts` names its trace/span only in UNINDEXED columns, so deleting for every span scanned the whole index and made each export cost time proportional to everything already stored; almost every span is new and needs only the insert.
- **candidates:** `fts-reingest` `operation-index` `span-upsert`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)
- **port-risk:** low — narrow change to `src/services/TelemetryStore.ts` plus one test; the identical patch is already on UsefulSoftwareCo main as `45c0e60cdbe47236c232bb3ac8f3ec9b7ec79e26` (#13), which is the commit to port.

#### 20. Persist the drain flag so a full store keeps draining

- **diff-id:** `27fc48590e` · **area:** `store` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `f9f6d1baf0a09c59f7e9cda438f0c9e1f235a134` · 2026-11-01 · Keep draining a full store after the collector restarts · [diff](https://github.com/UsefulSoftwareCo/motel/commit/f9f6d1baf0a09c59f7e9cda438f0c9e1f235a134)
- **implements:** Replaces the in-memory `draining` boolean in `src/services/TelemetryStore.ts` with lazily read `isDraining` / `setDraining` helpers backed by the `motel_maintenance` table row `key = 'size_drain'`, so a drain that takes several passes resumes after the collector unloads; `holdSizeBound` consults the persisted flag.
- **solves:** At a large bound a drain spans several passes, and a restarted or reloaded collector forgot it was draining and went back to evicting once per export.
- **candidates:** `size-eviction` `drain-persistence` `maintenance-table`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — same `cleanupExpired` region as entry 12 and reads the `motel_maintenance` table, which must already exist.

#### 21. Test a full store through an idle trickle of exports

- **diff-id:** `787cb7ef1a` · **area:** `tests` · **upstream check:** gap (7% of added lines already in upstream tree)
- **commits (1):**
  - `c17e619e26bf4e1c58c5502284913b09fd081e63` · 2026-11-01 · Test that a full store keeps its traces through an idle trickle of exports · [diff](https://github.com/UsefulSoftwareCo/motel/commit/c17e619e26bf4e1c58c5502284913b09fd081e63)
- **implements:** Adds a case to `src/workerd.bounds.test.ts` that fills the collector to its size bound, then sends a slow trickle of exports and asserts the stored traces survive without an eviction per export.
- **solves:** Entry 12's low-water behaviour had no regression test, so a return to per-export eviction would only show up as throughput loss.
- **candidates:** `size-eviction` `workerd-bounds-tests`
- **labels:** `store/size-eviction` `test/coverage`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** low — one test appended to `src/workerd.bounds.test.ts`.

#### 22. Store a resent span once instead of rewriting it

- **diff-id:** `fc88b01f03` · **area:** `store` · **upstream check:** gap (8% of added lines already in upstream tree)
- **commits (2):**
  - `b1783f4d344fd2e0fa584ef00b3e71838a8a1e03` · 2026-11-11 · Store a resent span once instead of rewriting it · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b1783f4d344fd2e0fa584ef00b3e71838a8a1e03)
  - `b4638ef6be9bef35ac484a32ca3fcd13eb988721` · 2026-11-12 · Merge pull request #18 from UsefulSoftwareCo/fix/store-resends-once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b4638ef6be9bef35ac484a32ca3fcd13eb988721)
- **implements:** Replaces the `spanExists` probe in `src/services/TelemetryStore.ts` with a `storedSpan` read of 11 columns and a `sameStoredSpan` comparison; an export whose values are identical skips the insert, attribute rewrite and index delete while still counting as `insertedSpans`, and a changed re-export still becomes `replacedSpans`. Adds the resend case to `src/telemetry.test.ts`. Merge `b4638ef` is PR #18 `fix/store-resends-once`.
- **solves:** An exporter retrying an unacknowledged export made the store delete and rewrite every span row, attribute row and index entry; on a full store one resent 1,000-span export took 16.6 s, so a collector already too slow to answer got slower with each resend.
- **candidates:** `resend-idempotency` `span-upsert` `ingest-throughput`
- **labels:** `store/index-churn`
- **Overlap:** [`fts-search-index`](#fts-search-index) — also implemented in [msutkowski](#fork-msutkowski), [notkadez](#fork-notkadez)
- **port-risk:** medium — the ingest transaction in `src/services/TelemetryStore.ts` where entries 11 and 9 already edited.

#### 23. Bound eviction batches by spans and skip identical resends

- **diff-id:** `6646fda79c` · **area:** `store` · **upstream check:** gap (10% of added lines already in upstream tree)
- **commits (1):**
  - `15d8fbd0a8f54d83fde8ae8d28b73d391cf1f28f` · 2026-11-11 · Bound eviction batches by spans and store identical resent exports once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/15d8fbd0a8f54d83fde8ae8d28b73d391cf1f28f)
- **implements:** Adds `retentionSpanBatch` (default 1000) to `src/config.ts`; `cleanupExpired` fills each batch through a `take` closure that stops before a trace would exceed that span count (a batch's first trace is always taken whole), moves the `span_operation_fts` delete and both log-orphan sweeps out of the batch loop to once per pass, and `ingestTraces` compares a re-sent span's eleven stored columns (`storedSpanColumns`/`sameStoredSpan`) with the incoming row and skips the write while still counting `insertedSpans`; tests in `telemetry.test.ts` and `workerd.bounds.test.ts`.
- **solves:** A full store evicted its 100 oldest traces in one uninterrupted multi-second batch that held every export behind it; exports timed out, were resent, and each resend rewrote every row and index entry, slowing the collector further.
- **candidates:** `eviction-span-batch` `store-resend-dedup` `retention-budget`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** high — rewrites the `cleanupExpired` accounting and `ingestTraces` write path in `src/services/TelemetryStore.ts`; needs the fork-only `draining`/low-water state and duplicates main's `b1783f4` resend-dedup in a different shape.

#### 24. Refuse exports while over the bound and commit each pass at once

- **diff-id:** `57af25cec9` · **area:** `store` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `5d94641077e50d67d6dcc8d7ac8ea1cd76257468` · 2026-11-11 · Refuse exports while the store is over its bound and commit each eviction pass at once · [diff](https://github.com/UsefulSoftwareCo/motel/commit/5d94641077e50d67d6dcc8d7ac8ea1cd76257468)
- **implements:** Extracts `cleanupExpired`'s body into a `pass()` closure executed as `db.transaction(pass)()` so all of a pass's deletes commit or roll back together (resetting the cached `draining` flag on failure), tracks logs deleted by a trace batch, adds a `makeRoom` accessor (run one pass if `usedBytes()` is over `maxDbSizeBytes`, then report room), and adds `overBound` to workerd's `Loss` union so `MotelCollector.ingest` answers 429 with `retry-after: 1` and counts `/api/ingest.refused.overBound`; adds rollback and refusal tests.
- **solves:** Capped passes could fall behind ingest while every export was still stored, letting the store grow past its size bound without limit; a failure between deleting spans and their index rows could also orphan index rows.
- **candidates:** `over-bound-refusal` `retention-transaction` `size-eviction`
- **labels:** `store/size-eviction`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** high — large `cleanupExpired` restructure in `src/services/TelemetryStore.ts` plus refusal paths in the fork-only `src/workerd.ts`; depends on `15d8fbd`.

#### 25. Sweep log orphans inside each log-deleting eviction batch

- **diff-id:** `d37691cdeb` · **area:** `store` · **upstream check:** check (33% of added lines already in upstream tree)
- **commits (1):**
  - `770fe2cccc9ead5387f46e89cc276f0074bea81f` · 2026-11-11 · Sweep log orphans in each eviction batch that deletes logs · [diff](https://github.com/UsefulSoftwareCo/motel/commit/770fe2cccc9ead5387f46e89cc276f0074bea81f)
- **implements:** Moves the `log_attributes` and `log_body_fts` orphan deletes into a `sweepOrphans` closure in the `cleanupExpired` pass; a batch that deleted logs (`deletedLogsNow`, now also set by the traced-log delete) sweeps before the pass re-reads `db.usedBytes()`, and a pass that swept nothing sweeps once at the end.
- **solves:** A deleted log's attribute and body-index rows are most of its bytes and only the orphan sweeps remove them, so sweeping after the batches made each batch measure no space freed and a size-bound pass deleted every log, newest included.
- **candidates:** `log-orphan-sweep` `size-eviction` `log-retention`
- **labels:** `store/orphan-sweep`
- **Overlap:** [`retention`](#retention) — also implemented in [aryasaatvik](#fork-aryasaatvik), [msutkowski](#fork-msutkowski)
- **port-risk:** medium — localized to the `cleanupExpired` pass in `src/services/TelemetryStore.ts`, but built on `15d8fbd` and `5d94641`.

#### 26. Hold the bound for every ingest route and never wedge on running traces

- **diff-id:** `de92a11e5e` · **area:** `store` · **upstream check:** gap (3% of added lines already in upstream tree)
- **commits (1):**
  - `b8993a48b3c6ee49942a4c90212b994d31c13752` · 2026-11-11 · Hold the size bound in the store for every ingest route and never wedge on running traces · [diff](https://github.com/UsefulSoftwareCo/motel/commit/b8993a48b3c6ee49942a4c90212b994d31c13752)
- **implements:** Adds `refuseOverBound` to `TelemetryStoreOptions` and a `StoreOverBound` error; `ingestTraces`/`ingestLogs` run `makeRoom` then re-check `usedBytes()` inside the same synchronous step as the write and fail with `StoreOverBound` (removing the `makeRoom` accessor); eviction falls back to `trace_summaries` rows with running spans when no completed trace can be evicted; replaces the swallowed errors around the `span_operation_fts` delete and `log_body_fts` sweep with a `hasFts` check so a failure fails and rolls back the pass; workerd gains `ingestPath()` (percent-decode, lowercase, collapse repeated/trailing slashes) for its bounded route and counts `StoreOverBound` as an `overBound` 429 on typed routes, with three new tests.
- **solves:** The over-bound check sat on exact `/v1/traces` and `/v1/logs`, so `/v1/traces/`, `//v1/traces`, `/v1/Traces` and `/v1/%74races` bypassed it; and a store whose traces all still had running spans evicted nothing and refused every export forever.
- **candidates:** `over-bound-refusal` `ingest-path-normalization` `running-trace-eviction`
- **labels:** `ingest/queue-bound`
- **port-risk:** high — changes store options and both ingest functions in `src/services/TelemetryStore.ts` plus most of the fork-only `src/workerd.ts`; depends on the whole `15d8fbd`→`5d94641`→`770fe2c` stack.

<a id="port-backlog"></a>
## Port backlog

Base: **`3118621` — v0.2.8**, which is both upstream `kitlangton/motel` `main` and
`yriveiro/motel` `main` as of 2026-12-08. Nothing here is applied, and nothing here was
built or tested.

Each item names the fork, the commits, and the reason. "Absent upstream" means a
`git grep` over the `3118621` tree found no such code — the commands are at the end.

---

### 0. Prerequisite — move Effect out of beta

Upstream pins `effect 4.0.0-beta.90`. Six forks migrated past it, and the migration
rewrites module paths (`effect/unstable/*`), `TaggedErrorClass`, and the worker RPC
codec — so port it **before** anything that touches `src/services/`, or you will
rebase every store patch twice.

| order | source | commits | why this one |
| --- | --- | --- | --- |
| 1 | [fbehrens](#fork-fbehrens) | `d506917d2c` | Starts exactly at `3118621` (beta.90 → 4.0.1), adds `src/services/rpcSchema.ts` so the worker codec stops rejecting `Date`/`undefined` |
| 2 | [maxandron](#fork-maxandron) | `7a24896e2c` | Same start point, beta.90 → 4.0.5, and its parent is verified to be `3118621` |
| 3 | [timothy-taylor](#fork-timothy-taylor) | `fd73df1188`, `8949aa0f69` | beta.90 → 4.0.1 → 4.0.5, same `rpcSchema.ts` shape, kept as the second opinion |
| 4 | [fbehrens](#fork-fbehrens) | `6ff6de6433` | 4.0.1 → 4.1.5 + language-service 0.87.5, once step 1 is green |
| ref | [aryasaatvik](#fork-aryasaatvik) | `4df88a85a4` … `fce2bd16a9` | The full chain to 4.1.2 with a release per step. Use it as the map of API drift fixes, not as the patch (it sits on a rebased history) |
| ref | [meeladdawood](#fork-meeladdawood) | `e3b6995bcc` | beta.90 → rc.112. It shows which `McpProtocol` and `Schema.Unknown` sites move |

Skip: `notkadez`, `phall1` — both patch **beta.66** service-tag access, older than upstream.

### 1. Ingest — verified gaps

| source | commits | change |
| --- | --- | --- |
| [femitubosun](#fork-femitubosun) | `9a79d602` | gzip OTLP bodies, with a daemon-level test. [phall1](#fork-phall1) `634e074e` is the alternative — pick one, they collide in `readOtlpBody` |
| [phall1](#fork-phall1) | `77a674e6` | Typed ingest statuses: 415 with a protocol hint, 400 on parse failure, 500 otherwise. Upstream returns an untyped failure |
| [DomiR](#fork-domir) | `0df85ff6` | Base64 binary-ID tolerance. **Upstream already normalizes IDs** (`normalizeOtlpBinaryId`), so port only the base64 round-trip check and the mixed-case test if upstream's acceptance is narrower |

Do **not** port protobuf decoders: upstream `3118621` already ships `src/otlpProtobuf.ts`
with `decodeProtobufTraces`/`decodeProtobufLogs` and content-type dispatch in
`readOtlpBody`. The four forks that "add" it (Actabl `48019f56`, DomiR, phall1 `b07e851d`,
sms-swe `06663d39`) are writing a second decoder against a tree that has one.

### 2. Size retention — three implementations of one problem

Upstream has `MOTEL_OTEL_MAX_DB_SIZE_MB` and a single eviction pass. All three forks
below independently found that pass insufficient. **Pick one model, borrow the tests.**

| source | commits | what it adds |
| --- | --- | --- |
| [aryasaatvik](#fork-aryasaatvik) | `8406402b` `3a9da822` `624c3139` | Oldest-first ordering under size pressure |
| [aryasaatvik](#fork-aryasaatvik) | `d9aec4cb` `17c9c707` `b0b73461` `9ed236ab` `4980d5ad` | Bounded retention work, PASSIVE checkpoints so readers are not blocked |
| [aryasaatvik](#fork-aryasaatvik) | `a77d4efa` | Wait for the writer handshake before closing it on shutdown |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | `e65842b8` | Evict to a low-water mark, not once per export (the hysteresis model) |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | `5d946410` | Refuse exports while over the bound, and commit each eviction pass atomically |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | `15d8fbd0` | Bound eviction batches by span count |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | `92c9ee42` `c17e619e` | The tests the other two lack: low-water stop, full store through an idle trickle |
| [msutkowski](#fork-msutkowski) | `56c3d5c4` `f2258b97` `3d03f890` | SQLITE_BUSY survival, retention moved into the ingest worker, 95% → 90% band |

Recommended shape: aryasaatvik's ordering and checkpoint work, UsefulSoftwareCo's
low-water acceptance tests, msutkowski's worker offload for the write path.

### 3. Query cost at scale — absent upstream

| source | commits | change |
| --- | --- | --- |
| [aryasaatvik](#fork-aryasaatvik) | `f756be90` `9dc68131` | `listServices` via index skip-scan |
| [aryasaatvik](#fork-aryasaatvik) | `561364e8` `1ff452fa` `0e92a564` | Bound log-service and attribute-key facet cost |
| [aryasaatvik](#fork-aryasaatvik) | `ac8dde6d` `22c701b7` | Bound query work and terminate cancelled SQLite readers |
| [aryasaatvik](#fork-aryasaatvik) | `d50de2a0` `5c5d7beb` `88612b3c` | Keep the query process warm across caller aborts |
| [aryasaatvik](#fork-aryasaatvik) | `237ec772` `21f7996c` `0afcd97e` | Partial index for AI-call queries |
| [notkadez](#fork-notkadez) | `c1b5b79d` `fe7c6109` | Repair and version the FTS search indexes |
| [msutkowski](#fork-msutkowski) | `c9cef38d` `0e2ed659` | Search indexes keyed on rowid, one-shot migration, trace summaries in a transaction |

### 4. Daemon and service management

| source | commits | change |
| --- | --- | --- |
| [msutkowski](#fork-msutkowski) | `7f27eaba` | Honour `MOTEL_OTEL_PORT`/`HOST` before `config.ts` evaluates; adopts a running daemon's URL. Bundles `/api/db-stats`, `motel reset`, protobuf and gzip — split before porting |
| [msutkowski](#fork-msutkowski) | `f89d77d7` | `stop` only kills the daemon registered on our own URL |
| [jyecusch](#fork-jyecusch) | `954c8c85` | Pin `LC_ALL=C` for `ps` process identity — fixes live daemons being pruned as stale under another locale |
| [aryasaatvik](#fork-aryasaatvik) | `ae1a425c` `70285a58` + 7 follow-ups, squashed `b741ae24` | macOS LaunchAgent: `motel service` subcommands, plist rendering, fail-closed ownership, bootout-before-replace. Largest single feature in the catalog |

### 5. Web UI

| source | commits | change |
| --- | --- | --- |
| [PepijnSenders](#fork-pepijnsenders) | `6ad9a6cd` | Decaying live polling on the trace list and detail pages |
| [PepijnSenders](#fork-pepijnsenders) | `25b53490` | Drop the HTML trace page so `/trace/:id` hits the SPA fallback |
| [endalk200](#fork-endalk200) | `bf426b54` | Expandable log table, URL-backed span/tab/log state, bottom span inspector, responsive waterfall labels |
| [tim-smart](#fork-tim-smart) | `32476c59` | TUI selects the first service that actually has traces |
| [phall1](#fork-phall1) | `8614cc21` | Cross-platform clipboard backends (upstream only shells out to `pbcopy`) |

### 6. Platform and packaging — decide, do not patch

| source | commits | change |
| --- | --- | --- |
| [UsefulSoftwareCo](#fork-usefulsoftwareco) | `173a24d1` (28 files) | Run the collector on workerd behind a Durable Object, with its own SQL adapter and bound tests |
| [isaac-renner](#fork-isaac-renner) | `c1d5c495` | Nix flake / Home Manager packaging |
| [davemooreuws](#fork-davemooreuws) | `f404acd0` | Windows `processIdentity` via kernel32 FFI |
| [chiefnoah](#fork-chiefnoah) | `57244c97` | Empty OTLP `parentSpanId` → NULL (one line) |
| [julianarchila](#fork-julianarchila) | `3e7f8c65` | AI-call detection across GenAI semconv variants — upstream detects `gen_ai.*` already, so read both before choosing |
| [tim-smart](#fork-tim-smart) | `f7ceb6aa` | CORS on the local HTTP server |

### 7. Do not port — upstream already has it

Verified in the `3118621` tree, not inferred:

| fork | commit | why |
| --- | --- | --- |
| stephanschubert | `aedc8ee6` | `explicitServiceName` precedence is already in `src/config.ts` and `src/ui/atoms.ts` (upstream `210a301`) |
| endalk200 | `170809b3` | `severity_text = ? COLLATE NOCASE` and the nocase index are already in `TelemetryStore.ts` (upstream `1cd0065`) |
| Actabl, DomiR, phall1, sms-swe | see §1 | protobuf ingest is already shipped: `src/otlpProtobuf.ts`, `readOtlpBody` |
| notkadez, phall1 | `00e107ac`, `a300751b` | beta.66 service-tag access, and upstream is past it |
| femitubosun | `01eb5299` | daemon spawn resolution superseded by upstream `5d50816` (`config.serverEntry`) |
| phall1 | `dbe302d2` | `minDurationMs` already exists in `httpApi.ts`; only the sort half is new |

### Evidence

```console
$ git --git-dir=upstream.git ls-tree -r --name-only 3118621 | grep -E 'otlpProtobuf'
src/otlpProtobuf.ts
$ git --git-dir=upstream.git grep -c -E 'gzip|content-encoding' 3118621 -- src web        # 0
$ git --git-dir=upstream.git grep -c -E 'launchctl|LaunchAgent|launchd' 3118621 -- src web # 0
$ git --git-dir=upstream.git grep -c -E 'lowWater|low_water' 3118621 -- src              # 0
$ git --git-dir=upstream.git grep -c -E 'workerd|DurableObject' 3118621 -- src web        # 0
$ git --git-dir=upstream.git grep -c -E 'db-stats|dbStats' 3118621 -- src web            # 0
$ git --git-dir=upstream.git ls-tree -r --name-only 3118621 | grep -E 'flake|\.nix$'      # none
$ git --git-dir=upstream.git ls-tree -r --name-only 3118621 | grep -E 'windows|win32'     # none
```

The per-change `upstream check` column in [data/catalog.tsv](#data-files) is a weaker
signal: the share of added lines that already appear somewhere in that tree. It is right
about merged work and wrong about rewrites — the four protobuf forks read `gap` there while
upstream plainly has the feature. Trust the greps above over the ratio.


<a id="data-files"></a>
## Data files

The same catalog as machine-readable tables, in `docs/forks/data/`:

- `commits.tsv` — all 214 commits: fork, SHA, patch-id, date, author, file count, subject, stats, branches, GitHub URL
- `clusters.tsv` — one row per distinct diff: which SHAs share it
- `catalog.tsv` — one row per logical change: fork, capability, area, diff-id, commits, title, solves, upstream verdict, port risk
- `raw-reports/` — the 27 worker reports verbatim
