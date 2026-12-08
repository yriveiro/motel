# isaac-renner/motel — commit catalog

[← catalog index](../README.md) · [overlaps](../overlaps.md) · [removed ledger](../removed.md)

- fork: https://github.com/isaac-renner/motel
- created 2026-04-22 · last push 2026-04-22
- unique commits vs upstream `3118621`: **1**
- changes to port: **1** · removed as already implemented: **0**
- areas: `platform`

Commits that carry the same diff (rebases, merges, re-releases) are one entry; every SHA is kept.
`Overlap` marks a capability that another fork also implemented — the tag links to the shared cluster.

---

## 1. Add flake-based Nix packaging for Home Manager

- **diff-id:** `34eee148c2` · **area:** `platform` · **upstream check:** gap (0% of added lines already in upstream tree)
- **commits (1):**
  - `c1d5c495954c6b46a6c848fe54968bcaf3c10253` · 2026-04-22 · Add flake-based Nix packaging for Home Manager · [diff](https://github.com/isaac-renner/motel/commit/c1d5c495954c6b46a6c848fe54968bcaf3c10253)
- **implements:** Adds `flake.nix` (186 lines) and `flake.lock` (pinning `NixOS/nixpkgs` `nixpkgs-unstable` at rev `b86751bc4085`), plus a new `## Nix / Home Manager` README section and two `.gitignore` entries (`.direnv/`, `.envrc`). `flake.nix` builds `mkMotel` with `stdenvNoCC`: a `fileset`-based `source` excluding `.git`, `node_modules` (root and `web/`), `web/dist`, `.motel-data`, `.otel-data`, `.direnv`, `.envrc`, and `result`; a fixed-output derivation `motel-node-modules` running `bun install --frozen-lockfile` into `$out/lib/node_modules` with `outputHashMode = "recursive"` and hardcoded `outputHash = "sha256-6cvUQ2Q0FWSbqHYPU0NlAM53gQVLSGdqTQ1pVpK2Ra8="`; and the package derivation that copies those modules back, runs `bun run web:build`, installs `src/`, `web/dist/`, `package.json`, `bun.lock`, `tsconfig.json`, `LICENSE`, `README.md`, `AGENTS.md`, and wraps `${pkgs.bun}/bin/bun` into `$out/bin/motel` (flag `src/motel.ts`) and `$out/bin/motel-mcp` (flag `src/mcp.ts`). Exposes `overlays.default`, `packages.<system>.{motel,default}` for x86_64/aarch64 linux and darwin, matching `apps.<system>.{motel,default}`, and a `devShells.<system>.default` containing `pkgs.bun`. Version comes from `lib.importJSON ./package.json`.
- **solves:** There was no way to install motel declaratively on NixOS or via Home Manager, so users had to hand-install Bun and clone the repo; this makes motel an overlay/package input (`motel.packages.${system}.default`) and gives contributors a reproducible `nix develop` shell with Bun.
- **candidates:** `nix-flake` `home-manager-packaging` `nix-overlay` `devshell` `fixed-output-bun-node-modules`
- **labels:** `platform/nix`
- **port-risk:** medium — self-contained as new files, but the `outputHash` is bound to a specific `bun.lock` (must be refreshed for this fork's lockfile), the flake copies an explicit file allowlist (`AGENTS.md`, `tsconfig.json`, `src/motel.ts`, `src/mcp.ts`, `web:build`) that drifts as the tree grows, and the commit also edits `README.md` and `.gitignore`, which collide with any concurrent docs/gitignore change.
