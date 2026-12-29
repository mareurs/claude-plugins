---
kind: entry
status: dropped
title: 'Linux workstation: four Claude Code profiles are live, with their project-dir counts'
closed: 2026-12-29
created: 2026-11-24
entry_kind: measurement
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-12-29 open -> dropped codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
topics:
- machine-linux
---

**All four Claude Code profiles are live and in use here** — `~/.claude`, `~/.claude-sdd`,
`~/.claude-kat`, `~/.claude-stef`. The list is `PROFILES` in `scripts/lib-profiles.sh`, and each
profile has a `claude-*` alias in `~/.bashrc`. Measured 2026-08-26 (the first three) and
2026-11-12 (all four):

- `claude` is on PATH at `~/.local/bin/claude`. `uname -sr` → `Linux 7.1.9-zen1-2-zen`
  (Arch zen kernel — **not** WSL, which reports `*-microsoft-standard-WSL2`).
- `~/.claude` (657 project dirs), `~/.claude-sdd` (183), `~/.claude-kat` (110),
  `~/.claude-stef` (26) — all four carry real session history, and `.claude-kat` is a routine
  working profile. (The 2026-08-26 counts for the first three were 256, 49 and 18.)

**Valid:** dated 2026-11-12

## Now

**Host:** the AMD desktop. The body was measured there and was not checked again on 2026-12-25.

On the second Linux host, the NVIDIA laptop (GTX 1660 Ti), measured 2026-12-25: six profile directories, the four above plus `~/.claude-albert` and `~/.claude-codemode`. The release roster is `CLAUDE_PROFILES` in the git-ignored `.env` of each checkout, not a list in a script.

## Closed

Out of date and covered. On the AMD desktop six profiles are live (checked 2026-12-29: `CLAUDE_PROFILES` in `.env` lists the same six). The roster is that line of the git-ignored `.env`; `scripts/lib-profiles.sh` reads it. The local notes of the workstation name the profiles.
