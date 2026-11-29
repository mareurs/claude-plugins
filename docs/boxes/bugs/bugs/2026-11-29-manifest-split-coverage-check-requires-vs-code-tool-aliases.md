---
kind: entry
status: fixed
title: 'manifest split: coverage check requires VS Code tool aliases in the Claude Code mod'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:anonymous'
- '2026-11-29 open -> fixed codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

The manifest split suite fails after the Codex command hooks gain aliases for VS Code's Codescout tools.

## Now

**Reproduction:** In a clean export of commit `8fd6eb48`, run `bash tests/test-manifest-split.sh`. The coverage assertion and checker self-test fail. The assertion reports `codescout-x` for the edit and post groups and `codescout-workspace` for the post group.

**Cause:** Commit `582b875f` added VS Code alias alternatives to the Codex command-hook manifest. `tests/lib/hook-coverage.mjs:71` expands those alternatives and checks them against Claude Code's `register.ts` along with the Claude tool names.

**Expected:** The check verifies every Claude tool name against the correct Claude mod group and permits the VS Code-only alternatives in the Codex manifest.

**Related test failure from the same change:** On the same clean export of `8fd6eb48`, `node --test sdd/hooks/lib.test.mjs` fails `copy parity with codescout-companion > isCodescoutTool`. Commit `582b875f` adds the `codescout-<tool>` spelling to the companion version of `isCodescoutTool` while the SDD version still ends at `codescout/<tool>`. Both failures also occur in `bash tests/run-all.sh`.

## Closed

Fixed: tests/lib/hook-coverage.mjs skips the codescout-<tool> spelling (only the Codex manifest matches it; the Claude Code mod never sees it), and sdd/hooks/lib.mjs isCodescoutTool gains `codescout-<name>` like the companion copy. test-manifest-split.sh 24/24, sdd lib.test.mjs 37/37.
