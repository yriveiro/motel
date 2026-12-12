# Performance Benchmarks

This directory holds the benchmark framework and the investigation notes for
each benchmark. The framework answers two questions in CI and locally:

1. Did this change make a hot path slower? (the PR gate)
2. Is the claim "this change is faster" true? (an explicit A/B run)

The gate never compares absolute times across machines. Absolute times vary
by machine, runner, and load. The gate runs the base commit and the head
commit on the same runner, interleaved, and compares those two sample sets.

## Commands

| Command | What it does |
| --- | --- |
| `bun run bench` | Run the gated benches once at the current checkout. Prints medians and writes nothing unless `--out` is given. |
| `bun run bench:ingest-traces` | Run one bench script directly (also `bench:ingest-logs`, `bench:search-spans`, `bench:motel-cold-start`). |
| `bun run bench:gate --base <ref> --head <ref>` | The CI gate. Same-runner A/B, interleaved rounds. Fails on a proven regression. |
| `bun run bench:ab --base <ref> --head <ref>` | Test the claim "head is faster than base". Passes only on a proven improvement. |
| `bun run bench:baseline` | Regenerate `bench/baseline.json` from the current checkout. Report-only, see below. |
| `bun run bench:all` | Run gated benches plus cold-start locally. |
| `bun run bench:shared-daemon` | Manual contention probe under retention pressure. Not gated. Exits non-zero when requests fail. |

Useful flags for `bench`, `bench:gate`, and `bench:ab`:

- `--bench <name>` — run one bench. Repeat for several. Names:
  `ingest-traces`, `ingest-logs`, `search-spans`, `motel-cold-start`.
- `--rounds N` — A/B repetitions per side (default 3). Each round runs the
  full bench (`--warmups` + `--iterations`) on each side, alternating which
  side goes first.
- `--iterations N`, `--warmups N` — override the registry defaults.
- `--regression-pct N` — override the percentage threshold for every bench.
- `--out <path>` — write the JSON result (samples included).
- `--summary-out <path>` — A/B only. Write a Markdown table for a CI job
  summary or a PR comment.
- Arguments after `--` pass through to every bench script.

## How the gate decides

`bench/ab.ts` creates a temporary git worktree per ref, copies the
current benchmark harness (every `bench/*.ts` file) into both worktrees, then runs
the benches interleaved on one machine. The harness is identical on both
sides by construction, so the comparison measures only the ref difference in
`src/`. Overlaid harness copies are discarded with the worktrees.

`bench/compare.ts` turns the two sample sets into one verdict per
bench. A change is **proven** only when all three hold:

1. Median delta exceeds the bench percentage threshold.
2. Median delta exceeds the bench absolute floor (milliseconds).
3. The MAD intervals do not overlap: the slower side's
   `median - MAD` stays above the faster side's `median + MAD`.

| Bench | Gated | Percentage | Floor |
| --- | --- | --- | --- |
| `ingest-traces` | yes | 15% | 20ms |
| `ingest-logs` | yes | 15% | 5ms |
| `search-spans` | yes | 20% | 1ms |
| `motel-cold-start` | no | 20% | 25ms |

Verdicts and exit codes:

| Exit | Meaning |
| --- | --- |
| 0 | Gate: no proven regression. Claim mode: improvement proven on every compared bench. |
| 1 | Gate: proven regression. Claim mode: slower, or no beyond-threshold improvement ("not proven"). |
| 2 | Inconclusive or error. MAD intervals overlap, too few samples, a bench crashed, or a ref did not resolve. Never present exit 2 as a pass. |

`unchanged` means the delta did not clear both thresholds. `inconclusive`
means the delta cleared the thresholds but noise overlaps it. Raise
`--rounds` before you trust either one on a borderline result.

## Override a blocking regression

Sometimes a correct change costs performance and the trade is worth it. Three
override paths exist. All three print a loud override warning and keep the
verdict in the summary and JSON artifact. None of them hides the number.

