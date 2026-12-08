# Fork catalog — `kitlangton/motel`

Upstream stopped at `3118621` *"chore(release): prepare 0.2.8 (#20)"* (pushed 2026-10-26).
**`yriveiro/motel` main is the same commit** — there is no divergence to reconcile, so
everything here is work that exists only in a fork and could be ported onto that base.

## What is in here

| | |
| --- | --- |
| forks inspected | **33** (every fork GitHub lists) |
| forks with unique commits | **23** |
| unique commits (not in upstream `main`) | **214** |
| logical changes (commits with the same diff collapsed) | **158** |
| changes removed as already implemented at the fork point | **12** |
| changes dropped by request | **1** |
| **changes still to port** | **145** |
| port tasks filed as issues with a patch artifact | **114** |
| capabilities implemented independently in ≥2 forks | **12** |
| changes carrying a cross-fork overlap tag | **62** |

## Read in this order

| file | use it for |
| --- | --- |
| **[../../backlog/README.md](../../backlog/README.md)** | the 114 port tasks filed as GitHub issues, one per change, each with its patch |
| **[CATALOG.md](CATALOG.md)** | the whole catalog as one document: roster, overlaps, every entry, backlog |
| **[resume-backlog.md](resume-backlog.md)** | what to port, in what order, and what to skip because upstream already has it |
| **[by-fix.md](by-fix.md)** | all changes grouped by what they fix, across forks |
| **[overlaps.md](overlaps.md)** | the same capability built more than once — pick one implementation |
| **[by-fork/](by-fork/)** | every unique commit of one fork: what it implements, what it solves |
| [data/catalog.tsv](data/catalog.tsv) | the whole catalog as one machine-readable table |
| [data/commits.tsv](data/commits.tsv) | all 214 commits with patch-id, date, subject and GitHub link |
| [data/clusters.tsv](data/clusters.tsv) | logical changes: which SHAs share one diff |
| [data/raw-reports/](data/raw-reports/) | the 27 worker reports verbatim, before assembly |

## Fork roster

| fork | unique commits | changes to port | removed | top capabilities | last push |
| --- | ---: | ---: | ---: | --- | --- |
| [aryasaatvik](by-fork/aryasaatvik.md) | 114 | 71 | 0 | `release-automation`, `launchagent`, `effect-upgrade` | 2026-11-16 |
| [UsefulSoftwareCo](by-fork/usefulsoftwareco.md) | 35 | 26 | 0 | `retention`, `fts-search-index`, `ingest-bounding` | 2026-11-12 |
| [notkadez](by-fork/notkadez.md) | 14 | 9 | 1 | `attribute-index`, `ai-call-index`, `fts-search-index` | 2026-05-19 |
| [msutkowski](by-fork/msutkowski.md) | 7 | 7 | 0 | `retention`, `fts-search-index`, `daemon-port-env` | 2026-10-10 |
| [phall1](by-fork/phall1.md) | 7 | 5 | 2 | `ingest-status-codes`, `ai-call-detection`, `log-severity` | 2026-06-03 |
| [tim-smart](by-fork/tim-smart.md) | 7 | 5 | 2 | `http-api-surface`, `formatting`, `tui` | 2026-04-23 |
| [Actabl](by-fork/actabl.md) | 6 | 4 | 2 | `ingest-http-body`, `otlp-protobuf` | 2026-04-18 |
| [PepijnSenders](by-fork/pepijnsenders.md) | 2 | 2 | 0 | `web-live-updates`, `spa-permalinks` | 2026-07-04 |
| [chiefnoah](by-fork/chiefnoah.md) | 2 | 1 | 1 | `missing-parent-span` | 2026-04-19 |
| [endalk200](by-fork/endalk200.md) | 2 | 2 | 0 | `log-severity`, `web-trace-detail` | 2026-06-03 |
| [fbehrens](by-fork/fbehrens.md) | 2 | 2 | 0 | `effect-upgrade` | 2026-11-21 |
| [femitubosun](by-fork/femitubosun.md) | 2 | 1 | 1 | `ingest-http-body` | 2026-04-18 |
| [hynj](by-fork/hynj.md) | 2 | 2 | 0 | `async-ingest-worker`, `http-api-surface` | 2026-04-26 |
| [jyecusch](by-fork/jyecusch.md) | 2 | 2 | 0 | `daemon-registry`, `effect-upgrade` | 2026-09-24 |
| [timothy-taylor](by-fork/timothy-taylor.md) | 2 | 2 | 0 | `effect-upgrade` | 2026-11-12 |
| [DomiR](by-fork/domir.md) | 1 | 0 | 1 | — | 2026-06-19 |
| [davemooreuws](by-fork/davemooreuws.md) | 1 | 1 | 0 | `windows-support` | 2026-09-23 |
| [isaac-renner](by-fork/isaac-renner.md) | 1 | 0 | 1 | — | 2026-04-22 |
| [julianarchila](by-fork/julianarchila.md) | 1 | 1 | 0 | `ai-call-detection` | 2026-07-15 |
| [maxandron](by-fork/maxandron.md) | 1 | 1 | 0 | `effect-upgrade` | 2026-10-16 |
| [meeladdawood](by-fork/meeladdawood.md) | 1 | 1 | 0 | `effect-upgrade` | 2026-08-30 |
| [sms-swe](by-fork/sms-swe.md) | 1 | 0 | 1 | — | 2026-04-24 |
| [stephanschubert](by-fork/stephanschubert.md) | 1 | 0 | 1 | — | 2026-07-14 |
| yriveiro | 0 | 0 | 0 | — | 2026-10-26 | identical to upstream (0 behind) |
| bryanbanda | 0 | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| ewgenius | 0 | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| guidefari | 0 | 0 | 0 | — | 2026-06-05 | readable, 0 own commits (7 behind) |
| dakdevs | 0 | 0 | 0 | — | 2026-05-09 | readable, 0 own commits (9 behind) |
| eersnington | 0 | 0 | 0 | — | 2026-06-26 | readable, 0 own commits (4 behind) |
| shuv1337 | 0 | 0 | 0 | — | 2026-06-26 | readable, 0 own commits (4 behind) |
| estilles | 0 | 0 | 0 | — | 2026-09-02 | readable, 0 own commits (0 behind) |
| skoshx | 0 | 0 | 0 | — | 2026-04-18 | readable, 0 own commits (25 behind) |
| idevelopyr1 | ? | ? | ? | — | ? | **not clonable** — GitHub returns 404 while still listing the fork |

