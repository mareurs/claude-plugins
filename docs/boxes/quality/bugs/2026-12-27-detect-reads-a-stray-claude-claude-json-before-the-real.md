---
kind: entry
status: open
title: detect reads a stray ~/.claude/.claude.json before the real ~/.claude.json when CLAUDE_CONFIG_DIR is unset
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-27
---

**Seen (read in code, not reproduced through a hook):** `codescout-companion/hooks/detect.mjs` (`userConfigs`, `binarySearch`), the same lists in `hooks/core/lib-core.mjs`, and `scripts/detect.py` look at `<config dir>/.claude.json` first, with `~/.claude` when `CLAUDE_CONFIG_DIR` is unset, and at `~/.claude.json` last.

**Why it is wrong:** measured 2026-12-27 in an empty HOME with `CLAUDE_CONFIG_DIR` unset: Claude Code made and used `~/.claude.json` and left an existing `~/.claude/.claude.json` alone. So a stray file can name another server or another binary path. The binary search also falls back to `~/.claude.json` when `CLAUDE_CONFIG_DIR` is set, which is another profile's file.

**Effect:** only when both files exist and hold different codescout entries. Root `CLAUDE.md` § Config Dir Resolution states the right rule since f6a2bfe9.

**Fix:** use `${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json` as the one path in the three files, with a case in `detect.test.sh` that holds both files.
