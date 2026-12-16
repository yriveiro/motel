# AGENTS.md

## Commands
- Install deps: `bun install`
- Run the TUI: `bun run dev` or `bun run start` (auto-ensures a managed
  OTLP daemon is running in the background so traces ingest while the TUI
  is up)
- Start the background daemon only: `bun run daemon` (same as `motel start`)
- Stop the managed daemon: `bun run stop`
- Daemon status JSON: `bun run status`
- Restart the managed daemon only: `bun run restart`
- Install the macOS LaunchAgent: `bun run service:install` (use
  `motel service install --replace` to rewrite a diverged plist)
- Inspect the macOS LaunchAgent: `bun run service:status`
- Remove the macOS LaunchAgent: `bun run service:uninstall`
- Run the local server in the foreground (no daemon, no TUI): `bun run server`
- Run tests: `bun run test`
- Run the gated benchmarks once at this checkout: `bun run bench`
- Run the CI performance gate (same-runner A/B vs a base ref; fails on a proven regression): `bun run bench:gate --base <ref> --head <ref>`
- Test a "this is faster" claim across two refs: `bun run bench:ab --base <ref> --head <ref>`
- Regenerate the report-only baseline (`bench/baseline.json` never gates): `bun run bench:baseline`
- Benchmark framework, verdict rules, thresholds, and the `perf-regression-allowed` override: see `bench/README.md`
- Query services via CLI: `motel services`
- Query traces via CLI: `motel traces [service] [limit]`
- Query one trace via CLI: `motel trace <trace-id>`
- Query a span via CLI: `motel span <span-id>`
- Query spans for one trace: `motel trace-spans <trace-id>`
- Search spans via CLI: `motel search-spans [service] [operation] [parent=<operation>] [attr.key=value ...]`
- Search traces via CLI: `motel search-traces [service] [operation] [attr.key=value ...]`
- Query trace stats via CLI: `motel trace-stats <groupBy> <agg> [service] [attr.key=value ...]`
- Query logs via CLI: `motel logs [service]`
- Search logs via CLI: `motel search-logs [service] [body] [attr.key=value ...]`
- Query log stats via CLI: `motel log-stats <groupBy> [service] [attr.key=value ...]`
- Query logs for one trace: `motel trace-logs <trace-id>`
- Query logs for one span: `motel span-logs <span-id>`
- Query facets via CLI: `motel facets <traces|logs> <field>`
- Print configured endpoints via CLI: `motel endpoints`
- Run the MCP server over stdio: `motel mcp` (also `bun run mcp`; published as the `motel-mcp` bin)
- Print Effect setup instructions: `bun run instructions`
- Build the web UI: `bun run web:build`
- Dev the web UI (with hot reload): `bun run web:dev`
- Format: `bun run format` (Biome; tabs, no semicolons)
- Check formatting: `bun run format:check`
- Lint: `bun run lint`; apply safe lint fixes: `bun run lint:fix`
- Check format, lint and import order: `bun run check`; apply safe fixes: `bun run check:fix`
- Typecheck: `bun run typecheck`
- Effect LSP diagnostics over the whole project: `bunx effect-language-service diagnostics --project tsconfig.json --format text`
- Effect LSP interactive setup wizard: `bunx effect-language-service setup`

## Release Strategy
- npm package: `@kitlangton/motel`
- Current published npm `latest`: `0.2.4` (`npm view @kitlangton/motel dist-tags --json`)
- Tags are versioned as `vX.Y.Z` (`git tag --sort=-version:refname` shows `v0.2.4`, `v0.2.3`, ...)
- Publishing is handled by GitHub Actions in `.github/workflows/publish.yml`, not by local manual `npm publish`
- The publish workflow triggers on `git push` of tags matching `v*` or via manual `workflow_dispatch`
- The workflow runs `bun install --frozen-lockfile`, `bun run typecheck`, `bun run test`, then `npm publish --provenance`
- `npm publish` runs `prepublishOnly`, which builds the web UI via `bun run web:build`
- Before tagging a release, make sure the committed `package.json` version matches the intended git tag exactly
- Preferred release flow: update `package.json` version, commit the release changes, create tag `v<package.json version>`, push the commit and tag, then verify the GitHub Actions publish and npm dist-tags
- Do not create or push release tags from a dirty worktree with unrelated uncommitted changes; ask before including unrelated edits in a release

