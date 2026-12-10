---
kind: entry
status: open
title: tools.list() inside a REPL script does not name REPL, so the tool list cannot show that Code Mode is on
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: REPL script run in session claude-plugins-1e, 2026-11-29
status_since: 2026-11-29
topics:
- code-mode
- repl
---

**What:** Inside a Code Mode `REPL` script, `tools.list()` does not name `REPL`. A session that runs scripts through the `REPL` tool answers `tools.list().includes('REPL')` with false. So the check "is there a REPL tool" cannot be made from the tool list, and a missing name there does not show that Code Mode is off.

**Checked by:** run twice in the session claude-plugins-1e (profile ~/.claude-codemode, model Sonnet 5.5, build 2.1.332, `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1`), once at 149 names and once, after `/reload-plugins`, at 148. Both times `includes('REPL')` was false and no name matched `/repl/i`. The same scripts ran through the `REPL` tool, so it existed.

**Why it matters:** the passover and the open question "Does this session run Code Mode proper" settle the question by looking for `REPL` in the tool list ("ToolSearch select:REPL, or read the tool list"). That check gives a false negative. Prove Code Mode by the call itself: a script that runs, or `tool_use_id` values starting with `repl_` in a `tool.call` hook. Not checked: whether `ToolSearch` with `select:REPL` finds it.
