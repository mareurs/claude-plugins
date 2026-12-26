---
kind: entry
status: inbox
title: 'research-subagent skill: researcher MCP absent in this profile, and the skill names no fallback'
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

Dogfood 2026-12-25, profile ~/.claude-stef. Loaded `codescout-companion:research-subagent` for a SOTA comparison. It requires `mcp__researcher__research`; ToolSearch found no such tool. The skill says 'report the unavailable server before spawning' and stops there: no fallback (WebSearch workers) is named, so the skill load (~1.6 KB) bought nothing and I wrote my own briefs. Also it pins the worker to Haiku. Expected: one line naming the fallback when the server is absent, or the description says 'needs researcher MCP' so the skill is not loaded without it.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-research-subagent-skill-researcher-mcp-absent-in-this
