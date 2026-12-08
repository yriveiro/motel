# Port backlog for `yriveiro/motel`

Base: **`3118621` — v0.2.8**, which is both upstream `kitlangton/motel` `main` and
`yriveiro/motel` `main` as of 2026-12-08. Nothing here is applied, and nothing here was
built or tested.

Each item names the fork, the commits, and the reason. "Absent upstream" means a
`git grep` over the `3118621` tree found no such code — the commands are at the end.

---

## 0. Prerequisite — move Effect out of beta

Upstream pins `effect 4.0.0-beta.90`. Six forks migrated past it, and the migration
rewrites module paths (`effect/unstable/*`), `TaggedErrorClass`, and the worker RPC
codec — so port it **before** anything that touches `src/services/`, or you will
rebase every store patch twice.

| order | source | commits | why this one |
| --- | --- | --- | --- |
| 1 | [fbehrens](by-fork/fbehrens.md) | `d506917d2c` | Starts exactly at `3118621` (beta.90 → 4.0.1), adds `src/services/rpcSchema.ts` so the worker codec stops rejecting `Date`/`undefined` |
| 2 | [maxandron](by-fork/maxandron.md) | `7a24896e2c` | Same start point, beta.90 → 4.0.5, and its parent is verified to be `3118621` |
| 3 | [timothy-taylor](by-fork/timothy-taylor.md) | `fd73df1188`, `8949aa0f69` | beta.90 → 4.0.1 → 4.0.5, same `rpcSchema.ts` shape, kept as the second opinion |
| 4 | [fbehrens](by-fork/fbehrens.md) | `6ff6de6433` | 4.0.1 → 4.1.5 + language-service 0.87.5, once step 1 is green |
| ref | [aryasaatvik](by-fork/aryasaatvik.md) | `4df88a85a4` … `fce2bd16a9` | The full chain to 4.1.2 with a release per step. Use it as the map of API drift fixes, not as the patch (it sits on a rebased history) |
| ref | [meeladdawood](by-fork/meeladdawood.md) | `e3b6995bcc` | beta.90 → rc.112. It shows which `McpProtocol` and `Schema.Unknown` sites move |

Skip: `notkadez`, `phall1` — both patch **beta.66** service-tag access, older than upstream.

## 1. Ingest — verified gaps

| source | commits | change |
| --- | --- | --- |
| [femitubosun](by-fork/femitubosun.md) | `9a79d602` | gzip OTLP bodies, with a daemon-level test. [phall1](by-fork/phall1.md) `634e074e` is the alternative — pick one, they collide in `readOtlpBody` |
| [phall1](by-fork/phall1.md) | `77a674e6` | Typed ingest statuses: 415 with a protocol hint, 400 on parse failure, 500 otherwise. Upstream returns an untyped failure |
| [DomiR](by-fork/domir.md) | `0df85ff6` | Base64 binary-ID tolerance. **Upstream already normalizes IDs** (`normalizeOtlpBinaryId`), so port only the base64 round-trip check and the mixed-case test if upstream's acceptance is narrower |

Do **not** port protobuf decoders: upstream `3118621` already ships `src/otlpProtobuf.ts`
with `decodeProtobufTraces`/`decodeProtobufLogs` and content-type dispatch in
`readOtlpBody`. The four forks that "add" it (Actabl `48019f56`, DomiR, phall1 `b07e851d`,
sms-swe `06663d39`) are writing a second decoder against a tree that has one.

## 2. Size retention — three implementations of one problem

Upstream has `MOTEL_OTEL_MAX_DB_SIZE_MB` and a single eviction pass. All three forks
below independently found that pass insufficient. **Pick one model, borrow the tests.**

| source | commits | what it adds |
| --- | --- | --- |
| [aryasaatvik](by-fork/aryasaatvik.md) | `8406402b` `3a9da822` `624c3139` | Oldest-first ordering under size pressure |
| [aryasaatvik](by-fork/aryasaatvik.md) | `d9aec4cb` `17c9c707` `b0b73461` `9ed236ab` `4980d5ad` | Bounded retention work, PASSIVE checkpoints so readers are not blocked |
| [aryasaatvik](by-fork/aryasaatvik.md) | `a77d4efa` | Wait for the writer handshake before closing it on shutdown |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | `e65842b8` | Evict to a low-water mark, not once per export (the hysteresis model) |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | `5d946410` | Refuse exports while over the bound, and commit each eviction pass atomically |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | `15d8fbd0` | Bound eviction batches by span count |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | `92c9ee42` `c17e619e` | The tests the other two lack: low-water stop, full store through an idle trickle |
| [msutkowski](by-fork/msutkowski.md) | `56c3d5c4` `f2258b97` `3d03f890` | SQLITE_BUSY survival, retention moved into the ingest worker, 95% → 90% band |

Recommended shape: aryasaatvik's ordering and checkpoint work, UsefulSoftwareCo's
low-water acceptance tests, msutkowski's worker offload for the write path.

## 3. Query cost at scale — absent upstream

