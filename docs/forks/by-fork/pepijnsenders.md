# PepijnSenders/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/PepijnSenders/motel
- created 2026-07-04 · last push 2026-07-04
- unique commits vs upstream `3118621`: **2**
- changes to port: **2** · removed from the working catalog: **0**
- areas: `query`, `web`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Add decaying live polling to the web trace list and detail pages

- **diff-id:** `a3f87b9c4d` · **area:** `web` · **upstream check:** check (36% of added lines already in upstream tree)
- **commits (1):**
  - `6ad9a6cdf0b5a1c93a0ef73f16104214f5fd70e2` · 2026-07-04 · Live-update the web trace and list pages · [diff](https://github.com/PepijnSenders/motel/commit/6ad9a6cdf0b5a1c93a0ef73f16104214f5fd70e2)
- **implements:** Adds `web/src/useLivePolling.ts`, a hook that calls `useAtomRefresh(atom)` on a decaying `setTimeout` schedule driven by a `fingerprint` number (span count / list length): 1.5s while `pending`/`running` or the fingerprint changed inside `ACTIVE_WINDOW_MS` (30s), 10s while quiet under `STOP_AFTER_MS` (5min), then stopped; it re-arms a stopped loop from a second effect when the fingerprint/signals change, pauses on `document.visibilityState === "hidden"` and refreshes on return, and returns whether it is in the ACTIVE tier. `web/src/pages/TraceDetailPage.tsx` is restructured into `TraceDetailPage` + `WaitingForTrace` (rendered when the atom is `Failure`, showing `Waiting for spans…` instead of `ErrorState`) + a `memo`-wrapped `TraceContent` whose comparator keys on `fingerprint`/`logsFingerprint`/`isLive`, moving the selected-span and tab state inwards; `web/src/pages/TracesPage.tsx` runs the same hook over `tracesAtom`; `web/src/components/shared.tsx` `LiveBadge` gains a `pulse` prop that renders an `animate-bar-pulse` dot (keyframes already in `web/src/styles.css`).
- **solves:** The web UI fetched once on mount, so a trace page opened from a permalink never showed spans exported after load and required a manual reload; a trace opened before its spans were exported rendered "Trace not found" instead of waiting.
- **candidates:** `web-live-polling` `atom-refresh-polling` `live-badge-pulse` `trace-waiting-state` `waterfall-render-memo`
- **labels:** `ui/live-refresh`
- **port-risk:** low — `git apply --check` is clean against upstream `3118621` (v0.2.8); touches `web/src/pages/TraceDetailPage.tsx`, `web/src/pages/TracesPage.tsx`, `web/src/components/shared.tsx`, all of which a divergent web UI rewrite would collide with, and needs `@effect/atom-react`'s `useAtomRefresh` plus the existing `animate-bar-pulse` keyframes.

## 2. Drop the HTML trace page so /trace/:id serves the SPA

- **diff-id:** `15e4e0fb4e` · **area:** `query` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `25b534908f8f11fb248fe0db3698f041d28b2a90` · 2026-07-04 · Serve the SPA for direct /trace/:traceId loads · [diff](https://github.com/PepijnSenders/motel/commit/25b534908f8f11fb248fe0db3698f041d28b2a90)
- **implements:** Removes the `tracePage` endpoint and the `HtmlText` schema from `src/httpApi.ts`, and from `src/localServer.ts` removes `renderTracePage`, `escapeHtml`, `htmlResponse`, the `handleRaw("tracePage", …)` handler (which called `store.getTrace` + `store.listTraceLogs`) and the `/trace/<trace-id>` line from the `root` index text. `GET /trace/:id` now falls through to the `HttpStaticServer.layer({ root: WEB_DIST_DIR })` static layer, which serves `web/dist` with SPA fallback to `index.html`; the JSON data stays at `/api/traces/:traceId`.
- **solves:** `/trace/:traceId` returned a bare pre-SPA HTML table with no styling or interactivity, shadowing the SPA's trace detail route for exactly the loads that matter most — the TUI's `o` key and CLI-printed permalinks.
- **candidates:** `spa-trace-permalinks` `trace-page-endpoint-removal` `static-spa-fallback` `permalink-routing`
- **labels:** `ui/spa-deeplink`
- **port-risk:** low — `git apply --check` is clean against upstream `3118621` (v0.2.8); only `src/httpApi.ts` and `src/localServer.ts`, and it is safe only because that version already has `HttpStaticServer` SPA fallback — on a branch without the static layer `/trace/:id` would become a plain 404.
