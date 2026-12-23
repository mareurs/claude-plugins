---
kind: entry
status: open
title: 'check-profile-parity.sh fails with 25 problems: three profiles record installPath in the working tree, so buddy, codescout-companion and session-bridge count as cross-profile with missing cache'
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
severity: medium
status_since: 2026-12-23
---

## Observed (2026-12-23)

`./scripts/check-profile-parity.sh` exits 1: `FAILED: 25 profile-parity problem(s) across 11 plugin(s)`.

- `~/.claude`, `~/.claude-sdd`, `~/.claude-kat`: `installPath` of buddy (0.13.3), codescout-companion (1.27.7) and session-bridge (0.8.13) is the working tree of this checkout, reported as CROSS-PROFILE plus MISSING CACHE.
- Codex: buddy, codescout-companion, session-bridge and legible are listed in `scripts/harness-targets.json` but not installed.
- Three ORPHAN sdd pins (`.claude-codemode`, `.claude-stef`).
- MARKETPLACE SKEW: anthropic-agent-skills, caveman, superpowers-marketplace.

## Effect

`scripts/pre-push-guard.sh` blocks a pushed version change while parity fails.

## Not checked

Whether the working-tree `installPath` is a deliberate dev setup, and which change wrote it.
