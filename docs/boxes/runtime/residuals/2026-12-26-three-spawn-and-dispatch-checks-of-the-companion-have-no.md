---
kind: entry
status: open
title: Three spawn and dispatch checks of the companion have no test that fails when they go
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

**Left:** mutations that survive the companion's tests, before and after `98ed623b` (found by the Opus review of 2026-12-26, run in a copy):

- `exploreInjectInput` (`codescout-companion/hooks/core/agent-hooks.mjs`) without its `tool_name !== 'Agent'` gate.
- the `agent.spawn` handler of `hooks/register.ts` without the early return for a resumed run.
- the same handler told that codescout is always present.

**Next:** one case each in `agent-hooks.test.mjs` and `tests/companion-mod.test.ts`, checked by the mutation.
