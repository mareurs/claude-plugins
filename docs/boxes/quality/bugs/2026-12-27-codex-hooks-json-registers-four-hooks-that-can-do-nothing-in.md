---
kind: entry
status: open
title: codex-hooks.json registers four hooks that can do nothing in Codex
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Seen:** `codescout-companion/hooks/codex-hooks.json` registers

- `worktree-activate.mjs` on PostToolUse `EnterWorktree`: Codex has no such tool (`tests/fixtures/codex-payloads/matches.json`, run);
- `wake-on-job-end.mjs`: Codex ignores `asyncRewake`, the hook ends at once (run). Each `run_command` call starts one node process for it;
- `wake-vs-agent-stop.mjs` and `wake-missed-jobs.mjs`: they read the maps that `wake-on-job-end.mjs` writes, and in Codex it writes none (read).

`tests/test_codex_payloads.py` lists them in `MATCHES_NOTHING` and `SILENT`.

**Fix, not started:** taking a group out moves the saved state of every group after it (memory `research/codex-hook-measurements-20261111`, "Hook state is keyed by position"), so it needs a decision.
