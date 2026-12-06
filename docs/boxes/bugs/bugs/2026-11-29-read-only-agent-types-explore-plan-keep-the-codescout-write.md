---
kind: entry
status: open
title: Read-only agent types (Explore, Plan) keep the codescout write tools; only an advisory sentence stops them
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
status_since: 2026-11-29
---

**What happens:** the harness strips native Edit/Write from the `Explore` and `Plan` agent types, but not the codescout MCP writers (`edit_code`, `edit_file`, `create_file`, and `run_command`, which can write). `codescout-companion/hooks/core/agent-hooks.mjs` knows it: its comment above `READ_ONLY_AGENTS` (lines 46-48) says "codescout's edit_code is not" stripped, and the bootstrap text for those types only adds ` READ-ONLY task: do not write or modify any file in that project.` (line 139). Nothing enforces it.

**Origin:** filed first as F-4 (2026-09-02, med, architectural, open) in `docs/trackers/guard-hardening-session-log.md` (line 362), a session log idle since then; found again by the 2026-11-29 session-log hygiene assessment and confirmed against the code the same day.

**Expected:** a read-only agent type cannot write through codescout: the tool hook denies the codescout writers (and a writing `run_command`) when the caller is an `Explore` or `Plan` subagent, with one line naming the type.

**Verified 2026-12-06 (Claude Code 2.1.337, read from the binary, not run):** the base hook input of a command hook carries `agent_id` and `agent_type`, so a command-hook PreToolUse of a subagent call names the type. The mod envelope (`hooks/register.ts`, `toHookInput`, line 374) carries `agentId` only, no type; a mod guard cannot tell Explore from general-purpose. SubagentStart carries `agent_id` and `agent_type` (memory `agent-dispatch-hooks`).

**Fix options (decision open):** (a) SubagentStart writes an agent_id to agent_type record with the existing `writeAgentRecord` pattern, and a `tool.call` guard on the codescout writers reads it and denies for Explore and Plan; (b) a command-hook PreToolUse guard reads `agent_type` directly, which costs a second hook path next to the mod. Not run live: no probe of a real Explore subagent calling `edit_code` yet.
