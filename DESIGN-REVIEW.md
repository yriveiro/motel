# Motel TypeScript and Effect Design Review

Date: 2026-12-11. Status: design only. No motel code changed in this session.
Worktree: low-level-review, cut from origin/HEAD at 0baea75.
Method: sicko blunt review, operator censuses, source proofs, scratch probes.
Probes ran outside the repo on bun 1.4.5 with effect 4.2.1 pinned exact.
OpenCode reference pins effect 4.1.0. Treat OpenCode patterns as idiom only.

## The premise under attack

Claim: sync SQLite cannot be interrupted, so the query RPC must stay hand-rolled.
Verdict B: the wire gets types. The process lifecycle stays in spirit, not in form.
Fiber interruption is cooperative. A running sync call runs to completion.
Process or worker termination is the only abandonment mechanism mid-call.
Interruption before the call works. Interruption between calls works.

## Evidence for verdict B

- Effect.sync evaluates the thunk inline. Source: internal/effect.ts:1095-1103.
- Deferred interrupt is checked only between primitives. Source: internal/effect.ts:719-722.
- Timeout requests interruption and waits for finalizers. Source: Effect.ts:4920-4929.
- SqliteClient run executes a plain synchronous .all() call. Source: SqliteClient.ts:211.
- One semaphore permit guards the connection. Source: SqliteClient.ts:270.
- Readonly busy timeout is 15000ms. Query deadline is 5000ms. Source: TelemetryStore.ts:1288.
- RpcClient interrupt sends a wire Interrupt. Source: RpcClient.ts:430-437, 551-568.
- RpcServer applies interruptUnsafe to the handler fiber. Source: RpcServer.ts:226-230.

## Probe measurements

| Probe | Result |
| --- | --- |
| Worker.terminate during JS busy loop | returned in under 1ms, no completion message |
| Worker.terminate during blocked SELECT | returned in under 1ms, busy timeout 15000ms |
| Typed Rpc over Bun.spawn stdio | success and tagged error round-tripped in about 190ms |
| Client timeout during sync handler | client returned at 500ms, server stayed blocked 2.5s |
| Effect Worker transport, hand adapters | respawn to first ping took 82-123ms over 9 samples |
| Platform-bun BunWorker client | typed roundtrip worked on first attempt, no hand adapters |
| Platform-bun respawn | first ping took 120-159ms over 6 samples |
| Scope close after terminate | graceful close lagged 1.5-3.1s, cause unverified |

## Thread 1: query RPC and supervisor

Decisions:

- Typed RpcGroup wire replaces queryRpc.ts and Reflect.apply dispatch.
- Worker generations replace the subprocess host and its 7-line shim.
- Platform-bun supplies both worker sides. BunWorkerRunner already runs in ingest.
- RpcServer concurrency must be 1, set explicitly.
- Deadline terminates the worker and forgets the graceful scope close.
- Supervisor becomes a Layer.scoped Effect service. The user chose this over a slim swap.
- Pending state is a Queued, Active, Abandoned union in one Ref.
- FIFO uses an explicit id array. Effect.Queue has no per-element removal in 4.2.1.
- The supervisor exposes one generic submit operation.
- TelemetryQueryLive keeps the 18 explicit reader delegations.
- Caller interruption propagates as an interrupt cause.
- Abandoned entries keep slot and timer. A later deadline still terminates the generation.
- A per-entry deadline fiber starts at admission and includes queue wait.
- Generation readiness is a ping that touches the store service.
- Detached work uses forkDetach. forkDaemon does not exist in 4.2.1.

Store error taxonomy, from a verified census of all 18 reader methods:

- Readers have one unclassified SqlClient driver cause. Zero code throws exist.
- Two Effect.fail sites exist, both writer-only StoreOverBound.
- Readers get one StoreBackend tagged error. Writers keep StoreOverBound as a tagged error.
- Not-found stays in the success channel as null or empty list. No NotFound tags.
- Corrupt JSON swallows stay. The one unguarded defect at TelemetryStore.ts:3718 gets the same fallback.
- The QueryError mapping hole in localServer.ts gets fixed into a declared HTTP 500.

Current mapping defect, stated plainly: store driver errors become QueryError, localServer does not map QueryError, and Effect.die produces an undeclared 500.

## Thread 2: service shape

Decisions:

