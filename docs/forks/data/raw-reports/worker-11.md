# davemooreuws — davemooreuws

input-commits: 1
logical-changes: 1
sha-check: 1/1

## 1. Give processIdentity a real Windows implementation via kernel32 FFI

diff-id: 05b97cc6be
area: daemon
commits:
- `f404acd0bced036ccbe8c4ba70bf6e9b89b2ce6d` · 2026-09-23 · fix(daemon): verify process identity on Windows
implements: Adds `windowsProcessStartTime(pid)` to `src/registry.ts`, which `dlopen`s `kernel32.dll` through `bun:ffi` and calls `OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, …)` + `GetProcessTimes` to read the process creation FILETIME (returned as a decimal string), closing the handle in a `finally`. `processIdentity` now branches on `process.platform === "win32"` to use it instead of `Bun.spawnSync(["ps","-p",…,"-o","lstart="])`, which does not exist on Windows and previously caused the function to return `null` there. The symbols table is cached in a module-level `kernel32` lazy, and `src/daemon.test.ts` wraps the SIGSTOP-based force-kill test in `test.skipIf(process.platform === "win32")`.
solves: On Windows `isManagedDaemonProcess` could never match, so every registry entry written by a live daemon looked unverified and was deleted by `listAliveEntries`; the daemon also could not safely identify or force-kill its own stale instances. Using FFI rather than spawning PowerShell keeps the identity check cheap enough for the daemon polling loops.
overlap-candidates: process-identity, windows-support, daemon-registry, bun-ffi, stale-daemon-cleanup
port-risk: low — self-contained addition to `src/registry.ts` next to the existing `processIdentity` (present at upstream `3118621`) plus a one-line test annotation in `src/daemon.test.ts`.

STATUS: DONE
VERIFIED: sha-check 1/1
OUTCOME: 1 logical change cataloged
