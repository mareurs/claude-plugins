---
kind: entry
status: fixed
title: 'check-profile-parity.sh fails with 25 problems: three profiles record installPath in the working tree, so buddy, codescout-companion and session-bridge count as cross-profile with missing cache'
closed: 2026-12-23
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> fixed codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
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

## Found (2026-12-23)

- The working-tree records are deliberate: session `ac600bfe` wrote them with `jq` on the operator request of 2026-12-19 14:08Z (load our plugins directly from the repository).
- Claude Code 2.1.357 loads a local-path marketplace from the folder anyway (`claude plugin list`: `Read from:`), while `install` and `update` record the cache path.
- `code-status/hooks/register.tsx` looks for buddy only under `<profile>/plugins/cache/`, which the three profiles lack (read in code, not observed).
- The three marketplace skews are gone after `claude plugin marketplace update`: 22 problems are left, 18 records and 4 Codex.

## Done (2026-12-23)

Caches re-seeded and records repointed with `bump-cache.sh` and `repoint-install-records.sh`; the marketplace added to `~/.codex` again and the four listed plugins installed (hook approval is the operator's). `check-profile-parity.sh` answers `Profile parity holds`. Documents corrected in `21f7b7ce`.

## Proposal as it was put to the operator

Proposal (Opus): keep cache paths in the records (`bump-cache.sh`, then `repoint-install-records.sh`) and correct the documents that say skills load from the cache. `~/.codex` holds no marketplace of this repository: install there again, or drop Codex from `scripts/harness-targets.json`.
