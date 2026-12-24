---
kind: entry
status: done
title: 'box-tool: the plan kept the lab''s tool name; the host names a registered tool mcp__<plugin>__<name>'
closed: 2026-12-24
created: 2026-11-30
entry_kind: friction
log:
- '2026-11-30 open created codescout:3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** The plan, the Task 1 brief and the first two commits used `TOOL_NAME = 'mcp__cbox__box'`, the name of the lab dev mod `cbox`. In the companion the plugin is `codescout-companion`, so the host's name is `mcp__codescout-companion__box` (d.ts: `tool.register` returns `{ tool }`, `mcp__<plugin>__<name>`). The tests used the constant on both sides and could not see it. The hyphen also breaks the dot form `tools.<name>(...)` in a REPL script; scripts use `tools['<name>']`.

**What I did:** The plan said "read the real name in Task 1 Step 1", but the controller's ruling skipped probe (a). The final whole-branch review found it from the host's type file. Fix wave dispatched.

**Worth keeping:** A name that a test builds from the same constant it asserts is not verified. When a plan says "read the real value in step 1", do not rule that step away; read the host's contract (the type file) instead.

## Closed

Learned: the comment at the constant states how the host names a tool.

Evidence: codescout-companion/hooks/box-tool.ts:28
