# Cross-fork overlap

Two different relations are recorded here, and they are not the same thing:

- **Exact duplicate** — the same diff, identical `git patch-id`, different commit SHA.
- **Shared capability** — different diffs that solve the same problem. These are competing
  implementations: pick one, port it, and close the others. This is where most of the overlap is.

Every entry below also carries the tag inline in its fork document.

## Shared capabilities

<a id="effect-upgrade"></a>

### `effect-upgrade` — Effect upgrade: deps, module paths, API renames, layer composition

Implemented in 8 forks: [aryasaatvik](by-fork/aryasaatvik.md), [fbehrens](by-fork/fbehrens.md), [jyecusch](by-fork/jyecusch.md), [maxandron](by-fork/maxandron.md), [meeladdawood](by-fork/meeladdawood.md), [notkadez](by-fork/notkadez.md), [phall1](by-fork/phall1.md), [timothy-taylor](by-fork/timothy-taylor.md)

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

### `retention` — Size retention: low-water eviction, oldest-first, batches, repair, orphan sweep

Implemented in 3 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [aryasaatvik](by-fork/aryasaatvik.md), [msutkowski](by-fork/msutkowski.md)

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

### `async-ingest-worker` — AsyncIngest worker scope, lifecycle and RPC client

Implemented in 6 forks: [Actabl](by-fork/actabl.md), [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [aryasaatvik](by-fork/aryasaatvik.md), [chiefnoah](by-fork/chiefnoah.md), [hynj](by-fork/hynj.md), [tim-smart](by-fork/tim-smart.md)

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

### `fts-search-index` — FTS5 search index: schema, triggers, repair, versioning

Implemented in 3 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [msutkowski](by-fork/msutkowski.md), [notkadez](by-fork/notkadez.md)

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

### `otlp-protobuf` — OTLP protobuf ingest + binary ID normalization

Implemented in 4 forks: [Actabl](by-fork/actabl.md), [DomiR](by-fork/domir.md), [phall1](by-fork/phall1.md), [sms-swe](by-fork/sms-swe.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Decode OTLP trace and log exports from protobuf | `48019f5639` | gap |
| Actabl | Test protobuf and JSON ingest equivalence end to end | `f5b856eec6` | gap |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | likely-present |
| phall1 | Decode OTLP protobuf bodies on ingest | `b07e851d70` | gap |
| sms-swe | Accept OTLP protobuf bodies on the ingest endpoints | `06663d3955` | gap |

<a id="daemon-startup"></a>

### `daemon-startup` — Daemon spawn, repo-root resolution, startup lock

Implemented in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [femitubosun](by-fork/femitubosun.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Route TUI conflict recovery through the service | `750de55667` | gap |
| aryasaatvik | Fail closed when service inspection errors | `38623be0a9` | gap |
| aryasaatvik | Move startup lifecycle helpers out of the TUI module | `6576d6d51e` | check |
| aryasaatvik | Refuse recovery while a service definition exists | `54cc2faa2b` | gap |
| femitubosun | Fix daemon spawn to resolve server entry from repo root | `01eb5299f8` | likely-present |

<a id="ingest-http-body"></a>

### `ingest-http-body` — Ingest body decoding: content-type dispatch, gzip, JSON

Implemented in 4 forks: [Actabl](by-fork/actabl.md), [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [femitubosun](by-fork/femitubosun.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| Actabl | Negotiate protobuf vs JSON on OTLP HTTP ingest | `05c61ca1a8` | gap |
| UsefulSoftwareCo | Count every unstored export and hold the size bound per export | `c9422c309f` | gap |
| femitubosun | Accept gzip-compressed OTLP ingest bodies | `9a79d602a6` | gap |
| phall1 | Accept gzip-compressed OTLP bodies | `634e074e37` | gap |

<a id="http-api-surface"></a>

### `http-api-surface` — HTTP API surface: schemas, extraction, cors, middleware, openapi

Implemented in 2 forks: [hynj](by-fork/hynj.md), [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| hynj | Expose the Vite web dev server on all interfaces | `97589cbbec` | gap |
| tim-smart | Serve CORS headers from the local HTTP server | `f7ceb6aac1` | gap |
| tim-smart | Resolve services once in the HTTP API group builder | `535f4e7e30` | check |
| tim-smart | Decode query params and errors through HttpApi schemas | `3f2f13e4b4` | gap |

<a id="attribute-index"></a>

### `attribute-index` — Drop/keep span and log attribute lookup indexes

Implemented in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [notkadez](by-fork/notkadez.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Reject malformed attribute-filter operands at parse time | `c0c7778eab` | gap |
| notkadez | Drop the redundant span-attribute (trace_id, span_id) index | `e7961d435b`, `fefc531b0f` | gap |
| notkadez | Drop the redundant log-attribute (log_id) index | `54d96264bc`, `288ece960a` | gap |

<a id="worker-rpc-codec"></a>

### `worker-rpc-codec` — Worker RPC codec: structured clone vs JSON, schema

Implemented in 2 forks: [UsefulSoftwareCo](by-fork/usefulsoftwareco.md), [aryasaatvik](by-fork/aryasaatvik.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| UsefulSoftwareCo | Deep-copy query worker results; republish as @executor-js/motel | `5ae4219af4` | likely-present |
| aryasaatvik | Upgrade Effect beta.90 to 4.0.0-beta.101 | `ff05082c52` | gap |

<a id="ai-call-index"></a>

### `ai-call-index` — AI-call partial index and AI query routing

Implemented in 2 forks: [aryasaatvik](by-fork/aryasaatvik.md), [notkadez](by-fork/notkadez.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| aryasaatvik | Add a partial index for AI-call span queries | `237ec7722c`, `21f7996cd9`, `0afcd97e2e` | gap |
| notkadez | Document the AI text-search key alias and pin it with a test | `2773e6ee16`, `2d90a5d9a8` | gap |

<a id="log-severity"></a>

### `log-severity` — Log severity casing and fallback

Implemented in 2 forks: [endalk200](by-fork/endalk200.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| endalk200 | Normalize log severity casing across store queries and web badges | `170809b325` | likely-present |
| phall1 | Fix clipboard, ID-scoped log lookback and severity fallback | `8614cc2133` | gap |

<a id="ai-call-detection"></a>

### `ai-call-detection` — AI call detection across semantic conventions

Implemented in 2 forks: [julianarchila](by-fork/julianarchila.md), [phall1](by-fork/phall1.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| julianarchila | Detect AI calls from GenAI semantic convention attributes | `3e7f8c6511` | gap |
| phall1 | Support OTel GenAI semconv in AI call queries | `997eb27c66` | gap |

<a id="daemon-registry"></a>

### `daemon-registry` — Daemon instance registry: identity, liveness, env adoption

Implemented in 2 forks: [jyecusch](by-fork/jyecusch.md), [msutkowski](by-fork/msutkowski.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| jyecusch | Pin LC_ALL=C when reading daemon process identity via ps | `954c8c85c6` | gap |
| msutkowski | Only stop the daemon registered on our own URL | `f89d77d775` | likely-present |

<a id="tui"></a>

### `tui` — TUI: service selection, data loading, polling

Implemented in 2 forks: [stephanschubert](by-fork/stephanschubert.md), [tim-smart](by-fork/tim-smart.md)

| fork | change | commits | upstream check |
| --- | --- | --- | --- |
| stephanschubert | Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service | `aedc8ee644` | likely-present |
| tim-smart | Select the first service that actually has traces | `32476c590a` | gap |

## Exact duplicates

### Across forks

Same diff, same `git patch-id`, two commits in two forks.

| patch-id | forks | subject | commits |
| --- | --- | --- | --- |
| `21e783fada` | phall1 · sms-swe | Add OTLP protobuf ingest support | `b07e851d70` · `06663d3955` |
| `13cfe52a6a` | fbehrens · timothy-taylor | chore(deps): update effect to 4.0.1 | `d506917d2c` · `fd73df1188` |

### Within one fork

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