1. **PR label (CI):** add `perf-regression-allowed` to the pull request. The
   `gate` job in `.github/workflows/bench.yml` re-runs with
   `--allow-regression`.
2. **Manual dispatch:** run the `Benchmarks` workflow with
   `allow_regression=true`.
3. **Local:** pass `--allow-regression` to `bench:gate` or `bench:ab`.

An override converts exit 1 to exit 0. It does not convert exit 2.
An inconclusive result or a crashed bench still fails. There is no measured
regression to accept in that case. There is only an absence of evidence.
The reviewer who applies the override owns the regression. State why in
the PR.

## Test a performance claim

To test "this change is faster", put the change on a ref and run:

```bash
bun run bench:ab --base main --head my-branch --bench ingest-traces
```

Quote the verdict line, not a single run. Allowed claim, from real output:
"PROVEN FASTER: every compared bench improved beyond threshold with separated
MAD intervals", with the per-bench table attached. If the command exits 1 or
2, the claim is not proven. Say that, with the table.

Rules that keep the claim honest:

- Compare two refs, never one run against this directory's historical
  numbers or against `baseline.json`.
- Change one thing between the refs. A base that also lacks an unrelated
  refactor measures both.
- Keep the seed shape fixed. `extraArgs` changes are a new benchmark, not a
  faster one.

## `baseline.json` is report-only

`bench/baseline.json` records medians from one machine at the recorded commit.
It exists so nightly logs can show drift direction. It never gates.
CI runners and developer machines differ by more than the thresholds above.
An absolute comparison would fail or pass for the wrong reason.
Regenerate it with `bun run bench:baseline` when seed shapes change.
Do not hand-edit it.

## Cold-start runs outside the PR gate

`motel-cold-start` spawns the real TUI under a PTY (`script(1)`) and waits for
the first painted frame. PTY timing on shared Linux runners is too noisy.
The invocation is also BSD/macOS-shaped. Cold-start is therefore advisory:

- Nightly: the `cold-start` job on `macos-latest`, `continue-on-error`.
- Manual: dispatch the `Benchmarks` workflow, or
  `bun run bench --bench motel-cold-start` locally on macOS.
- Explicit A/B: `bun run bench:ab --base <ref> --head <ref> --bench motel-cold-start --expect faster`.

## CI map (`.github/workflows/bench.yml`)

| Trigger | Job | Effect |
| --- | --- | --- |
| `pull_request` | `gate` | Same-runner A/B, base PR sha vs head PR sha. Blocking unless `perf-regression-allowed`. Artifact + job summary always uploaded. |
| Nightly schedule | `nightly` | Gated benches at trunk, delta vs `baseline.json` printed. Report-only. |
| Nightly schedule | `cold-start` | macOS, advisory. |
| Manual dispatch | `manual` | Plain run, or A/B when `base_ref` is set. `allow_regression` input mirrors the PR label. |

## Add a benchmark

1. Write `bench/<name>.ts` on the shared harness in
   `bench/lib.ts`. Keep the `METRIC` stdout lines, accept `--out`,
   and put every measured sample in the result `samples` array. Timing must
   cover only the operation under test, and each run needs isolated state
   (temp DB, temp runtime dir, random port).
2. Add a registry entry in `bench/registry.ts` with the percentage
   threshold and millisecond floor you can defend, plus default
   warmups/iterations.
3. Set `gated: true` only if the bench is in-process and deterministic
   enough for shared runners. Anything PTY-, daemon-, or network-shaped
   stays `gated: false` until evidence says otherwise.
4. Add a case doc in this directory: goal, seed shape, hypotheses, and keep /
   discard history with the command that produced each number.
5. Add the `bench:<name>` script to `package.json`.
6. Prove the gate can fail: run `bench:ab`/the gate against a ref with a
   deliberately slowed hot path and confirm exit 1 names that bench. Revert
   the slowdown. An unfalsifiable gate is decoration.