## Effect LSP
The repo is wired up with `@effect/language-service` as a `tsconfig.json` `plugins` entry. Editors that pick up the TypeScript workspace plugin (Zed, VSCode, Cursor, NVim via vtsls) will surface Effect-specific diagnostics, quick fixes, and refactors inline. In Zed this requires selecting the workspace TypeScript version — it does so automatically when `node_modules/typescript` is present.

## Verification
- The built-in verification step is `bun run typecheck`.
- For runtime verification, start the TUI or server once, then query `http://127.0.0.1:27686/api/services`, `http://127.0.0.1:27686/api/spans/<span-id>`, `http://127.0.0.1:27686/openapi.json`, and `motel logs motel-otel-tui`.
- For span-centric debugging, use `http://127.0.0.1:27686/api/spans/search?...`, `http://127.0.0.1:27686/api/spans/<span-id>/logs`, and `http://127.0.0.1:27686/api/traces/<trace-id>/spans`.

## API Notes
- OTLP HTTP ingest (`/v1/traces`, `/v1/logs`) accepts `application/json`, `application/x-protobuf`, and `application/protobuf` (alias); a missing `Content-Type` is decoded as JSON and an empty body is an empty export request; any other type is `415` `text/plain`. The server decompresses `gzip` and `deflate` request bodies before decoding. Any other `Content-Encoding` returns `415` with `Accept-Encoding: gzip, deflate`. A `200` body is an empty `Export*ServiceResponse` (`{}` for JSON, zero bytes for protobuf) with the inserted count in `x-motel-inserted-spans` / `x-motel-inserted-logs`; `400` bodies are a `google.rpc.Status` encoded like the request.
- List and search endpoints return a `meta` object with `limit`, `lookback`, `returned`, `truncated`, and `nextCursor`.
- `/api/traces` and `/api/traces/search` return summaries by default. Use `/api/traces/<trace-id>` for the full trace tree.
- `/api/logs` and `/api/logs/search` support `severity` (e.g. `?severity=ERROR`), case-insensitive body search, and `attrContains.<key>=<substring>` for substring search inside attribute values.
- `/api/spans/search` supports `traceId` to scope to one trace, `attr.<key>=<value>` for exact match, and `attrContains.<key>=<substring>` for case-insensitive substring search inside attribute values.
- `/api/ai/calls` searches AI SDK calls (streamText, generateText, etc.) with first-class filters for `model`, `provider`, `sessionId`, `functionId`, `operation`, `status`, `text` (cross-field search), and returns compact summaries with previews and token usage.
- `/api/ai/calls/<span-id>` returns the full detail of a single AI call including complete prompt messages, response text, tool calls, timing, and correlated logs.
- `/api/ai/stats` aggregates AI call statistics by `provider`, `model`, `functionId`, `sessionId`, or `status` with aggregations: `count`, `avg_duration`, `p95_duration`, `total_input_tokens`, `total_output_tokens`.
- `/api/facets?type=traces&field=attribute_keys&service=<svc>` lists span-attribute keys for a service, ranked by discriminating power (keys with many distinct values first). Pair with `field=attribute_values&key=<key>` to list values for a specific key. Used by the TUI `f` attribute filter.
- `/api/docs` lists available documentation; `/api/docs/debug` and `/api/docs/effect` return the full skill content.

## Architecture
- `src/index.tsx` creates the OpenTUI renderer and mounts the app.
- `src/App.tsx` composes the top-level screen: header, footer, and the
  drill-in workspace. Heavy logic is delegated to the modules below.
- `src/ui/app/useTraceScreenData.ts` owns the atoms and data-loading
  effects for traces, logs, services, and cache warming.
- `src/ui/app/useAppLayout.ts` is the single source for layout math
  (pane widths, body lines, viewport rows, drill-in level).
- `src/ui/app/TraceWorkspace.tsx` renders the drill-in state machine:
  L0 (trace list), L1 (waterfall), L2 (span detail), plus the service
  logs side mode. When drilled in the list is hidden entirely and the
  detail pane(s) expand to fill.
- `src/ui/app/TraceListPane.tsx` hosts the trace list: header + optional
  filter bar + virtual-windowed body (no opentui scrollbox — that had a
  race with Yoga layout timing).
- `src/ui/TraceList.tsx` exports `TraceListHeader` (the `TRACES 100 · ...`
  strip) and `TraceListBody` (virtual-windowed rows with mouse-wheel
  scrolling). The body owns its own scrollOffset state, preserves the
  selected row's visual position across auto-refresh shifts, and snaps
  the window to follow selection that moves off-screen.
