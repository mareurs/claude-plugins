---
kind: entry
status: fixed-verified
title: 'session-bridge: an addressed notice reaches only the model''s context; the user sees nothing, and the receiver answered ''no new message'' in the turn that carried it'
closed: 2026-11-29
created: 2026-11-29
entry_kind: friction
log:
- '2026-11-29 inbox created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-11-29 inbox -> fixed-verified codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
status_since: 2026-11-29
---

**What happened (2026-11-29):** notice 393 (`post_notice(to=2911e011)`) was taken by that session's UserPromptSubmit hook at 16:28:27 UTC (direct cursor `.claude-albert__2911e011-….direct` = 393) and is in its transcript as a `hook_additional_context` attachment. The receiving model's first text in that turn was "Nu am niciun mesaj nou" (I have no new message). The operator, who sees only the screen, reported to the sender that the notice never arrived. Later in the same turn the model found the notice and did the work (`dd4bd7f92`, `8a3a950b7`).

**Why:** `hook::emit` (session-bridge/mcp-server/src/hook.rs) writes only `hookSpecificOutput.additionalContext`. Claude Code shows that to the model, not to the user. Nothing on screen says a message arrived, and nothing tells the sender it was read.

**Fix idea:** for a delivered addressed notice, also emit a top-level `systemMessage` with one line ("Message from <name>: <title>"), so the user sees it. The cost is one short line per addressed notice.

**Evidence:** `~/.claude-albert/projects/-home-marius-work-claude-codescout/2911e011-9d05-4bdb-8c72-b2ced8de2249.jsonl`, notice seq 393 in `~/.local/state/session-bridge/notices.db`.

## Closed

Fixed in 92f1e5e9: an addressed notice also emits a top-level systemMessage (title and body, cut at 600 characters). The installed binary has it, hook_live (42) and hook_start (23) pass, and the operator saw the line on screen on 2026-11-30.
