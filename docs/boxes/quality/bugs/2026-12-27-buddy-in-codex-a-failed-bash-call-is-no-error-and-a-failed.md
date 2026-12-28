---
kind: entry
status: taken
title: 'buddy in Codex: a failed Bash call is no error, and a failed git commit counts as a commit'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen (run):** `tests/fixtures/codex-payloads/bash-fail.json` with the command `git commit -m x` through `handle_post_tool_use`: `last_commit_ts` is set and `recent_errors` stays empty. In Claude Code the same call sets no commit and one error (`buddy/tests/test_real_payloads.py`).

**Cause:** Codex sends a failed command as a PostToolUse whose `tool_response` is the printed text, without an exit code. It has no `PostToolUseFailure`; the group in `buddy/hooks/hooks.json` is ignored.

**Not affected:** a failed call through codescout's `run_command` carries `exit_code`, and test counts are read from the text.

**Fix, not started:** the payload does not say whether the command failed. For a commit the printed `[branch sha]` line could tell. For other commands nothing can.