- `src/ui/Waterfall.tsx` renders the waterfall timeline with a
  virtualised scroll viewport; `src/ui/WaterfallNav.ts` is the pure
  collapse/expand/walk resolver (unit-tested).
- `src/ui/TraceDetailsPane.tsx` is the L1 body: header + waterfall.
- `src/ui/SpanDetailPane.tsx` is the L2 body; renders
  `src/ui/SpanDetail.tsx` below a header that owns the span identity.
- `src/ui/useKeyboardNav.ts` centralises the keyboard handlers and
  cross-pane navigation state transitions.
- `src/cli.ts` declares the telemetry query commands as Effect `Command` leaves exported as `queryCommands`.
- `src/Mcp.ts` implements the MCP server (`motel mcp`, published as the `motel-mcp` bin) over stdio.
- `src/Locator.ts` resolves which running instance to query (instance registry plus an `/api/health` handshake; `MOTEL_URL` forces a specific instance).
- `src/Runtime.ts` wires the Effect runtime and the `effect/observability` OTLP trace and log exporters (JSON over Bun's HTTP client).
- `src/LocalServer.ts` starts the local Bun OTLP/query server.
- `src/HttpApi.ts` defines the typed Effect HttpApi surface and OpenAPI spec for the local server.
- `src/HttpListPolicy.ts` owns list/search pagination metadata shaping and cursor mapping; `src/HttpApi.ts` owns the query bounds and decoding.
- `src/HttpServer.ts` defines the runtime-neutral HTTP routes and handlers (`MotelHttpAppLive`) shared by the Bun and workerd adapters.
- `src/Otlp.ts`, `src/OtlpHttp.ts`, and `src/OtlpProtobuf.ts` decode OTLP/HTTP JSON and protobuf exports and shape the ingest success/error responses.
- `src/workerd.ts` is the workerd Durable Object collector adapter: it serves the neutral HTTP app over DO SQLite with alarm-driven retention.
- `src/server.ts` runs the local server without the TUI.
- `src/Instructions.ts` contains the copied setup instructions for other Effect apps.
- `src/LaunchAgent.ts` is the macOS LaunchAgent adapter: it builds the spec, renders the plist, and runs the fail-closed launchctl state machine behind `createLaunchAgentManager`.
- `src/ServiceLifecycle.ts` routes start/status/stop/restart to the LaunchAgent when the runtime is the machine-global one, otherwise to the detached daemon, and always returns `DaemonStatus`.
- `src/ServiceCommand.ts` parses and executes `motel service install|status|uninstall`, including the isolated-runtime refusal.
- `src/StartupLifecycle.ts` holds the TUI startup helpers (daemon read/start, LaunchAgent-aware conflict inspection) so `StartupGate` never sees launchd types.
- `src/Daemon.ts` owns the managed detached-daemon lifecycle (spawn, lock and instance registry under the runtime dir); `applyManagedDaemonEnv` is what the `tui` and `server` commands run before loading the app.
- `src/services/telemetry/TelemetryStore.ts` persists traces and logs in SQLite and exposes indexed queries through writer and read-only service identifiers.
- `src/services/telemetry/TelemetryStoreBun.ts` is the Bun adapter for the neutral store: it wires `@effect/sql-sqlite-bun` with the full Bun capability set.
- `src/services/query/ReadonlyStoreBridge.ts` schedules read-only store calls through `src/services/query/QuerySupervisor.ts`: a bounded queue (`MOTEL_OTEL_QUERY_CAPACITY`) over Effect RPC (`src/services/query/QueryRpcs.ts`) running in a disposable worker subprocess (`src/services/query/TelemetryQueryWorker.ts`, `RpcServer` concurrency `1`). Deadline expiry kills and respawns the worker to release synchronous SQLite readers; ordinary caller cancellation of an active query abandons the caller and discards the result without killing the worker. The HTTP server and TUI share this architecture.
- `src/ConfigLoader.ts` is the source of truth for env-driven OTEL settings, ports, and defaults; `src/Config.ts` re-exports the loaded config (`config`, `explicitServiceName`, `resolveOtelUrl`). `src/StatePaths.ts` resolves the state/runtime directory (`MOTEL_RUNTIME_DIR`, then XDG state).
- `web/` is a Vite + React SPA for the browser-based UI (Tailwind CSS, `@effect/atom-react`, `AtomHttpApi`).
- `web/src/api.ts` creates the typed `AtomHttpApi.Service` client from `src/HttpApi.ts`.
- `web/src/pages/` contains route pages: TracesPage, TraceDetailPage, LogsPage, AiCallsPage.
- `web/src/components/` contains Waterfall and SpanDetail components.
- The server in `src/LocalServer.ts` serves `web/dist/` as static files with SPA fallback for non-API routes.

## Tests
- `bun run test` runs the suite. Colocated `bun test` suites (`src/**/*.test.ts`, `web/src/pages/traceNavigation.test.ts`) cover the telemetry store and OTLP ingest (`src/services/telemetry/Telemetry.test.ts` exercises the SQLite TelemetryStore with OTLP payloads end-to-end), the HTTP API surface and list policy, config loading, daemon/LaunchAgent/service lifecycle, ingest, the query supervisor and RPCs, MCP, and pure UI modules (`src/ui/WaterfallNav.test.ts` unit-tests the pure collapse/expand resolver, no UI).
  - `src/ui/*.repro.test.ts` drive the real TUI under `tuistory` to
    reproduce regressions, using deterministic traces seeded into SQLite
    by child processes. `tuistory` is a pinned devDependency; when the
    binary is absent the suites report as skipped, with the reason, instead
    of passing without running.
  - `src/LaunchAgent.integration.test.ts` drives real launchd with a unique
    `dev.motel.test-<uuid>` label and a temp plist under `mkdtemp`. It is
    skipped unless the platform is darwin and `MOTEL_LAUNCHD_INTEGRATION=1`,
    skips (with the `launchctl` reason) when there is no GUI session, and
    never touches the user's `dev.motel.local-server` agent.
  - `src/workerd.integration.test.ts` runs the real workerd Durable Object collector; it is skipped (`describe.skipIf`) when the workerd binary is absent.

## Effect Observability Guidance
- Inspect the target repo’s existing Effect runtime and observability wiring before adding anything new.
- Prefer the repo’s existing Effect-native observability APIs if available.
- If `effect/observability` is already the best fit, prefer it over adding `@effect/opentelemetry`.
- Only add new OpenTelemetry SDK packages when the repo already uses them or they are clearly required.
- Merge telemetry into the main runtime once, not per-feature.
- Prefer structured log annotations so fields like `sessionID`, `modelID`, `providerID`, and `tool` are queryable.

## Local OTEL Ports
- Local API / UI base: `http://127.0.0.1:27686`
- OTLP HTTP traces: `http://127.0.0.1:27686/v1/traces`
- OTLP HTTP logs: `http://127.0.0.1:27686/v1/logs`
- Health: `http://127.0.0.1:27686/api/health`

## Env Vars
- `MOTEL_OTEL_ENABLED`: defaults to `false` (set to `true` to emit self-traces for debugging motel itself)
- `MOTEL_OTEL_SERVICE_NAME`: defaults to `motel-otel-tui`; a nonblank explicit value also selects the initial TUI service, overriding the remembered selection (unset or blank values keep the remembered selection)
- `MOTEL_OTEL_BASE_URL`: defaults to `http://127.0.0.1:27686`
- `MOTEL_OTEL_HOST`: defaults to `127.0.0.1`
- `MOTEL_OTEL_PORT`: defaults to `27686`
- `MOTEL_OTEL_EXPORTER_URL`: defaults to `http://127.0.0.1:27686/v1/traces`
- `MOTEL_OTEL_LOGS_EXPORTER_URL`: defaults to `http://127.0.0.1:27686/v1/logs`
- `MOTEL_OTEL_QUERY_URL`: defaults to `http://127.0.0.1:27686`
- `MOTEL_OTEL_COLLECTOR_URL`: defaults to unset; used only as a fallback base URL when both `MOTEL_OTEL_BASE_URL` and `MOTEL_OTEL_QUERY_URL` are unset
- `MOTEL_OTEL_DB_PATH`: defaults to `${XDG_STATE_HOME:-~/.local/state}/motel/telemetry.sqlite` (one shared DB per machine; daemon log + lock + instance registry live in the same directory)
- `MOTEL_RUNTIME_DIR`: overrides the daemon log, lock, and instance-registry directory (primarily for isolated tests and custom managed instances); when `MOTEL_OTEL_DB_PATH` is unset it also relocates the default telemetry DB path. An isolated runtime (`MOTEL_RUNTIME_DIR` or `MOTEL_OTEL_*` overrides) never installs, uninstalls, or stops the machine-global LaunchAgent.
- `MOTEL_URL`: explicit URL of the motel instance to query (instance discovery for the MCP server and CLI); takes precedence over the instance registry and is health-handshaked before use. Set it when multiple instances are running and none matches the current working directory.
- `MOTEL_OTEL_TRACE_LOOKBACK_MINUTES`: defaults to `1440` (24h)
- `MOTEL_OTEL_TRACE_LIMIT`: defaults to `100`
- `MOTEL_OTEL_LOG_LIMIT`: defaults to `80`
- `MOTEL_OTEL_RETENTION_HOURS`: defaults to `168` (7d)
- `MOTEL_OTEL_MAX_DB_SIZE_MB`: defaults to `1024` (size-based retention cap)
- `MOTEL_OTEL_MAX_SPANS`: defaults to `1000000` (stored span-count retention cap)
- `MOTEL_OTEL_RETENTION_PASS_BUDGET_MS`: defaults to `500` (maximum writer time per retention pass)
- `MOTEL_OTEL_MAX_BODY_MB`: defaults to `128` (maximum OTLP HTTP request body before and after decompression. Larger requests fail with a 400 `google.rpc.Status`.)
- `MOTEL_OTEL_RETENTION_TRACE_BATCH`: defaults to `100` completed traces per cleanup pass
- `MOTEL_OTEL_RETENTION_SPAN_BATCH`: defaults to `1000` spans per retention pass
- `MOTEL_OTEL_RETENTION_LOG_BATCH`: defaults to `5000` logs per cleanup pass
- `MOTEL_OTEL_EVICTION_LOW_WATER_PERCENT`: defaults to `90` (low-water mark, in percent, for retention eviction)
- `MOTEL_OTEL_QUERY_CAPACITY`: defaults to `8` outstanding queries per runtime (maximum `64`)
- `MOTEL_OTEL_QUERY_DEADLINE_MS`: defaults to `5000` including queue and startup time (maximum `30000`)
- `MOTEL_OTEL_RETENTION_INTERVAL_SECONDS`: defaults to `10`
- `MOTEL_INGEST_DIAGNOSTICS_CHANNEL`: defaults to unset (set internally for the ingest worker's diagnostics channel)

## TUI Keys
- `?`: toggle shortcut help
- `j` / `k` or `up` / `down`: move trace or span selection
- `h` / `left`: collapse current span, or step to parent
- `l` / `right`: expand current span, or step to first child (outside span navigation, toggle the service logs view)
- `ctrl-n` / `ctrl-p`: switch traces while staying in the details area
- `gg` / `home`: jump to the first trace or span
- `G` / `end`: jump to the last trace or span
- `ctrl-u` / `pageup`: page up
- `ctrl-d` / `pagedown`: page down
- `enter`: drill in one level (list → waterfall → span detail); in the service logs view, jump to the selected log's trace
- `esc`: back out one level
- `tab`: toggle service logs view
- `[` / `]`: switch services
- `s`: cycle sort mode (recent → slowest → errors)
- `t`: cycle theme (motel-default → tokyo-night → catppuccin)
- `/`: enter filter mode.
  - **In the trace list (L0)** the input matches against the root operation name. Composable modifiers:
    - `:error` — restrict to traces with at least one failed span (client-side)
    - `:ai <query>` — FTS5-backed search against LLM prompt/response/tool content (`AI_FTS_KEYS`) across every span in the trace. Tokens are prefix-matched and implicitly AND'd. Debounced 250ms.
    - Modifiers compose: `/ :ai rate limit :error`
  - **In the waterfall (L1/L2)** the input runs a client-side substring match against each span's operation name and tag values. Non-matching spans are dimmed; the filter bar shows the live match count. `enter` commits (dim persists while you navigate); `esc` clears. `n` / `N` jump to the next / previous match.
- `f`: open attribute filter picker (browse span-attribute keys → values for the current service; `backspace` walks back to keys; `esc` in the trace list clears the active filter)
- `a`: pause or resume auto-refresh
- `r`: refresh now
- `c`: copy setup instructions for another Effect app
- `o`: open selected trace in the browser (`O` opens the web UI)
- `y`: copy selected trace or span id
- `q` / `ctrl-c`: quit