| source | commits | change |
| --- | --- | --- |
| [aryasaatvik](by-fork/aryasaatvik.md) | `f756be90` `9dc68131` | `listServices` via index skip-scan |
| [aryasaatvik](by-fork/aryasaatvik.md) | `561364e8` `1ff452fa` `0e92a564` | Bound log-service and attribute-key facet cost |
| [aryasaatvik](by-fork/aryasaatvik.md) | `ac8dde6d` `22c701b7` | Bound query work and terminate cancelled SQLite readers |
| [aryasaatvik](by-fork/aryasaatvik.md) | `d50de2a0` `5c5d7beb` `88612b3c` | Keep the query process warm across caller aborts |
| [aryasaatvik](by-fork/aryasaatvik.md) | `237ec772` `21f7996c` `0afcd97e` | Partial index for AI-call queries |
| [notkadez](by-fork/notkadez.md) | `c1b5b79d` `fe7c6109` | Repair and version the FTS search indexes |
| [msutkowski](by-fork/msutkowski.md) | `c9cef38d` `0e2ed659` | Search indexes keyed on rowid, one-shot migration, trace summaries in a transaction |

## 4. Daemon and service management

| source | commits | change |
| --- | --- | --- |
| [msutkowski](by-fork/msutkowski.md) | `7f27eaba` | Honour `MOTEL_OTEL_PORT`/`HOST` before `config.ts` evaluates; adopts a running daemon's URL. Bundles `/api/db-stats`, `motel reset`, protobuf and gzip — split before porting |
| [msutkowski](by-fork/msutkowski.md) | `f89d77d7` | `stop` only kills the daemon registered on our own URL |
| [jyecusch](by-fork/jyecusch.md) | `954c8c85` | Pin `LC_ALL=C` for `ps` process identity — fixes live daemons being pruned as stale under another locale |
| [aryasaatvik](by-fork/aryasaatvik.md) | `ae1a425c` `70285a58` + 7 follow-ups, squashed `b741ae24` | macOS LaunchAgent: `motel service` subcommands, plist rendering, fail-closed ownership, bootout-before-replace. Largest single feature in the catalog |

## 5. Web UI

| source | commits | change |
| --- | --- | --- |
| [PepijnSenders](by-fork/pepijnsenders.md) | `6ad9a6cd` | Decaying live polling on the trace list and detail pages |
| [PepijnSenders](by-fork/pepijnsenders.md) | `25b53490` | Drop the HTML trace page so `/trace/:id` hits the SPA fallback |
| [endalk200](by-fork/endalk200.md) | `bf426b54` | Expandable log table, URL-backed span/tab/log state, bottom span inspector, responsive waterfall labels |
| [tim-smart](by-fork/tim-smart.md) | `32476c59` | TUI selects the first service that actually has traces |
| [phall1](by-fork/phall1.md) | `8614cc21` | Cross-platform clipboard backends (upstream only shells out to `pbcopy`) |

## 6. Platform and packaging — decide, do not patch

| source | commits | change |
| --- | --- | --- |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | `173a24d1` (28 files) | Run the collector on workerd behind a Durable Object, with its own SQL adapter and bound tests |
| [isaac-renner](by-fork/isaac-renner.md) | `c1d5c495` | Nix flake / Home Manager packaging |
| [davemooreuws](by-fork/davemooreuws.md) | `f404acd0` | Windows `processIdentity` via kernel32 FFI |
| [chiefnoah](by-fork/chiefnoah.md) | `57244c97` | Empty OTLP `parentSpanId` → NULL (one line) |
| [julianarchila](by-fork/julianarchila.md) | `3e7f8c65` | AI-call detection across GenAI semconv variants — upstream detects `gen_ai.*` already, so read both before choosing |
| [tim-smart](by-fork/tim-smart.md) | `f7ceb6aa` | CORS on the local HTTP server |

## 7. Do not port — upstream already has it

Verified in the `3118621` tree, not inferred:

| fork | commit | why |
| --- | --- | --- |
| stephanschubert | `aedc8ee6` | `explicitServiceName` precedence is already in `src/config.ts` and `src/ui/atoms.ts` (upstream `210a301`) |
| endalk200 | `170809b3` | `severity_text = ? COLLATE NOCASE` and the nocase index are already in `TelemetryStore.ts` (upstream `1cd0065`) |
| Actabl, DomiR, phall1, sms-swe | see §1 | protobuf ingest is already shipped: `src/otlpProtobuf.ts`, `readOtlpBody` |
| notkadez, phall1 | `00e107ac`, `a300751b` | beta.66 service-tag access, and upstream is past it |
| femitubosun | `01eb5299` | daemon spawn resolution superseded by upstream `5d50816` (`config.serverEntry`) |
| phall1 | `dbe302d2` | `minDurationMs` already exists in `httpApi.ts`; only the sort half is new |

## Evidence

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

The per-change `upstream check` column in [data/catalog.tsv](data/catalog.tsv) is a weaker
signal: the share of added lines that already appear somewhere in that tree. It is right
about merged work and wrong about rewrites — the four protobuf forks read `gap` there while
upstream plainly has the feature. Trust the greps above over the ratio.