Only one row above is unreadable. The nine "0 own commits" forks were fetched like every
other fork and their branches are present in the bare clone. Their default branch simply sits
at an older upstream commit, so they contribute nothing to the catalog. idevelopyr1 is the
single exception: GitHub still lists it in the forks API, but the repository itself returns
404 to this account, so it is either deleted or private and its history is a named gap.

## Method

1. Bare clone of upstream; every fork added as a remote and **all** its branches fetched
   (`git fetch <fork> '+refs/heads/*:refs/remotes/<fork>/*'`). Branch work counts, not just `main`.
2. Unique commit = reachable from a fork ref, not reachable from upstream `main`
   (`git rev-list --remotes=<fork>/* --not main`). Verified disjoint: the 27 worker slices
   covered 214/214 commits with zero overlap and zero gaps.
3. *Logical change* = commits with an identical `git patch-id`. Forks rebased and re-merged,
   so one change often appears as 2–4 commits; they are grouped, never dropped.
4. Each logical change was read as a real diff by a worker, which recorded what it
   implements, what it solves, its area, and its port risk.
5. Cross-fork tags were assigned by capability, not by SHA: 361 free-form slugs from the
   workers were mapped onto 16 canonical capabilities, and a change is tagged when another
   fork also implements that capability.

## Two caveats worth knowing

- **`upstream check` is a heuristic.** It is the share of a change's added lines (length ≥ 20,
  non-import) that already appear somewhere in the upstream `3118621` tree. `likely-present`
  means *look before you port*, not proof. The verdicts quoted in
  [resume-backlog.md](resume-backlog.md) were additionally checked with `git grep` against that tree.
- **Nothing here was built or run.** Workers read diffs; no fork was cloned, compiled or tested.
  Port risk is a reading of the diff, not a measurement.

## Overlap at a glance

The five capabilities with the most independent implementations:

- **`effect-upgrade`** — 6 forks (aryasaatvik, fbehrens, jyecusch, maxandron, meeladdawood, timothy-taylor) · 14 changes
- **`ingest-http-body`** — 4 forks (Actabl, UsefulSoftwareCo, femitubosun, phall1) · 4 changes
- **`retention`** — 3 forks (UsefulSoftwareCo, aryasaatvik, msutkowski) · 14 changes
- **`fts-search-index`** — 3 forks (UsefulSoftwareCo, msutkowski, notkadez) · 8 changes
- **`async-ingest-worker`** — 3 forks (UsefulSoftwareCo, aryasaatvik, hynj) · 5 changes