- Services keep co-located Live layer consts beside the class.
- A static-layer migration was rejected. OpenCode shows 8 static layers against 233 services.
- TraceQueryService and LogQueryService get deleted. Both have zero callers.
- TelemetryStoreReadonlyLive gets deleted. It has zero production consumers.
- TelemetryStore.ts splits by capability in one phase, file by file, green per unit.
- Shared closure state moves behind an internal Context.Service inside the store layer.
- AsyncIngest composition loses its buried provide calls.
- ServerLive gains named intermediate layer consts.
- The two ManagedRuntimes in runtime.ts stay. Process-edge runPromise bridges stay.

## Thread 3: boundaries

Decisions:

- TraceId and SpanId become Schema.brand branded types.
- One parser serves ingest and every read boundary.
- The parser canonicalizes hex and base64 when possible.
- The parser wraps non-standard ids raw. Stored fixture ids stay readable.
- ServiceName and session ids stay plain strings for now.
- MotelClient decodes through exported httpApi success schemas.
- Health and HealthPayload merge into one schema. Openapi decodes as a generic JSON value.
- Attribute flattening stays the storage contract. Typed storage needs its own migration.

Census facts behind thread 3:

- Outbound id strings number 45 for traceId and 37 for spanId in production code.
- Normalization today runs at ingest only. Read paths match exact TEXT.
- Production JSON.parse sites number 10 in 5 files. Most boundaries already decode by schema.
- MotelClient returns unknown from 18 of 19 methods today.
- stringifyValue destroys number, bool, and array structure at ingest.

## AGENTS.md verdicts

| Claim | Verdict |
| --- | --- |
| Query subprocess kills release sync readers | True mechanism, typed-RPC compatible, caller-cancel overstates |
| LaunchAgent fail-closed Promise machine | True descriptively, Promise shape is a choice not a launchd need |
| Merge telemetry into the main runtime once | Inconsistent with two module-level ManagedRuntimes |
| npm latest 0.2.4 | Obsolete. package.json says 0.2.8 |
| Effect LSP wired through tsconfig plugins | Still true config-wise, editor behaviour unverified |

## Implementation sequence, when edits get greenlit

1. U0: characterisation tests pin current scheduler paths (abort, deadline, overload, close, respawn).
2. U1: store taxonomy. StoreBackend and StoreOverBound tagged errors, wire behaviour unchanged.
3. U2: typed QueryRpcs wire inside the current supervisor, one green unit.
4. U3: Effect-native supervisor replaces the Promise class against U0 tests.
5. U4: delete shim, queryRpc legacy, dead adapters, proxy layer and its test.
6. Service-shape units: split TelemetryStore by capability, green per file.
7. Boundary units: branded id parser at all boundaries, MotelClient decode wiring.

## Open residuals, labelled unverified

- Respawned generation behaviour under a genuinely held exclusive lock. Holder failed to block in two attempts.
- Spawner timing relative to layer build completion. Mitigated by a cancel check after build.
- Ping ordering against worker-side store bootstrap. Ping touches the store as mitigation.
- Graceful scope-close lag after terminate. Cause unverified, mitigated by terminate-and-forget.
- Reader id mismatch for uppercase input at runtime. Mechanism read at source, runtime effect inferred.

## Not done in this session

- No motel source file changed. New untracked files are only .spectre/ (brain) and this report.
- Config and launchAgent thread stays open. Sicko findings 8, 10, 11 await a future grill.
- No implementation started. Every decision above needs its unit check before the next unit starts.

## Implementation deviations, recorded 2026-12-12

- Worker generations were replaced by disposable subprocess generations.
  Cause: Worker.terminate() does not kill a CPU-bound native SQLite query on Bun 1.4.5.
  Typed Rpc now runs over Ndjson stdio to a Bun.spawn subprocess per generation.
  Stop means SIGKILL plus await process exit, then a forgotten scope close.
  The earlier terminate claim in brain was superseded with this scoped correction.
- Supervisor files: QuerySupervisor.ts replaces queryScheduler.ts. forkDetach replaces forkDaemon language.
- Store split deviation: internals build inside assembly via buildWithScope into the layer scope.
  Cause: the query-worker retry must re-run the whole bootstrap, and a provided layer closed early.
- Error classes live in telemetry/errors.ts and re-export from TelemetryStore.ts.
  Cause: suffixed test imports duplicated class identity and broke instanceof checks.

Brain record: 32 active claims, 12 edges, 0 anomalies, verified by brain status at consolidation time.