## Investigation notes

- [Ingest traces](cases/ingest-traces.md) — `TelemetryStore.ingestTraces` writer path.
- [Ingest logs](cases/ingest-logs.md) — `TelemetryStore.ingestLogs` writer path.
- [Search spans](cases/search-spans.md) — `TelemetryStoreReadonly.searchSpans` read path.
- [Cold start](cases/motel-cold-start.md) — full `motel` TUI start to first paint.

Numbers in those case docs are historical notes from the investigation that
produced them. Each case doc states its date and machine where recorded. The
gate does not use them as a baseline.

## Prior art considered

Checked on 2026-12-12 before adopting this harness shape. Nothing off the
shelf covers same-runner git-ref A/B over process-isolated script benches
with a blocking verdict, which is the part CI needs. The measurement scripts
stay ours either way. Only the orchestration and verdict layer was a
candidate for replacement.

- **Effect upstream harness** (`packages/effect/runtimeperf/` in
  Effect-TS/effect): internal, not a published package. Separate processes
  as statistical observations, alternating base/head order, paired log-ratio
  bootstrap, git worktrees, `--fail-on-regression`. This independently
  validates the design here (fresh process per observation, interleaving,
  worktrees). Built for synchronous batched tasks under Node/pnpm. Not
  drop-in for SQLite ingest or PTY startup benches.
- **`@effect-bench/core`** (community, Nov 2026): Effect-native DSL, fresh
  process forks, interleaved rounds, pooled t-interval on log medians,
  baseline verdicts and exit codes. Not adopted: days old with minimal
  adoption at evaluation time, it never starts a database or daemon, its
  SQL bench excludes commit cost (the ingest benches measure exactly that),
  comparisons use recorded baseline files rather than two git refs, and
  bench files load through Node type stripping while these benches are Bun
  scripts. Revisit when it matures or a bench becomes a pure in-process
  Effect function.
- **`mitata`, Tinybench / Vitest `bench`, `@effect/vitest` bench:** strong
  in-process microbenchmarkers. No git-ref comparison, no CI gate verdict,
  no process or PTY isolation. Right tool for a future nanosecond-level
  pure-function bench. Wrong shape for ingest/search/cold-start.
- **`ostia`:** Bun-native, `ostia ab` alternates working tree vs HEAD with
  exit-code gating and JSON events. Closest dedicated gate candidate found.
  Not adopted: new single-maintainer project at evaluation time, in-process
  task functions or whole-command timing (whole-command timing would include
  Bun startup and seed generation that these benches deliberately exclude).
- **Bun:** no builtin bench runner. Bun docs recommend `mitata` for
  microbenchmarks and `hyperfine` for CLI commands. `hyperfine` times whole
  commands, which includes process startup and seed setup.
- **`bench-shared-daemon`:** pre-existing manual contention probe. Kept as a
  manual tool, not part of the gate.

Statistical note: upstream harnesses pair observations by round and analyze
log ratios. The verdict here pools samples and requires non-overlapping
median±MAD intervals, which is coarser. Every JSON result stores the raw
samples, so `compare.ts` can upgrade to paired analysis without touching the
bench scripts.

## Files

| Path | Role |
| --- | --- |
| `bench/lib.ts` | Shared stats, argument parsing, JSON result shape. |
| `bench/registry.ts` | Bench definitions and gate thresholds. Single source for both. |
| `bench/compare.ts` | Pure verdict logic. Unit-tested in `compare.test.ts`. |
| `bench/run.ts` | Single-checkout runner (`bench`, `bench:baseline`). |
| `bench/ab.ts` | Same-runner A/B runner (`bench:gate`, `bench:ab`). |
| `bench/<name>.ts` | One measured operation per script. |
| `bench/baseline.json` | Report-only recorded medians. |
| `bench/results/` | Local/CI run output. Git-ignored except uploaded artifacts. |
