# Grouped by what each fix addresses

All 158 logical changes carry one or more fix labels. A change appears under
every label it carries, so the group sizes do not sum to the catalog size. Groups are ordered
by how many forks hit the same problem, because that is where a port decision has to be made.

Labels are `area/symptom`: the area is the subsystem, the symptom is what was wrong.

## Label index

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

## `deps/effect-upgrade`

the pinned Effect beta drifted from the API the code uses

15 changes in 7 forks: [aryasaatvik](by-fork/aryasaatvik.md), [fbehrens](by-fork/fbehrens.md), [maxandron](by-fork/maxandron.md), [meeladdawood](by-fork/meeladdawood.md), [notkadez](by-fork/notkadez.md), [phall1](by-fork/phall1.md), [timothy-taylor](by-fork/timothy-taylor.md)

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

## `ingest/protobuf`

OTLP/HTTP protobuf bodies were rejected or decoded a second way

6 changes in 4 forks: [Actabl](by-fork/actabl.md), [DomiR](by-fork/domir.md), [phall1](by-fork/phall1.md), [sms-swe](by-fork/sms-swe.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Decode OTLP trace and log exports from protobuf | `48019f5639` | gap |
| Actabl | Negotiate protobuf vs JSON on OTLP HTTP ingest | `05c61ca1a8` | gap |
| Actabl | Test protobuf and JSON ingest equivalence end to end | `f5b856eec6` | gap |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |
| phall1 | Decode OTLP protobuf bodies on ingest | `b07e851d70` | gap |
| sms-swe | Accept OTLP protobuf bodies on the ingest endpoints | `06663d3955` | gap |

<a id="fix-ingest-worker-lifetime"></a>

## `ingest/worker-lifetime`

the ingest worker or its RPC client died with the request that created it

6 changes in 4 forks: [Actabl](by-fork/actabl.md), [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [chiefnoah](by-fork/chiefnoah.md), [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Keep AsyncIngest worker in a dedicated child scope | `ed26859eb5` | gap |
| UsefulSoftwareCo | Keep collector workers alive after request cancellation | `edca7f8dd4`, `d100750a6b` | gap |
| UsefulSoftwareCo | Verify cancelled ingestion preserves concurrent writes | `6e30aee60a` | gap |
| chiefnoah | Keep the ingest worker pool alive for the whole service lifetime | `b5c0029be0` | gap |
| tim-smart | Recreate the ingest RPC client per acquisition via RcRef | `ad53592429` | gap |
| tim-smart | Hold the ingest worker client in one scoped fiber | `40973ff293` | gap |

<a id="fix-test-coverage"></a>

## `test/coverage`

tests only

9 changes in 3 forks: [Actabl](by-fork/actabl.md), [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [aryasaatvik](by-fork/aryasaatvik.md)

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

## `merge/upstream-sync`

merge commit with no diff of its own

8 changes in 3 forks: [Actabl](by-fork/actabl.md), [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [notkadez](by-fork/notkadez.md)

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

## `store/size-eviction`

the size cap was enforced once per export, so the store overshot it

8 changes in 2 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [msutkowski](by-fork/msutkowski.md)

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

## `docs`

documentation only

6 changes in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [notkadez](by-fork/notkadez.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Align documented Bun requirement with engines.bun | `60564fa71b` | gap |
| aryasaatvik | Document every motel environment variable and URL resolution | `6d53c7d182` | gap |
| aryasaatvik | Queue the service-discovery speedup release note | `c289e5aa3c` | gap |
| aryasaatvik | Reconcile API, service and verification docs | `1b44dff968` | gap |
| aryasaatvik | Give the Effect upgrade note a changelog heading | `da77cb3e3f` | gap |
| notkadez | Document the AI text-search key alias and pin it with a test | `2773e6ee16`, `2d90a5d9a8` | gap |

<a id="fix-release-identity"></a>

## `release/identity`

the package still published under the upstream identity

3 changes in 2 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| aryasaatvik | Establish maintained fork identity as @aryasaatvik/motel | `db221bf9a0`, `243bb375c0`, `7cb9737db9` | gap |
| aryasaatvik | Ignore the generated pkg.tgz archive | `78493edfa0`, `610cd1b2e9` | gap |

<a id="fix-store-retention-blocking"></a>

## `store/retention-blocking`

retention work blocked readers and checkpoints

3 changes in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [msutkowski](by-fork/msutkowski.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound retention work and defer checkpoints for readers | `d9aec4cb1e`, `17c9c7075f`, `b0b73461e1`, `9ed236aba8`, `4980d5ad2b` | gap |
| msutkowski | Survive retention SQLITE_BUSY, bound eviction, shed ingest | `56c3d5c455` | gap |
| msutkowski | Move retention into the ingest worker and bound each pass | `f2258b9766` | gap |

<a id="fix-deps-toolchain-pin"></a>

## `deps/toolchain-pin`

the Bun or platform package version was not pinned to the runtime

2 changes in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [jyecusch](by-fork/jyecusch.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Require Bun 1.4.4 for tooling and runtime | `ed96dbb645` | gap |
| jyecusch | Pin @effect/platform-node-shared to the pinned effect beta | `61b78ba2e1` | gap |

<a id="fix-ingest-gzip"></a>

## `ingest/gzip`

Content-Encoding: gzip bodies were rejected

2 changes in 2 forks: [femitubosun](by-fork/femitubosun.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| femitubosun | Accept gzip-compressed OTLP ingest bodies | `9a79d602a6` | gap |
| phall1 | Accept gzip-compressed OTLP bodies | `634e074e37` | gap |

<a id="fix-query-ai-semconv"></a>

## `query/ai-semconv`

AI calls were missed when exporters used a different GenAI convention

2 changes in 2 forks: [julianarchila](by-fork/julianarchila.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| julianarchila | Detect AI calls from GenAI semantic convention attributes | `3e7f8c6511` | gap |
| phall1 | Support OTel GenAI semconv in AI call queries | `997eb27c66` | gap |

<a id="fix-store-search-index-repair"></a>

## `store/search-index-repair`

the FTS search indexes could drift, lose rows or fail to repair

2 changes in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [notkadez](by-fork/notkadez.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound span search replacement and legacy mapping repair | `61f8bca79f`, `893a297f42`, `876376b753` | gap |
| notkadez | Repair and version the FTS search indexes | `c1b5b79de5`, `fe7c61092b` | gap |

<a id="fix-ui-service-selection"></a>

## `ui/service-selection`

the TUI picked a service with no traces, or ignored an explicit one

2 changes in 2 forks: [stephanschubert](by-fork/stephanschubert.md), [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| stephanschubert | Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service | `aedc8ee644` | likely-present |
| tim-smart | Select the first service that actually has traces | `32476c590a` | gap |

<a id="fix-ui-severity-casing"></a>

## `ui/severity-casing`

log severity was matched case-sensitively, so filters missed rows

2 changes in 2 forks: [endalk200](by-fork/endalk200.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Normalize log severity casing across store queries and web badges | `170809b325` | likely-present |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-release-version-bump"></a>

## `release/version-bump`

a release prep commit

18 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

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

## `service/launchagent`

there was no managed macOS service, only a detached process

8 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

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

## `tooling/cli`

the CLI was hand-rolled instead of an Effect command tree

8 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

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

## `service/fail-closed`

service state was acted on when it was unknown or divergent

6 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Fail closed when the service definition is divergent | `0effd1f1ad` | gap |
| aryasaatvik | Route TUI conflict recovery through the service | `750de55667` | gap |
| aryasaatvik | Fail closed when service inspection errors | `38623be0a9` | gap |
| aryasaatvik | Treat unknown launchctl state as an error | `9cc8ac30e9` | gap |
| aryasaatvik | Refuse recovery while a service definition exists | `54cc2faa2b` | gap |
| aryasaatvik | Load an equivalent unloaded definition instead of no-op | `8a6e8f10d1` | gap |

<a id="fix-release-pipeline"></a>

## `release/pipeline`

publishing and validation were manual or incomplete

5 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Adopt Tegami for changelog-driven local releases | `788cd16a91`, `011f119e25` | gap |
| aryasaatvik | Automate Tegami publishing in GitHub Actions on rc.112 | `7cc938d979`, `47027726d6`, `a7e80b3708` | gap |
| aryasaatvik | Queue upstream maintenance fixes as a release note | `0a364c891a` | gap |
| aryasaatvik | Allow release validation on non-tag workflows | `a79d3719cb`, `e254654bdf` | gap |
| aryasaatvik | Give the Effect upgrade note a changelog heading | `da77cb3e3f` | gap |

<a id="fix-store-index-churn"></a>

## `store/index-churn`

every re-export rewrote index rows and attribute rows it did not need to

5 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `45c0e60cdb` | gap |
| UsefulSoftwareCo | Store a resent span once instead of rewriting it | `b1783f4d34`, `b4638ef6be` | gap |
| UsefulSoftwareCo | Rewrite a span's attribute rows only on re-export | `11225cd49a` | gap |
| UsefulSoftwareCo | Test spans an export sends again | `57427ceb62` | gap |
| UsefulSoftwareCo | Delete operation index rows only for re-exported spans | `988e2d6bec` | gap |

<a id="fix-api-surface"></a>

## `api/surface`

the HTTP surface lacked typed schemas, CORS or stable handler wiring

3 changes in 1 forks: [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| tim-smart | Serve CORS headers from the local HTTP server | `f7ceb6aac1` | gap |
| tim-smart | Resolve services once in the HTTP API group builder | `535f4e7e30` | check |
| tim-smart | Decode query params and errors through HttpApi schemas | `3f2f13e4b4` | gap |

<a id="fix-ingest-queue-bound"></a>

## `ingest/queue-bound`

nothing bounded the ingest queue, in-flight exports or stored spans

3 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Bound collector memory, ingest queue and stored spans | `89fbfd3e2d`, `e59404f080` | gap |
| UsefulSoftwareCo | Count every unstored export and hold the size bound per export | `c9422c309f` | gap |
| UsefulSoftwareCo | Hold the bound for every ingest route and never wedge on running traces | `b8993a48b3` | gap |

<a id="fix-platform-workerd"></a>

## `platform/workerd`

the collector could not run outside Bun, on workerd

3 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Run the collector on workerd behind a Durable Object | `173a24d102`, `1023fa0334` | check |
| UsefulSoftwareCo | Build web and workerd assets before running tests | `03276c4011` | gap |
| UsefulSoftwareCo | Test workerd memory, queue and retention bounds | `04c1d7156d`, `25cabff78c`, `9eeda59ba3` | gap |

<a id="fix-ingest-readiness"></a>

## `ingest/readiness`

there was no signal that ingest was ready, and the writer churned on startup

2 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Wait for ingest readiness and stop churning the writer | `11fb1365b0`, `794435ca4a` | gap |
| aryasaatvik | Expose cached ingest readiness and contention diagnostics | `c4f21cd66a`, `663fb0bdb1`, `ebd1908c5b`, `02a2e9f728` | gap |

<a id="fix-query-shared-objects"></a>

## `query/shared-objects`

the query worker wire codec rejected spans that shared an object

2 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| UsefulSoftwareCo | Fix detail endpoints failing on shared span objects | `f9ffa66f1a` | gap |

<a id="fix-store-attribute-index"></a>

## `store/attribute-index`

redundant attribute indexes cost write time and disk

2 changes in 1 forks: [notkadez](by-fork/notkadez.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| notkadez | Drop the redundant span-attribute (trace_id, span_id) index | `e7961d435b`, `fefc531b0f` | gap |
| notkadez | Drop the redundant log-attribute (log_id) index | `54d96264bc`, `288ece960a` | gap |

<a id="fix-store-search-index-migration"></a>

## `store/search-index-migration`

search index schema changes could not migrate or reopen safely

2 changes in 1 forks: [msutkowski](by-fork/msutkowski.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Key search indexes on rowid, migrate once, reopen after reset | `c9cef38dae` | gap |
| msutkowski | Rebuild trace summaries in a single transaction | `0e2ed659f7` | gap |

<a id="fix-store-sql-param-limit"></a>

## `store/sql-param-limit`

large exports exceeded the SQLite statement parameter limit

2 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Bind SQL lists as one JSON parameter | `ce0c446fd7`, `b94957cbfa` | gap |
| UsefulSoftwareCo | Test exports larger than one statement's parameters | `15bcdea051`, `7cbec5a924` | gap |

<a id="fix-daemon-identity-locale"></a>

## `daemon/identity-locale`

process identity depended on the caller's locale, so live daemons looked stale

1 changes in 1 forks: [jyecusch](by-fork/jyecusch.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| jyecusch | Pin LC_ALL=C when reading daemon process identity via ps | `954c8c85c6` | gap |

<a id="fix-daemon-port-env"></a>

## `daemon/port-env`

MOTEL_OTEL_PORT/HOST were ignored by the daemon path

1 changes in 1 forks: [msutkowski](by-fork/msutkowski.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL | `7f27eaba4b` | gap |

<a id="fix-daemon-spawn-cwd"></a>

## `daemon/spawn-cwd`

the daemon was spawned with the wrong working directory

1 changes in 1 forks: [femitubosun](by-fork/femitubosun.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| femitubosun | Fix daemon spawn to resolve server entry from repo root | `01eb5299f8` | likely-present |

<a id="fix-daemon-startup"></a>

## `daemon/startup`

startup lifecycle logic lived inside the TUI module

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Move startup lifecycle helpers out of the TUI module | `6576d6d51e` | check |

<a id="fix-daemon-wrong-instance-stop"></a>

## `daemon/wrong-instance-stop`

stop could kill a daemon registered on a different URL

1 changes in 1 forks: [msutkowski](by-fork/msutkowski.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| msutkowski | Only stop the daemon registered on our own URL | `f89d77d775` | likely-present |

<a id="fix-ingest-base64-ids"></a>

## `ingest/base64-ids`

binary trace/span IDs arrived base64 and were stored verbatim

1 changes in 1 forks: [DomiR](by-fork/domir.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |

<a id="fix-ingest-diagnostics"></a>

## `ingest/diagnostics`

the ingest RPC path gave no debug signal when it stalled

1 changes in 1 forks: [hynj](by-fork/hynj.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Add debug logging across the worker RPC ingest paths | `6f00b71a1d` | gap |

<a id="fix-ingest-shutdown-race"></a>

## `ingest/shutdown-race`

the writer was closed before the worker handshake finished

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Wait for the worker handshake before closing the writer | `a77d4efa3a` | gap |

<a id="fix-ingest-status-codes"></a>

## `ingest/status-codes`

ingest failures returned an untyped error instead of 415/400/500

1 changes in 1 forks: [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Return typed HTTP statuses on OTLP ingest failures | `77a674e6d5` | gap |

<a id="fix-platform-nix"></a>

## `platform/nix`

there was no Nix or Home Manager packaging

1 changes in 1 forks: [isaac-renner](by-fork/isaac-renner.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| isaac-renner | Add flake-based Nix packaging for Home Manager | `c1d5c49595` | gap |

<a id="fix-platform-windows"></a>

## `platform/windows`

process identity had no Windows implementation

1 changes in 1 forks: [davemooreuws](by-fork/davemooreuws.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| davemooreuws | Give processIdentity a real Windows implementation via kernel32 FFI | `f404acd0bc` | gap |

<a id="fix-query-ai-index"></a>

## `query/ai-index`

AI-call queries had no index and scanned spans

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Add a partial index for AI-call span queries | `237ec7722c`, `21f7996cd9`, `0afcd97e2e` | gap |

<a id="fix-query-event-loop-blocking"></a>

## `query/event-loop-blocking`

telemetry queries ran on the HTTP event loop and could not be cancelled

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound query work and terminate cancelled SQLite readers | `ac8dde6d02`, `22c701b79b` | gap |

<a id="fix-query-facet-cost"></a>

## `query/facet-cost`

facet queries scanned without a bound

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Bound log-service and attribute-key facet cost | `561364e815`, `1ff452fae6`, `0e92a564f9` | gap |

<a id="fix-query-filter-validation"></a>

## `query/filter-validation`

malformed attribute-filter operands were accepted until query time

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Reject malformed attribute-filter operands at parse time | `c0c7778eab` | gap |

<a id="fix-query-log-lookback"></a>

## `query/log-lookback`

ID-scoped log lookups dropped logs outside the default lookback

1 changes in 1 forks: [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-query-missing-parent"></a>

## `query/missing-parent`

an empty parent span id was persisted as '' instead of NULL

1 changes in 1 forks: [chiefnoah](by-fork/chiefnoah.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| chiefnoah | Persist an empty OTLP parent span id as NULL | `57244c9717` | gap |

<a id="fix-query-process-warm"></a>

## `query/process-warm`

caller aborts tore down the query process

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Keep the query process warm on caller aborts | `d50de2a066`, `5c5d7beb49`, `88612b3cdf` | gap |

<a id="fix-query-service-list-scan"></a>

## `query/service-list-scan`

listing services scanned the whole span table

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | List services with an index skip-scan | `f756be90a0`, `9dc6813120` | gap |

<a id="fix-query-span-filters"></a>

## `query/span-filters`

span search could not filter by duration or sort by it

1 changes in 1 forks: [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Add duration filter and sort to span search | `dbe302d29a` | check |

<a id="fix-store-eviction-order"></a>

## `store/eviction-order`

eviction deleted by rowid order instead of the oldest telemetry

1 changes in 1 forks: [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Evict the oldest telemetry first under size pressure | `8406402b53`, `3a9da82222`, `624c3139bd` | gap |

<a id="fix-store-orphan-sweep"></a>

## `store/orphan-sweep`

deleting logs left orphaned rows behind

1 changes in 1 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Sweep log orphans inside each log-deleting eviction batch | `770fe2cccc` | check |

<a id="fix-tooling-formatting"></a>

## `tooling/formatting`

formatting was inconsistent across the repo

1 changes in 1 forks: [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| tim-smart | Reformat the whole repo with prettier | `6212f7d9b7` | check |

<a id="fix-ui-clipboard"></a>

## `ui/clipboard`

copying used pbcopy, so it failed off macOS

1 changes in 1 forks: [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="fix-ui-detail-layout"></a>

## `ui/detail-layout`

trace and log detail were cramped and lost state on navigation

1 changes in 1 forks: [endalk200](by-fork/endalk200.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Rework web trace/log detail views into an expandable log table and bottom span inspector | `bf426b54a0` | gap |

<a id="fix-ui-lan-access"></a>

## `ui/lan-access`

the web dev server bound to loopback only

1 changes in 1 forks: [hynj](by-fork/hynj.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Expose the Vite web dev server on all interfaces | `97589cbbec` | gap |

<a id="fix-ui-live-refresh"></a>

## `ui/live-refresh`

the web UI never updated without a reload

1 changes in 1 forks: [PepijnSenders](by-fork/pepijnsenders.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| PepijnSenders | Add decaying live polling to the web trace list and detail pages | `6ad9a6cdf0` | check |

<a id="fix-ui-spa-deeplink"></a>

## `ui/spa-deeplink`

/trace/:id returned the old HTML page instead of the SPA

1 changes in 1 forks: [PepijnSenders](by-fork/pepijnsenders.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| PepijnSenders | Drop the HTML trace page so /trace/:id serves the SPA | `25b534908f` | gap |
