---
kind: entry
status: fixed
title: detect reads a stray ~/.claude/.claude.json before the real ~/.claude.json when CLAUDE_CONFIG_DIR is unset
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Seen (read in code, not reproduced through a hook):** `codescout-companion/hooks/detect.mjs` (`userConfigs`, `binarySearch`), the same lists in `hooks/core/lib-core.mjs`, and `scripts/detect.py` look at `<config dir>/.claude.json` first, with `~/.claude` when `CLAUDE_CONFIG_DIR` is unset, and at `~/.claude.json` last.

**Why it is wrong:** measured 2026-12-27 in an empty HOME with `CLAUDE_CONFIG_DIR` unset: Claude Code made and used `~/.claude.json` and left an existing `~/.claude/.claude.json` alone. So a stray file can name another server or another binary path. The binary search also falls back to `~/.claude.json` when `CLAUDE_CONFIG_DIR` is set, which is another profile's file.

**Effect:** only when both files exist and hold different codescout entries. Root `CLAUDE.md` § Config Dir Resolution states the right rule since f6a2bfe9.

**Fix:** use `${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json` as the one path in the three files, with a case in `detect.test.sh` that holds both files.

## Fix provenance

- **SHA:** 530c1570 (main)
- **patch-id:** 93bc70551ccaace05a470ab20a6075a628d487d1

## Closed

The three detectors read `${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json` and no other `.claude.json`. Tests with both files present, red before the change: `hooks/detect.test.sh` (case F2) and `hooks/core/lib-core.test.mjs`. Released locally in codescout-companion 1.30.2.
