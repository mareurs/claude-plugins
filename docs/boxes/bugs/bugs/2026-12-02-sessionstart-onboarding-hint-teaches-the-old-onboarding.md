---
kind: entry
status: fixed
title: 'SessionStart onboarding hint teaches the old onboarding: exploration memories and memory topic architecture'
closed: 2026-12-06
created: 2026-12-02
entry_kind: bug
log:
- '2026-12-02 open created codescout:648b7f33-a105-4903-aafc-63966f8241ed'
- '2026-12-06 open -> fixed codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
status_since: 2026-12-06
---

## Summary
`codescout-companion/hooks/session-start.mjs` describes an onboarding that codescout no longer runs.

## Symptom
- Lines 228-229 say `onboarding()` "creates project config, and generates exploration memories".
- Line 245 gives `memory(action="read", topic="architecture")` as the example read.

## Root cause
codescout `experiments` at `38c2c8a6a` changed onboarding: the agent writes only the memories `development-commands` and `gotchas`, and the server renders a project map into its instructions. `architecture` is not written by it.

## Reproduction
Read the two places above; compare with codescout `docs/manual/src/concepts/onboarding-improvements.md`.

## Fix
Not made. The wording must hold for a server built before and after that commit until every machine is rebuilt.

**Tests added:** none, no fix yet.

## Closed

Fixed in e30df42e (2026-12-03): the hint in codescout-companion/hooks/session-start.mjs now says onboarding "detects languages, creates project config, and returns the steps to write the project memories", and the memory-read example is topic=<name>. Verified 2026-12-06: grep for "exploration memories" and topic="architecture" finds nothing in the hooks.
