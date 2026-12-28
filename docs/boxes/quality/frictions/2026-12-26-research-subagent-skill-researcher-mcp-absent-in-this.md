---
kind: entry
status: fixed-verified
title: 'research-subagent skill: researcher MCP absent in this profile, and the skill names no fallback'
closed: 2026-12-28
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: med
status_since: 2026-12-28
---

Dogfood 2026-12-25, profile ~/.claude-stef. Loaded `codescout-companion:research-subagent` for a SOTA comparison. It requires `mcp__researcher__research`; ToolSearch found no such tool. The skill says 'report the unavailable server before spawning' and stops there: no fallback (WebSearch workers) is named, so the skill load (~1.6 KB) bought nothing and I wrote my own briefs. Also it pins the worker to Haiku. Expected: one line naming the fallback when the server is absent, or the description says 'needs researcher MCP' so the skill is not loaded without it.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-research-subagent-skill-researcher-mcp-absent-in-this

## Closed

`research-subagent` and `research-web` name the harness's own web search as the fallback. The rule that no worker starts without the researcher tool stays (case-01 of `eval/fixtures/cc-research-subagent`). Eval on 4 models, n=3: case-01 of research-subagent and all 4 cases of research-web at 1.00 (0.40 and 1.19 USD). Released in 1.30.9.

- **SHA:** f311ce4b67405805f360b9e048e9a9e2c49c777e, 1808aa001733757a1689ff9e51db3cd3ae684a66 (main)
- **patch-id:** 25568af2d2021fe335b21917cab7f4e5513b5a3b, 0e53d96479a1bc8d0255a04e234e94b0fcc58be5
