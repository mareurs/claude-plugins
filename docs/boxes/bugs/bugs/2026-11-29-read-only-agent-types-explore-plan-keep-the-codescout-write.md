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

**Verify first:** whether the PreToolUse payload of a subagent call carries its agent type in Claude Code today (the mod `hooks/register.ts` sees the call; the memory `agent-dispatch-hooks` names what the payloads hold).
