# Backlog

114 tasks, one per logical change, each with a patch under `patches/`.
Issue bodies are mirrored in the repository's issue tracker.

| id | task | area | applies |
| --- | --- | --- | --- |
| B-001 | Upgrade Effect beta.90 to 4.0.0-beta.101 | deps | yes |
| B-002 | Pin @effect/platform-node-shared in the packaged dependency set | deps | no |
| B-003 | Upgrade Effect beta.101 to 4.0.0-rc.110 | deps | no |
| B-004 | Bump Effect from 4.0.0-beta.90 to 4.0.0-rc.112 and fix the API drift | deps | yes |
| B-005 | Upgrade Effect rc.112 to 4.0.0-rc.117 | deps | no |
| B-006 | Pin @effect/platform-node-shared to the pinned effect beta | deps | yes |
| B-007 | Upgrade Effect rc.117 to stable 4.0.0 | deps | no |
| B-008 | Bump Effect from 4.0.0-beta.90 to 4.0.1 and migrate to stable module paths | deps | yes |
| B-009 | Migrate Effect 4.0.0-beta.90 to stable 4.0.1 API surface | deps | yes |
| B-010 | Upgrade Effect from 4.0.0-beta.90 to 4.0.5 and migrate off `effect/unstable/*` | deps | yes |
| B-011 | Bump Effect 4.0.1 to 4.0.5 | deps | no |
| B-012 | Require Bun 1.4.4 for tooling and runtime | platform | no |
| B-013 | Upgrade Effect family 4.0.0 to 4.1.2 | deps | no |
| B-014 | Accept compatible Effect 4.x releases with ^4.1.2 | deps | no |
| B-015 | Bump Effect 4.0.1 to 4.1.5 and language-service to 0.87.5 | deps | no |
| B-016 | Negotiate protobuf vs JSON on OTLP HTTP ingest | ingest | no |
| B-017 | Test protobuf and JSON ingest equivalence end to end | tests | no |
| B-018 | Accept gzip-compressed OTLP ingest bodies | ingest | no |
| B-019 | Add debug logging across the worker RPC ingest paths | ingest | no |
| B-020 | Return typed HTTP statuses on OTLP ingest failures | ingest | no |
| B-021 | Accept gzip-compressed OTLP bodies | ingest | no |
| B-022 | Wait for ingest readiness and stop churning the writer | ingest | no |
| B-023 | Expose cached ingest readiness and contention diagnostics | ingest | no |
| B-024 | Keep collector workers alive after request cancellation | ingest | no |
| B-025 | Wait for the worker handshake before closing the writer | ingest | no |
| B-026 | Bound collector memory, ingest queue and stored spans | ingest | no |
| B-027 | Count every unstored export and hold the size bound per export | ingest | no |
| B-028 | Hold the bound for every ingest route and never wedge on running traces | store | no |
| B-029 | Repair and version the FTS search indexes | store | no |
| B-030 | Drop the redundant span-attribute (trace_id, span_id) index | store | yes |
| B-031 | Drop the redundant log-attribute (log_id) index | store | no |
| B-032 | Survive retention SQLITE_BUSY, bound eviction, shed ingest | store | no |
| B-033 | Bound retention work and defer checkpoints for readers | store | no |
| B-034 | Bind SQL lists as one JSON parameter | store | no |
| B-035 | Test exports larger than one statement's parameters | tests | no |
| B-036 | Evict down to a low-water mark instead of once per export | store | no |
| B-037 | Rewrite a span's attribute rows only on re-export | store | no |
| B-038 | Test spans an export sends again | tests | no |
| B-039 | Test that eviction stops at the low-water mark | tests | no |
| B-040 | Evict down to a low-water mark instead of once per export | store | no |
| B-041 | Delete operation index rows only for re-exported spans | store | no |
| B-042 | Delete operation index rows only for re-exported spans | store | no |
| B-043 | Move retention into the ingest worker and bound each pass | store | no |
| B-044 | Key search indexes on rowid, migrate once, reopen after reset | search | no |
| B-045 | Evict from 95% down to 90% of the size cap | store | no |
| B-046 | Rebuild trace summaries in a single transaction | store | no |
| B-047 | Bound span search replacement and legacy mapping repair | search | no |
| B-048 | Evict the oldest telemetry first under size pressure | store | no |
| B-049 | Persist the drain flag so a full store keeps draining | store | no |
| B-050 | Test a full store through an idle trickle of exports | tests | no |
| B-051 | Store a resent span once instead of rewriting it | store | no |
| B-052 | Bound eviction batches by spans and skip identical resends | store | no |
| B-053 | Refuse exports while over the bound and commit each pass at once | store | no |
| B-054 | Sweep log orphans inside each log-deleting eviction batch | store | no |
| B-055 | Persist an empty OTLP parent span id as NULL | store | no |
| B-056 | Support OTel GenAI semconv in AI call queries | store | no |
| B-057 | Add duration filter and sort to span search | search | no |
| B-058 | Deep-copy query worker results | query | yes |
| B-059 | Fix detail endpoints failing on shared span objects | query | yes |
| B-060 | Detect AI calls from GenAI semantic convention attributes | store | yes |
| B-061 | Reject malformed attribute-filter operands at parse time | cli | no |
| B-062 | Bound query work and terminate cancelled SQLite readers | query | no |
| B-063 | List services with an index skip-scan | query | no |
| B-064 | Keep the query process warm on caller aborts | query | no |
| B-065 | Bound log-service and attribute-key facet cost | query | no |
| B-066 | Add a partial index for AI-call span queries | store | no |
| B-067 | Honor MOTEL_OTEL_PORT/HOST and adopt a running daemon's URL | daemon | no |
| B-068 | Add the LaunchAgent spec, plist renderer and manager | daemon | yes |
| B-069 | Expose the lifecycle as `motel service` subcommands | cli | no |
| B-070 | Fail closed when the service definition is divergent | daemon | no |
| B-071 | Restrict service management to macOS hosts | platform | no |
| B-072 | Require a target bootout before mutating the service | daemon | no |
| B-073 | Isolate the LaunchAgent from custom runtime directories | daemon | no |
| B-074 | Route TUI conflict recovery through the service | tui | no |
| B-075 | Fail closed when service inspection errors | tui | no |
| B-076 | Move startup lifecycle helpers out of the TUI module | tui | no |
| B-077 | Treat unknown launchctl state as an error | daemon | no |
| B-078 | Refuse recovery while a service definition exists | tui | no |
| B-079 | Load an equivalent unloaded definition instead of no-op | daemon | no |
| B-080 | Land the LaunchAgent branch as the change (squash merge) | daemon | no |
| B-081 | Stop a detached daemon when the service is unloaded | daemon | no |
| B-082 | Pin LC_ALL=C when reading daemon process identity via ps | daemon | yes |
| B-083 | Only stop the daemon registered on our own URL | daemon | no |
| B-084 | Carry retention settings into the LaunchAgent plist | daemon | no |
| B-085 | Serve CORS headers from the local HTTP server | query | no |
| B-086 | Resolve services once in the HTTP API group builder | query | no |
| B-087 | Decode query params and errors through HttpApi schemas | query | no |
| B-088 | Turn src/cli.ts query commands into Effect Command leaves | cli | yes |
| B-089 | Route the motel executable through one Effect command tree | cli | yes |
| B-090 | Add subprocess contract tests for the motel executable | tests | yes |
| B-091 | Build the CLI runtime layers once per run | cli | no |
| B-092 | Assert the Effect command tree in release validation | release | no |
| B-093 | Land the Effect CLI branch as the change (squash merge) | cli | yes |
| B-094 | Derive CLI version assertions from the manifest | tests | no |
| B-095 | Select the first service that actually has traces | tui | no |
| B-096 | Expose the Vite web dev server on all interfaces | web | yes |
| B-097 | Normalize log severity casing across store queries and web badges | store | no |
| B-098 | Rework web trace/log detail views into an expandable log table and bottom span inspector | web | yes |
| B-099 | Fix clipboard, ID-scoped log lookback and severity fallback | platform | no |
| B-100 | Add decaying live polling to the web trace list and detail pages | web | yes |
| B-101 | Drop the HTML trace page so /trace/:id serves the SPA | query | yes |
| B-102 | Run the collector on workerd behind a Durable Object | platform | yes |
| B-103 | Build web and workerd assets before running tests | tests | no |
| B-104 | Give processIdentity a real Windows implementation via kernel32 FFI | daemon | yes |
| B-105 | Test workerd memory, queue and retention bounds | tests | yes |
| B-106 | Reformat the whole repo with prettier | platform | no |
| B-107 | Document the AI text-search key alias and pin it with a test | docs | yes |
| B-108 | Adopt Tegami for changelog-driven local releases | release | no |
| B-109 | Automate Tegami publishing in GitHub Actions on rc.112 | release | no |
| B-110 | Allow release validation on non-tag workflows | release | no |
| B-111 | Align documented Bun requirement with engines.bun | docs | no |
| B-112 | Verify cancelled ingestion preserves concurrent writes | tests | yes |
| B-113 | Document every motel environment variable and URL resolution | docs | no |
| B-114 | Reconcile API, service and verification docs | docs | no |
