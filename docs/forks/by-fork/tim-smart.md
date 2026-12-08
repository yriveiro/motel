# tim-smart/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/tim-smart/motel
- created 2026-04-20 · last push 2026-04-23
- unique commits vs upstream `3118621`: **7**
- logical changes: **7**
- areas: `ingest`, `platform`, `query`, `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Recreate the ingest RPC client per acquisition via RcRef

- **diff-id:** `57b1ef4cae` · **area:** `ingest` · **upstream check:** gap (6% of added lines already in upstream tree)
- **commits (1):**
  - `ad53592429936f2faa53e1e165d355c8ebaa6475` · 2026-04-20 · fix ingest client scoping · [diff](https://github.com/tim-smart/motel/commit/ad53592429936f2faa53e1e165d355c8ebaa6475)
- **implements:** Rewrites `AsyncIngestLive` in `src/services/AsyncIngest.ts` to wrap `RpcClient.make(IngestRpcs)` in `RcRef.make({ acquire, idleTimeToLive: Duration.minutes(5) })`, where acquire does `Layer.build(WorkerProtocol)` (BunWorker running `telemetryWorker.ts` over msgpack RPC) and provides that context to the client; `ingestTraces`/`ingestLogs` go through `RcRef.get(...)` + `Effect.scoped` instead of the old `Effect.cached` client created via `Effect.provide(WorkerProtocol)`. The same commit drops `Effect.fn("DaemonManager.*")()` wrappers in `src/daemon.ts` for `Effect.tryPromise(...).pipe(Effect.withSpan(...))`, adds `prettier` + `.prettierrc.json` (`semi: false`, `useTabs: true`), gitignores `.direnv`, and bumps `effect`, `@effect/atom-react`, `@effect/opentelemetry`, `@effect/platform-bun` from 4.0.0-beta.49 to 4.0.0-beta.52.
- **solves:** The cached client outlived the worker scope: the layer supplied by `Effect.provide(WorkerProtocol)` inside `Effect.cached` was finalized once the first acquisition completed, so a later ingest call held a client whose worker was gone. RcRef keeps the worker alive across calls and releases it after 5 idle minutes.
- **candidates:** `ingest-rpc-client` `async-ingest-worker` `effect-beta-52` `prettier-tooling` `daemon-span-naming`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md)
- **port-risk:** medium — collides in `src/services/AsyncIngest.ts` and `src/daemon.ts`, and the bundled effect beta.49→beta.52 bump in `package.json`/`bun.lock` conflicts with any other dependency work.

## 2. Hold the ingest worker client in one scoped fiber

- **diff-id:** `5e783175fc` · **area:** `ingest` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `40973ff29355c5efd84d3261ad8d20ea2576ef23` · 2026-04-20 · just use a fiber · [diff](https://github.com/tim-smart/motel/commit/40973ff29355c5efd84d3261ad8d20ea2576ef23)
- **implements:** In `src/services/AsyncIngest.ts`, replaces the `RcRef`/`Duration` machinery from the previous commit with `Effect.forkScoped({ startImmediately: true })` over the `Layer.build(WorkerProtocol)` + `RpcClient.make(IngestRpcs)` body, and serves each request through `Fiber.join(client).pipe(Effect.flatMap(f))`. The worker protocol and client are now built exactly once, on layer construction, and torn down with the layer scope.
- **solves:** Removes the lazy-acquire plus idle-TTL bookkeeping and the 5-minute stall/rebuild window; the daemon pays one worker spawn at startup and every ingest reuses the same live client fiber.
- **candidates:** `ingest-rpc-client` `async-ingest-worker` `scoped-fiber`
- **labels:** `ingest/worker-lifetime`
- **Overlap:** [`async-ingest-worker`](../overlaps.md#async-ingest-worker) — also implemented in [Actabl](./actabl.md), [UsefulSoftwareCo](./usefulsoftwareco.md), [aryasaatvik](./aryasaatvik.md), [chiefnoah](./chiefnoah.md), [hynj](./hynj.md)
- **port-risk:** low — self-contained rewrite of one `Layer.effect` body in `src/services/AsyncIngest.ts`; supersedes entry 1's RcRef approach, so port only the final shape.

## 3. Serve CORS headers from the local HTTP server

- **diff-id:** `882c2b2e22` · **area:** `query` · **upstream check:** gap (19% of added lines already in upstream tree)
- **commits (1):**
  - `f7ceb6aac160423e6e946bd4db320352ff20dac5` · 2026-04-22 · enable cors for api · [diff](https://github.com/tim-smart/motel/commit/f7ceb6aac160423e6e946bd4db320352ff20dac5)
- **implements:** Adds `HttpRouter.cors({})` as a `Layer.provide` on `Layer.mergeAll(ApiLayer, StaticLayer, RegistryLayer)` inside `ServerLive` in `src/localServer.ts`, so every `/api/*`, `/v1/*` and static response passes through Effect's CORS middleware. The same commit removes the `{ middleware: HttpMiddleware.tracer }` argument from `HttpRouter.serve` and reformats the rest of the 953-line file with the new prettier config (tabs, wrapped argument lists, no other semantic edits in this file).
- **solves:** Lets the browser UI and any other origin call `http://127.0.0.1:27686/api/*` directly instead of through a dev proxy, and answers preflight requests. Side effect to note: `HttpMiddleware.tracer` is no longer installed by `HttpRouter.serve` here (the doc comment above `ServerLive` still claims it is), so per-request OTel spans for HTTP handlers stop.
- **candidates:** `cors` `http-server-middleware` `router-tracer` `local-server`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](../overlaps.md#http-api-surface) — also implemented in [hynj](./hynj.md)
- **port-risk:** medium — `src/localServer.ts` is the file every other HTTP-API change touches; the substantive change is one line, so it can be cherry-picked onto a different `ServerLive` body, but the dropped tracer middleware should be re-evaluated rather than copied.

## 4. Reformat the whole repo with prettier

- **diff-id:** `5da100d0bf` · **area:** `platform` · **upstream check:** check (32% of added lines already in upstream tree)
- **commits (1):**
  - `6212f7d9b7bb157d61cb752c186a5c3048c52cf8` · 2026-04-22 · prettier · [diff](https://github.com/tim-smart/motel/commit/6212f7d9b7bb157d61cb752c186a5c3048c52cf8)
- **implements:** Repo-wide `prettier --write` run (config added in entry 1: `semi: false`, `useTabs: true`) over 67 files — `src/App.tsx`, `src/cli.ts`, `src/domain.ts`, `src/httpApi.ts`, `src/mcp.ts`, `src/motelClient.ts`, `src/services/TelemetryStore.ts` (3736 changed lines), `src/services/TraceQueryService.ts`, `src/services/LogQueryService.ts`, `src/telemetry.test.ts`, the `src/ui/*` tree including `useKeyboardNav.ts`, `Waterfall.tsx`, `waterfallNav.ts` and its tests, and the `src/storybook/fixtures/*` files. Spacing and line wrapping only; the diffs are tab re-indents and argument-list wrapping, no logic changes.
- **solves:** Puts the tree under one mechanical format so later feature diffs in this branch (and future ports) stop carrying formatting noise; it also makes the preceding and following commits readable, since they were written against the new style.
- **candidates:** `prettier-formatting` `code-style` `repo-wide-churn`
- **labels:** `tooling/formatting`
- **port-risk:** high — touches essentially every source file in `src/`, so it collides with any other port and should only be applied as the last step (or skipped and re-run locally with `prettier --write`).

## 5. Select the first service that actually has traces

- **diff-id:** `acb4ae0659` · **area:** `tui` · **upstream check:** gap (15% of added lines already in upstream tree)
- **commits (1):**
  - `32476c590aad59465da6acdb47ff5d6eee6b0658` · 2026-04-22 · switch to first service with data · [diff](https://github.com/tim-smart/motel/commit/32476c590aad59465da6acdb47ff5d6eee6b0658)
- **implements:** Rewrites the load effect in `src/ui/app/useTraceScreenData.ts` as an `Effect.gen` program run through `Effect.runCallback`: it unions the selected service with `loadTraceServices()`, queries `loadTraceSummariesForService` for each with `Effect.orElseSucceed(() => [])`, sets `setSelectedTraceService(service)` for the first service returning rows, and repeats on `Schedule.spaced("3 seconds")` while `while: (hasData) => !hasData`, surfacing failures via `Cause.prettyErrors` in `catchCause`. `resolveEffectiveService` now falls back to `services[0] ?? config.otel.serviceName` (the helper is left unused). The commit also converts `Effect.fn("motel/TelemetryStore.listServices")()`, `Effect.fn("motel/TraceQueryService.listServices")()` and `MotelClientLive`'s `get` to `Effect.gen(...).pipe(Effect.withSpan(...))` / `Effect.fnUntraced`, drops the now-unused `Layer` import from `web/src/api.ts`, and bumps the `web` workspace to effect/beta.52.
- **solves:** An empty selection no longer lands on a service with no rows — the TUI polls every known service and settles on the first one with data, which fixes the "blank trace list until you switch services" case on a fresh database or a multi-service machine.
- **candidates:** `service-auto-select` `tui-data-loading` `poll-until-data` `effect-observability-api`
- **labels:** `ui/service-selection`
- **Overlap:** [`tui`](../overlaps.md#tui) — also implemented in [stephanschubert](./stephanschubert.md)
- **port-risk:** medium — the polling loop is in `src/ui/app/useTraceScreenData.ts` next to the atom wiring, and the same commit also edits `src/services/TelemetryStore.ts`, `src/services/TraceQueryService.ts`, `src/motelClient.ts` and `web/src/api.ts`; the web package bump to beta.52 is entangled with it.

## 6. Resolve services once in the HTTP API group builder

- **diff-id:** `1476023fa4` · **area:** `query` · **upstream check:** check (37% of added lines already in upstream tree)
- **commits (1):**
  - `535f4e7e30f58f1acd1121ffa834f2113d0cefac` · 2026-04-22 · wip · [diff](https://github.com/tim-smart/motel/commit/535f4e7e30f58f1acd1121ffa834f2113d0cefac)
- **implements:** Changes `TelemetryGroupLive` in `src/localServer.ts` from `(handlers) => handlers.handleRaw(...)` to `Effect.fn(function* (handlers) { const ingest = yield* AsyncIngest; const store = yield* TelemetryStore; const logQuery = yield* LogQueryService; const traceQuery = yield* TraceQueryService; ... })`, hoisting one service instance per handler instead of `X.asEffect()` inside every request. All handlers lose their `respondJson`/`respondRaw` wrappers in favor of the hoisted bindings, `loadLogsPage`/`handleLogSearch` move inside the builder closure, and `withStore`/`withTraceQuery`/`withLogQuery` are left commented out. The `doc` handler swaps try/catch for `Effect.tryPromise(...).pipe(Effect.match(...))`.
- **solves:** Removes a service lookup and an extra effect wrapper per request, and shrinks each handler body so the whole route table reads as one chain; it is the intermediate step that makes the typed-handler rewrite in entry 7 possible.
- **candidates:** `http-api-handlers` `service-hoisting` `local-server`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](../overlaps.md#http-api-surface) — also implemented in [hynj](./hynj.md)
- **port-risk:** medium — one file (`src/localServer.ts`) but it rewrites every handler body, so it conflicts with any other `localServer.ts` port; note the leftover commented-out helper block that entry 7 deletes.

## 7. Decode query params and errors through HttpApi schemas

- **diff-id:** `ef8420e85b` · **area:** `query` · **upstream check:** gap (4% of added lines already in upstream tree)
- **commits (1):**
  - `3f2f13e4b4ac0cb3cf51c9fc7233929717743fb9` · 2026-04-23 · cleanup · [diff](https://github.com/tim-smart/motel/commit/3f2f13e4b4ac0cb3cf51c9fc7233929717743fb9)
- **implements:** Moves the hand-rolled HTTP decoding out of `src/localServer.ts` and into `src/httpApi.ts` schemas: `Cursor` union + `CursorFromBase64` (`Schema.StringFromBase64Url` → `fromJsonString`), `Meta.nextCursor` typed as that cursor, `LookbackDuration` (`TemplateLiteral` of number + `s|m|h|d` decoded to `Schema.Duration` with a 1s–1d clamp, default `60m`), `TraceLimitParam`/`LogLimitParam`/`SpanLimitParam` with `withDecodingDefault(20|100|100)`, and a `NotFoundError` `Schema.ErrorClass` carrying `httpApiStatus: 404` added to the error unions of the trace/span/doc/tracePage endpoints. Handlers switch from `handleRaw` + `jsonResponse`/`notFoundResponse` to `handle` with typed `query`/`params`, `Duration.toMinutes(lookback)` for lookback minutes, `new NotFoundError({ error }).asEffect()` for misses, `Effect.orDie` for store errors, and `decodeAttributeFilters` reading `HttpServerRequest.toURL` for the still-unmodelled `attr.*` params; `respondJson`/`respondRaw`/`parseLimit`/`parseBoundedLimit`/`parseLookbackMinutes`/`encodeCursor`/`decodeCursor` and the `TRACE_*`/`LOG_*`/`SPAN_*` constants are deleted.
- **solves:** One source of truth for limits, lookbacks and cursors — bounds and defaults are now enforced by the schema that also produces `/openapi.json`, cursors round-trip as typed objects, and 404s are a declared error type instead of a hand-built JSON body. Caveat when porting: the limit checks are written `Schema.isBetween({ maximum: 1, minimum: 100 })` (and `{ maximum: 1, minimum: 500 }`), i.e. min and max swapped, which Effect's `isBetween` reads as `value >= minimum && value <= maximum`; explicit `?limit=` values then always fail decoding, so the fix is to swap the two keys.
- **candidates:** `http-api-schema` `cursor-codec` `lookback-duration` `limit-bounds` `not-found-error` `openapi`
- **labels:** `api/surface`
- **Overlap:** [`http-api-surface`](../overlaps.md#http-api-surface) — also implemented in [hynj](./hynj.md)
- **port-risk:** high — rewrites `src/httpApi.ts` schemas and every handler in `src/localServer.ts`, so it collides with any param, response-shape or error-handling work, and the swapped `isBetween` bounds must be corrected rather than copied.

