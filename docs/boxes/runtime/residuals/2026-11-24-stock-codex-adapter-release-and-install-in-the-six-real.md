---
kind: entry
status: done
title: 'Stock Codex adapter: release and verify the installed profiles'
closed: 2026-12-29
created: 2026-11-24
entry_kind: residual
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-30 edited:title codescout:anonymous'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**What is open:** Source is merged (plugin `6e3036a`, codescout `f6d96e59f`). The release and installation checks are still open. On this workstation the Codex scope is `~/.codex`; the Claude Code scope is the installed release roster.

**Done when:** verify the adapter release, confirm each installation uses its own profile's cache, and run one smoke test in `~/.codex` and each applicable Claude Code profile.

**From:** docs/boxes/quality/bugs/2026-11-24-harness-neutral-session-identity-and-provenance-are-needed.md (closed 2026-11-24).

**Promoted from:** [[2026-11-24-identity-the-stock-codex-adapter-is-merged-but-not-released]]

## Now

2026-12-25, on the NVIDIA laptop: `codescout-companion` 1.27.13 is installed in the Claude Code profiles checked (`~/.claude`, `-sdd`, `-kat`, `-stef`, `-codemode`), each from its own cache, and in `~/.codex`; box entries carry `codex:` identities. Still open: the same check on the AMD desktop, and one dedicated smoke test in Codex.

## Closed

Checked on 2026-12-29 on the desktop workstation (the laptop was checked on 2026-12-25): companion 1.31.0 is installed in all six Claude Code profiles, each record under its own profile root, and in `~/.codex`. The smoke test in Codex is real use: five Codex sessions of 2026-12-28 on companion 1.30.4 to 1.30.9 made between 43 and 926 codescout calls each.
