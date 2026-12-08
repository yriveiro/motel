# stephanschubert/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md)

- fork: https://github.com/stephanschubert/motel
- created 2026-07-14 · last push 2026-07-14
- unique commits vs upstream `3118621`: **1**
- logical changes: **1**
- areas: `tui`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Let an explicit MOTEL_OTEL_SERVICE_NAME beat the remembered TUI service

- **diff-id:** `599a0df2f7` · **area:** `tui` · **upstream check:** likely-present (75% of added lines already in upstream tree)
- **commits (1):**
  - `aedc8ee644dca0a65f87aa3077017469fb14e9a9` · 2026-07-14 · Let explicit MOTEL_OTEL_SERVICE_NAME override the remembered TUI service · [diff](https://github.com/stephanschubert/motel/commit/aedc8ee644dca0a65f87aa3077017469fb14e9a9)
- **implements:** Adds `explicitServiceName` to `src/config.ts` (`process.env.MOTEL_OTEL_SERVICE_NAME?.trim() || null`, `null` for unset or blank) and reuses it for `config.otel.serviceName`, so the default `"motel-otel-tui"` only fills in afterwards. `src/ui/atoms.ts` reorders the `selectedTraceServiceAtom` initializer from `readLastService() ?? config.otel.serviceName` to `explicitServiceName ?? readLastService() ?? config.otel.serviceName`. `AGENTS.md` documents the new precedence in the `MOTEL_OTEL_SERVICE_NAME` env-var line.
- **solves:** Closes the gap where `last-service.txt` written by `readLastService()`/`writeLastService()` overrode a service the user named explicitly on the command line for that run, so `MOTEL_OTEL_SERVICE_NAME=foo bun run dev` opened on whatever service was last browsed.
- **candidates:** `explicit-service-name-precedence` `tui-service-selection` `env-override` `last-service-persistence`
- **labels:** `ui/service-selection`
- **Overlap:** [`tui`](../overlaps.md#tui) — also implemented in [tim-smart](./tim-smart.md)
- **port-risk:** low — self-contained in `src/config.ts` and `src/ui/atoms.ts` (plus one AGENTS.md line), but ALREADY UPSTREAM: `yriveiro/motel` @ `3118621` carries the identical mechanism from upstream commit `210a301` ("fix(tui): prioritize an explicitly requested service"), which also adds `src/ui/serviceSelection.test.ts`; this fork commit (2026-07-14, based on the fork's `Release 0.2.6` parent `c49ab0f`) predates it and differs only in comment wording and in having no regression tests. Nothing left to port.

