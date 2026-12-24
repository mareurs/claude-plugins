---
kind: entry
status: done
title: 'hook-host brainstorm: a scout of the mod engine found that a team organization bypasses classic.* hooks of user-tier mods'
closed: 2026-12-24
created: 2026-11-28
entry_kind: win
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** the plan was one shared in-process hook host where each plugin registers a function. Claude Code mods already give that (`on(event, hook)` in the Claude Code process). A probe mod under `claude -p --plugin-dir` showed that `cc-plugin-sec-default` bypasses every `classic.*` event and `prompt.compose` for a user-tier mod when the organization is team; `tool.call`, `session.start`, `prompt.submit` and `turn.*` still reach it.

**What I did:** measured in-process costs ($.fs.read 0.8 ms, $.process.run true 2.2 ms, git status 15 ms, node 30 ms, python3 80 ms) and kept the design to events that reach a user-tier mod.

**Worth keeping:** without the probe, a mod host built on `classic.SessionStart`/`classic.UserPromptSubmit` would have passed every local test in a non-team profile and done nothing on a team account, silently.

## Closed

Learned: the measured rule for team organizations is written there.

Evidence: docs/boxes/knowledge/codemode/2026-11-29-where-the-cc-plugin-sec-default-layer-is-seated-a-user-tier.md:17
