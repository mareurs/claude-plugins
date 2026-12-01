---
kind: entry
status: open
title: the REPL has no CLAUDE_CODE_SESSION_ID, so box scratch add refuses
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
severity: low
status_since: 2026-12-01
---

**Summary:** the REPL has no CLAUDE_CODE_SESSION_ID, so box scratch add refuses.

**Symptom:** `codescout box scratch add` run through `$` refuses with "no session id". The same call from the Bash tool works.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-the-repl-has-no-claude-code-session-id-so-box).

**Resume:** Pass the session id into the REPL shell environment.
