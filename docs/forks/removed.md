# Removed from the catalog — already implemented at the fork point

Baseline: `3118621`, which is both the upstream tip and the commit `yriveiro/motel` forked.
An entry is removed only when the base tree already contains an equivalent implementation,
or when the base has moved past the fork's approach. Everything else is kept, including
changes the base partly covers — those list what is still missing under `still missing`.

12 changes removed, 146 kept.

| fork | change | commits | verdict | evidence | still missing from base |
| --- | --- | --- | --- | --- | --- |
| Actabl | Keep AsyncIngest worker in a dedicated child scope | `ed26859eb5` | implemented — the base already does this | src/services/AsyncIngest.ts:58-70 cachedInvalidateWithTTL + forkScoped + Scope.fork + buildWithScope | salvage: src/services/AsyncIngest.test.ts, the base has no AsyncIngest test at all |
| Actabl | Decode OTLP trace and log exports from protobuf | `48019f5639` | implemented — the base already does this | src/otlpProtobuf.ts:31/:34 decoders, src/otlp.test.ts:37 covers both signals | salvage: src/otlpProtobuf.test.ts pins events, bytesValue->base64, kvlist/array values, parentSpanId and status.message, which the base's otlp.test.ts never asserts |
| chiefnoah | Keep the ingest worker pool alive for the whole service lifetime | `b5c0029be0` | implemented — the base already does this | src/services/AsyncIngest.ts:59-65 Scope.fork child scope, plus :74/:78 error invalidation the diff lacks | none |
| DomiR | Accept OTLP/HTTP protobuf ingest and normalize base64 IDs | `0df85ff68c` | implemented — the base already does this | src/otlpProtobuf.ts + src/otlp.ts:normalizeOtlpBinaryId (accepts hex, mixed-case, round-trip base64) | none |
| femitubosun | Fix daemon spawn to resolve server entry from repo root | `01eb5299f8` | implemented — the base already does this | src/daemon.ts:108 resolves workdir, :385 `cwd: config.workdir` | none |
| phall1 | Decode OTLP protobuf bodies on ingest | `b07e851d70` | implemented — the base already does this | src/localServer.ts:62/:71 plus src/otlpProtobuf.ts:31/:34 | salvage: protobuf is undocumented in base README, skills/motel-debug/SKILL.md:19, src/instructions.ts:10 and the two OpenAPI ingest descriptions; also carries otlpProtobuf.test.ts |
| sms-swe | Accept OTLP protobuf bodies on the ingest endpoints | `06663d3955` | implemented — the base already does this | src/localServer.ts:62 readOtlpBody; exact duplicate of b07e851d by patch-id | salvage: same docs and otlpProtobuf.test.ts as b07e851d |
| stephanschubert | Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service | `aedc8ee644` | implemented — the base already does this | src/config.ts:26 explicitServiceName; src/ui/atoms.ts:80 uses it first | none |
| tim-smart | Hold the ingest worker client in one scoped fiber | `40973ff293` | implemented — the base already does this | src/services/AsyncIngest.ts:70 forkScoped getClient, :72/:76 flatMap(getClient) | none |
| notkadez | Port Effect 4.0.0-beta.66 service-tag access | `00e107acfa` | superseded — the base moved past it | `git grep 'asEffect()' 3118621 -- src` returns nothing | none |
| phall1 | Support Effect beta 66 service access | `a300751b97` | superseded — the base moved past it | `git grep 'asEffect()' 3118621 -- src` returns nothing | none |
| tim-smart | Recreate the ingest RPC client per acquisition via RcRef | `ad53592429` | superseded — the base moved past it | src/services/AsyncIngest.ts:70 forkScoped getClient; no RcRef in base | salvage: prettier config + devDependency, .direnv ignore, Effect.fn -> Effect.withSpan in daemon.ts (base still has Effect.fn at :459/:468/:474) |

## Kept despite partial overlap

The base implements the headline, but the diff also carries work the base lacks.
These stay in the catalog; the extra work is named so it is not lost when the port is done.

| fork | change | commits | base already has | still missing from base |
| --- | --- | --- | --- | --- |
| Actabl | Negotiate protobuf vs JSON on OTLP HTTP ingest | `05c61ca1a8` | content-type negotiation is in the base, the response side is not | protobuf success/error response encoding, 415 for unknown media types, 400 for malformed bodies, exact media-type parsing |
| endalk200 | Normalize log severity casing across store queries and web badges | `170809b325` | store-side NOCASE is in the base, the web badge normalization is not | web SeverityBadge still needs case normalization |
| phall1 | Add duration filter and sort to span search | `dbe302d29a` | minDurationMs is already in the base; the duration sort is not | sort=duration_desc\|start_desc end to end (httpApi, localServer, mcp, motelClient, TelemetryStore) |

## Salvage — work inside a removed change that the base lacks

These changes are not port work, but their diff carries something real. Each line is a
small standalone task, not a reason to port the whole commit.

- **Actabl ed26859e** — src/services/AsyncIngest.test.ts, the base has no AsyncIngest test at all
- **Actabl 48019f56** — src/otlpProtobuf.test.ts pins events, bytesValue->base64, kvlist/array values, parentSpanId and status.message, which the base's otlp.test.ts never asserts
- **phall1 b07e851d** — protobuf is undocumented in base README, skills/motel-debug/SKILL.md:19, src/instructions.ts:10 and the two OpenAPI ingest descriptions; also carries otlpProtobuf.test.ts
- **sms-swe 06663d39** — same docs and otlpProtobuf.test.ts as b07e851d
- **tim-smart ad535924** — prettier config + devDependency, .direnv ignore, Effect.fn -> Effect.withSpan in daemon.ts (base still has Effect.fn at :459/:468/:474)
