---
kind: entry
status: fixed
title: CLAUDE.md and memory agent-dispatch-hooks say subagents never receive codescout server_instructions; two subagents of one session received them
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: low
status_since: 2026-12-26
---

**Summary:** `CLAUDE.md` § codescout-companion and memory `agent-dispatch-hooks` (lines 74, 175) state "Subagents do not receive codescout's server_instructions (claude-code#29655)". On 2026-12-25, Claude Code `2.1.358 (Claude Code)`, profile ~/.claude-stef, session dccb64c1, two general-purpose subagents (model sonnet) each reported an "MCP Server Instructions" block for codescout in their context. One quoted its first lines verbatim: "codescout MCP — code intelligence." / "## Iron Laws (never X, do Y)", and said it arrived as a mid-conversation system message after its first tool call. Both also received the SubagentStart pointer.

**Not verified:** two self-reports of subagents, no controlled test; not checked with a subagent whose codescout tools are never loaded, nor on Codex. The narrower claim "the hook is the only channel before the first tool call" is consistent with what they saw.

**Why it matters:** the claim is the stated reason for the 3.4 KB SubagentStart pointer. If the server instructions do arrive, the pointer's STEP 3 routing rules duplicate them, and the pointer can shrink to STEP 1-2 (load the tools, enter the project).

**Probed 2026-12-25 (same session, two Opus subagents, one run each):**
- A subagent forbidden to call any tool: the codescout server-instructions section is absent; the SubagentStart block is present. Nine codescout tools were callable at once (create_file, edit_code, edit_file, grep, memory, read_file, run_command, search_by_description, symbols) and five were deferred names (get_guide, references, symbol_at, tree, workspace).
- A subagent that made exactly one ToolSearch call: absent before the call; after it a system message arrived with "# MCP Server Instructions" and "## codescout" ("codescout MCP — code intelligence." / "## Iron Laws (never X, do Y)"). The probe cannot tell whether ToolSearch caused it or any first tool call does.

**Reading:** the narrow claim holds: the hook is the only channel before the first tool call. The broad sentence "Subagents do not receive codescout server_instructions" is wrong on this version: they arrive after the first call. Memory `agent-dispatch-hooks` line 175 also says the codescout tools "are deferred in a subagent"; nine of fourteen were callable without ToolSearch.

**Fix:** reword both texts to "the server instructions reach a subagent only after its first tool call". The pointer stays; whether STEP 3 can shrink needs a measurement of first-call routing errors without it.

## Closed

Reworded in CLAUDE.md, memories agent-dispatch-hooks and architecture, and the header of subagent-guidance.mjs. The pointer stays as it is; whether its STEP 3 can shrink needs a measurement of first-call routing errors without it.
