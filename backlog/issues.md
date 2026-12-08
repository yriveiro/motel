# Port tasks

114 tasks, one per logical change. Each has a patch under [patches/](patches/) and an issue in the tracker.

Filed: 114 of 114.

| id | issue | task | area | patch |
| --- | --- | --- | --- | --- |
| B-001 | [#1](https://github.com/yriveiro/motel/issues/1) | Upgrade Effect beta.90 to 4.0.0-beta.101 | `deps` | applies |
| B-002 | [#2](https://github.com/yriveiro/motel/issues/2) | Pin @effect/platform-node-shared in the packaged dependency set | `deps` | manual |
| B-003 | [#3](https://github.com/yriveiro/motel/issues/3) | Upgrade Effect beta.101 to 4.0.0-rc.110 | `deps` | manual |
| B-004 | [#4](https://github.com/yriveiro/motel/issues/4) | Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift | `deps` | applies |
| B-005 | [#5](https://github.com/yriveiro/motel/issues/5) | Upgrade Effect rc.112 to 4.0.0-rc.117 | `deps` | manual |
| B-006 | [#6](https://github.com/yriveiro/motel/issues/6) | Pin @effect/platform-node-shared to the pinned effect beta | `deps` | applies |
| B-007 | [#7](https://github.com/yriveiro/motel/issues/7) | Upgrade Effect rc.117 to stable 4.0.0 | `deps` | manual |
| B-008 | [#8](https://github.com/yriveiro/motel/issues/8) | Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths | `deps` | applies |
| B-009 | [#9](https://github.com/yriveiro/motel/issues/9) | Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface | `deps` | applies |
| B-010 | [#10](https://github.com/yriveiro/motel/issues/10) | Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*` | `deps` | applies |
| B-011 | [#11](https://github.com/yriveiro/motel/issues/11) | Bump Effect 4.0.1 to 4.0.5 | `deps` | manual |
| B-012 | [#12](https://github.com/yriveiro/motel/issues/12) | Require Bun 1.4.4 for tooling and runtime | `platform` | manual |
| B-013 | [#13](https://github.com/yriveiro/motel/issues/13) | Upgrade Effect family 4.0.0 to 4.1.2 | `deps` | manual |
| B-014 | [#14](https://github.com/yriveiro/motel/issues/14) | Accept compatible Effect 4.x releases with ^4.1.2 | `deps` | manual |
| B-015 | [#15](https://github.com/yriveiro/motel/issues/15) | Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5 | `deps` | manual |
| B-016 | [#16](https://github.com/yriveiro/motel/issues/16) | Negotiate protobuf vs JSON on OTLP HTTP ingest | `ingest` | manual |
| B-017 | [#17](https://github.com/yriveiro/motel/issues/17) | Test protobuf and JSON ingest equivalence end to end | `tests` | manual |
| B-018 | [#18](https://github.com/yriveiro/motel/issues/18) | Accept gzip-compressed OTLP ingest bodies | `ingest` | manual |
| B-019 | [#19](https://github.com/yriveiro/motel/issues/19) | Add debug logging across the worker RPC ingest paths | `ingest` | manual |
| B-020 | [#20](https://github.com/yriveiro/motel/issues/20) | Return typed HTTP statuses on OTLP ingest failures | `ingest` | manual |
| B-021 | [#21](https://github.com/yriveiro/motel/issues/21) | Accept gzip-compressed OTLP bodies | `ingest` | manual |
| B-022 | [#22](https://github.com/yriveiro/motel/issues/22) | Wait for ingest readiness and stop churning the writer | `ingest` | manual |
| B-023 | [#23](https://github.com/yriveiro/motel/issues/23) | Expose cached ingest readiness and contention diagnostics | `ingest` | manual |
| B-024 | [#24](https://github.com/yriveiro/motel/issues/24) | Keep collector workers alive after request cancellation | `ingest` | manual |
| B-025 | [#25](https://github.com/yriveiro/motel/issues/25) | Wait for the worker handshake before closing the writer | `ingest` | manual |
| B-026 | [#26](https://github.com/yriveiro/motel/issues/26) | Bound collector memory, ingest queue and stored spans | `ingest` | manual |
| B-027 | [#27](https://github.com/yriveiro/motel/issues/27) | Count every unstored export and hold the size bound per export | `ingest` | manual |
| B-028 | [#28](https://github.com/yriveiro/motel/issues/28) | Hold the bound for every ingest route and never wedge on running traces | `store` | manual |
| B-029 | [#29](https://github.com/yriveiro/motel/issues/29) | Repair and version the FTS search indexes | `store` | manual |
| B-030 | [#30](https://github.com/yriveiro/motel/issues/30) | Drop the redundant span-attribute (trace_id, span_id) index | `store` | applies |
| B-031 | [#31](https://github.com/yriveiro/motel/issues/31) | Drop the redundant log-attribute (log_id) index | `store` | manual |
| B-032 | [#32](https://github.com/yriveiro/motel/issues/32) | Survive retention SQLITE_BUSY, bound eviction, shed ingest | `store` | manual |
| B-033 | [#33](https://github.com/yriveiro/motel/issues/33) | Bound retention work and defer checkpoints for readers | `store` | manual |
| B-034 | [#34](https://github.com/yriveiro/motel/issues/34) | Bind SQL lists as one JSON parameter | `store` | manual |
| B-035 | [#35](https://github.com/yriveiro/motel/issues/35) | Test exports larger than one statement's parameters | `tests` | manual |
| B-036 | [#36](https://github.com/yriveiro/motel/issues/36) | Evict down to a low-water mark instead of once per export | `store` | manual |
| B-037 | [#37](https://github.com/yriveiro/motel/issues/37) | Rewrite a span's attribute rows only on re-export | `store` | manual |
| B-038 | [#38](https://github.com/yriveiro/motel/issues/38) | Test spans an export sends again | `tests` | manual |
| B-039 | [#39](https://github.com/yriveiro/motel/issues/39) | Test that eviction stops at the low-water mark | `tests` | manual |
| B-040 | [#40](https://github.com/yriveiro/motel/issues/40) | Evict down to a low-water mark instead of once per export | `store` | manual |
| B-041 | [#41](https://github.com/yriveiro/motel/issues/41) | Delete operation index rows only for re-exported spans | `store` | manual |
| B-042 | [#42](https://github.com/yriveiro/motel/issues/42) | Delete operation index rows only for re-exported spans | `store` | manual |
| B-043 | [#43](https://github.com/yriveiro/motel/issues/43) | Move retention into the ingest worker and bound each pass | `store` | manual |
| B-044 | [#44](https://github.com/yriveiro/motel/issues/44) | Key search indexes on rowid, migrate once, reopen after reset | `search` | manual |
| B-045 | [#45](https://github.com/yriveiro/motel/issues/45) | Evict from 95% down to 90% of the size cap | `store` | manual |
| B-046 | [#46](https://github.com/yriveiro/motel/issues/46) | Rebuild trace summaries in a single transaction | `store` | manual |
| B-047 | [#47](https://github.com/yriveiro/motel/issues/47) | Bound span search replacement and legacy mapping repair | `search` | manual |
| B-048 | [#48](https://github.com/yriveiro/motel/issues/48) | Evict the oldest telemetry first under size pressure | `store` | manual |
| B-049 | [#49](https://github.com/yriveiro/motel/issues/49) | Persist the drain flag so a full store keeps draining | `store` | manual |
| B-050 | [#50](https://github.com/yriveiro/motel/issues/50) | Test a full store through an idle trickle of exports | `tests` | manual |
| B-051 | [#51](https://github.com/yriveiro/motel/issues/51) | Store a resent span once instead of rewriting it | `store` | manual |
| B-052 | [#52](https://github.com/yriveiro/motel/issues/52) | Bound eviction batches by spans and skip identical resends | `store` | manual |
| B-053 | [#53](https://github.com/yriveiro/motel/issues/53) | Refuse exports while over the bound and commit each pass at once | `store` | manual |
| B-054 | [#54](https://github.com/yriveiro/motel/issues/54) | Sweep log orphans inside each log-deleting eviction batch | `store` | manual |
| B-055 | [#55](https://github.com/yriveiro/motel/issues/55) | Persist an empty OTLP parent span id as NULL | `store` | manual |
| B-056 | [#56](https://github.com/yriveiro/motel/issues/56) | Support OTel GenAI semconv in AI call queries | `store` | manual |
| B-057 | [#57](https://github.com/yriveiro/motel/issues/57) | Add duration filter and sort to span search | `search` | manual |
| B-058 | [#58](https://github.com/yriveiro/motel/issues/58) | Deep-copy query worker results | `query` | applies |
| B-059 | [#59](https://github.com/yriveiro/motel/issues/59) | Fix detail endpoints failing on shared span objects | `query` | applies |
| B-060 | [#60](https://github.com/yriveiro/motel/issues/60) | Detect AI calls from GenAI semantic convention attributes | `store` | applies |
| B-061 | [#61](https://github.com/yriveiro/motel/issues/61) | Reject malformed attribute-filter operands at parse time | `cli` | manual |
| B-062 | [#62](https://github.com/yriveiro/motel/issues/62) | Bound query work and terminate cancelled SQLite readers | `query` | manual |
| B-063 | [#63](https://github.com/yriveiro/motel/issues/63) | List services with an index skip-scan | `query` | manual |
| B-064 | [#64](https://github.com/yriveiro/motel/issues/64) | Keep the query process warm on caller aborts | `query` | manual |
| B-065 | [#65](https://github.com/yriveiro/motel/issues/65) | Bound log-service and attribute-key facet cost | `query` | manual |
| B-066 | [#66](https://github.com/yriveiro/motel/issues/66) | Add a partial index for AI-call span queries | `store` | manual |
| B-067 | [#67](https://github.com/yriveiro/motel/issues/67) | Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL | `daemon` | manual |
| B-068 | [#68](https://github.com/yriveiro/motel/issues/68) | Add the LaunchAgent spec, plist renderer and manager | `daemon` | applies |
| B-069 | [#69](https://github.com/yriveiro/motel/issues/69) | Expose the lifecycle as `motel service` subcommands | `cli` | manual |
| B-070 | [#70](https://github.com/yriveiro/motel/issues/70) | Fail closed when the service definition is divergent | `daemon` | manual |
| B-071 | [#71](https://github.com/yriveiro/motel/issues/71) | Restrict service management to macOS hosts | `platform` | manual |
| B-072 | [#72](https://github.com/yriveiro/motel/issues/72) | Require a target bootout before mutating the service | `daemon` | manual |
| B-073 | [#73](https://github.com/yriveiro/motel/issues/73) | Isolate the LaunchAgent from custom runtime directories | `daemon` | manual |
| B-074 | [#74](https://github.com/yriveiro/motel/issues/74) | Route TUI conflict recovery through the service | `tui` | manual |
| B-075 | [#75](https://github.com/yriveiro/motel/issues/75) | Fail closed when service inspection errors | `tui` | manual |
| B-076 | [#76](https://github.com/yriveiro/motel/issues/76) | Move startup lifecycle helpers out of the TUI module | `tui` | manual |
| B-077 | [#77](https://github.com/yriveiro/motel/issues/77) | Treat unknown launchctl state as an error | `daemon` | manual |
| B-078 | [#78](https://github.com/yriveiro/motel/issues/78) | Refuse recovery while a service definition exists | `tui` | manual |
| B-079 | [#79](https://github.com/yriveiro/motel/issues/79) | Load an equivalent unloaded definition instead of no-op | `daemon` | manual |
| B-080 | [#80](https://github.com/yriveiro/motel/issues/80) | Land the LaunchAgent branch as the change (squash merge) | `daemon` | manual |
| B-081 | [#81](https://github.com/yriveiro/motel/issues/81) | Stop a detached daemon when the service is unloaded | `daemon` | manual |
| B-082 | [#82](https://github.com/yriveiro/motel/issues/82) | Pin LC_ALL=C when reading daemon process identity via ps | `daemon` | applies |
| B-083 | [#83](https://github.com/yriveiro/motel/issues/83) | Only stop the daemon registered on our own URL | `daemon` | manual |
| B-084 | [#84](https://github.com/yriveiro/motel/issues/84) | Carry retention settings into the LaunchAgent plist | `daemon` | manual |
| B-085 | [#85](https://github.com/yriveiro/motel/issues/85) | Serve CORS headers from the local HTTP server | `query` | manual |
| B-086 | [#86](https://github.com/yriveiro/motel/issues/86) | Resolve services once in the HTTP API group builder | `query` | manual |
| B-087 | [#87](https://github.com/yriveiro/motel/issues/87) | Decode query params and errors through HttpApi schemas | `query` | manual |
| B-088 | [#88](https://github.com/yriveiro/motel/issues/88) | Turn src/cli.ts query commands into Effect Command leaves | `cli` | applies |
| B-089 | [#89](https://github.com/yriveiro/motel/issues/89) | Route the motel executable through one Effect command tree | `cli` | applies |
| B-090 | [#90](https://github.com/yriveiro/motel/issues/90) | Add subprocess contract tests for the motel executable | `tests` | applies |
| B-091 | [#91](https://github.com/yriveiro/motel/issues/91) | Build the CLI runtime layers once per run | `cli` | manual |
| B-092 | [#92](https://github.com/yriveiro/motel/issues/92) | Assert the Effect command tree in release validation | `release` | manual |
| B-093 | [#93](https://github.com/yriveiro/motel/issues/93) | Land the Effect CLI branch as the change (squash merge) | `cli` | applies |
| B-094 | [#94](https://github.com/yriveiro/motel/issues/94) | Derive CLI version assertions from the manifest | `tests` | manual |
| B-095 | [#95](https://github.com/yriveiro/motel/issues/95) | Select the first service that actually has traces | `tui` | manual |
| B-096 | [#96](https://github.com/yriveiro/motel/issues/96) | Expose the Vite web dev server on all interfaces | `web` | applies |
| B-097 | [#97](https://github.com/yriveiro/motel/issues/97) | Normalize log severity casing across store queries and web badges | `store` | manual |
| B-098 | [#98](https://github.com/yriveiro/motel/issues/98) | Rework web trace/log detail views into an expandable log table and bottom span inspector | `web` | applies |
| B-099 | [#99](https://github.com/yriveiro/motel/issues/99) | Fix clipboard, ID-scoped log lookback and severity fallback | `platform` | manual |
| B-100 | [#100](https://github.com/yriveiro/motel/issues/100) | Add decaying live polling to the web trace list and detail pages | `web` | applies |
| B-101 | [#101](https://github.com/yriveiro/motel/issues/101) | Drop the HTML trace page so /trace/:id serves the SPA | `query` | applies |
| B-102 | [#102](https://github.com/yriveiro/motel/issues/102) | Run the collector on workerd behind a Durable Object | `platform` | applies |
| B-103 | [#103](https://github.com/yriveiro/motel/issues/103) | Build web and workerd assets before running tests | `tests` | manual |
| B-104 | [#104](https://github.com/yriveiro/motel/issues/104) | Give processIdentity a real Windows implementation via kernel32 FFI | `daemon` | applies |
| B-105 | [#105](https://github.com/yriveiro/motel/issues/105) | Test workerd memory, queue and retention bounds | `tests` | applies |
| B-106 | [#106](https://github.com/yriveiro/motel/issues/106) | Reformat the whole repo with prettier | `platform` | manual |
| B-107 | [#107](https://github.com/yriveiro/motel/issues/107) | Document the AI text-search key alias and pin it with a test | `docs` | applies |
| B-108 | [#108](https://github.com/yriveiro/motel/issues/108) | Adopt Tegami for changelog-driven local releases | `release` | manual |
| B-109 | [#109](https://github.com/yriveiro/motel/issues/109) | Automate Tegami publishing in GitHub Actions on rc.112 | `release` | manual |
| B-110 | [#110](https://github.com/yriveiro/motel/issues/110) | Allow release validation on non-tag workflows | `release` | manual |
| B-111 | [#111](https://github.com/yriveiro/motel/issues/111) | Align documented Bun requirement with engines.bun | `docs` | manual |
| B-112 | [#112](https://github.com/yriveiro/motel/issues/112) | Verify cancelled ingestion preserves concurrent writes | `tests` | applies |
| B-113 | [#113](https://github.com/yriveiro/motel/issues/113) | Document every motel environment variable and URL resolution | `docs` | manual |
| B-114 | [#114](https://github.com/yriveiro/motel/issues/114) | Reconcile API, service and verification docs | `docs` | manual |

