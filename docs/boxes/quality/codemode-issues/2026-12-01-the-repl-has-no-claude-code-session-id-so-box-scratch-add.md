---
kind: entry
status: fixed
title: the REPL has no CLAUDE_CODE_SESSION_ID, so box scratch add refuses
closed: 2026-12-28
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
- '2026-12-28 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Summary:** the REPL has no CLAUDE_CODE_SESSION_ID, so box scratch add refuses.

**Symptom:** `codescout box scratch add` run through `$` refuses with "no session id". The same call from the Bash tool works.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-the-repl-has-no-claude-code-session-id-so-box).

**Resume:** Pass the session id into the REPL shell environment.

## Closed

Seen live on 2026-12-28 in a headless Code Mode script (build 2.1.358, codescout connected, one run each with the same prompt). Before d72f273f every fix below was dead: Claude Code had changed the id of a script's call and the redirect no longer knew it. After it: `echo $CLAUDE_CODE_SESSION_ID` gave the session id, and `codescout box scratch add` filed its entry.

- **SHA:** d72f273fa025c00c29860f7f2f298a70d37b7a02 (main)
- **patch-id:** dd4df8716207e9795f7270f046dff813d54005bb
- also c4f0123e
