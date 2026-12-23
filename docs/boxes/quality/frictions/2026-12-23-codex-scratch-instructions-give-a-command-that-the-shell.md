---
kind: entry
status: fixed-verified
title: Codex scratch instructions give a command that the shell cannot address
closed: 2026-12-23
created: 2026-12-23
entry_kind: friction
friction_kind: wrong-guidance
log:
- '2026-12-23 inbox created codescout:986e20a8-71f3-4d22-b814-26b1e187157d'
- '2026-12-23 inbox -> fixed-verified codescout:anonymous'
status_since: 2026-12-23
tool: SessionStart
---

Observed in a Codex API session on 2026-12-23. The injected session context said a scratch box and plan already existed, then showed bare `codescout box scratch list` as the way to open it. Running the exact command from the repository root exited 2 with "NOT DONE — no session id (CLAUDE_CODE_SESSION_ID, CODEX_SESSION_ID or ANTIGRAVITY_CONVERSATION_ID)". The CLI suggested creating a worklog, which does not recover the existing scratch plan. Ordinary project box commands worked from the same shell.

This was a native shell invocation. The related codemode issue [[2026-12-01-the-repl-has-no-claude-code-session-id-so-box-scratch-add]] tracks the same refusal in the Claude Code REPL.

## Closed

Fixed in cd74efc6. The Codex SessionStart fixture now checks the identity-aware run_command route and the native shell's explicit session ID. The live shell refused the command with its identity removed and read the original scratch plan with its identity present. SessionStart and payload suites passed.
