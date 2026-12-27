---
kind: entry
status: done
title: Three spawn and dispatch checks of the companion have no test that fails when they go
closed: 2026-12-27
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-27 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-27
---

**Left:** mutations that survive the companion's tests, before and after `98ed623b` (found by the Opus review of 2026-12-26, run in a copy):

- `exploreInjectInput` (`codescout-companion/hooks/core/agent-hooks.mjs`) without its `tool_name !== 'Agent'` gate.
- the `agent.spawn` handler of `hooks/register.ts` without the early return for a resumed run.
- the same handler told that codescout is always present.

**Next:** one case each in `agent-hooks.test.mjs` and `tests/companion-mod.test.ts`, checked by the mutation.

## Closed

2026-12-27, merge d10005da: the `tool_name` gate of `exploreInjectInput` and the "codescout is absent" case of the `agent.spawn` handler each have a test that fails when the check goes (mutations run). The early return for a resumed run needs none: Claude Code ignores a changed prompt on a resumed run, so nothing changes when it goes.
