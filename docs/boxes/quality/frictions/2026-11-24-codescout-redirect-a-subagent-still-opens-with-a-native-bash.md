---
kind: entry
status: fixed-verified
title: 'codescout-redirect: a subagent still opens with a native Bash when only the description advises'
closed: 2026-12-15
created: 2026-11-24
entry_kind: friction
log:
- '2026-11-24 inbox created codescout:457161f7-f66c-4b6c-a42f-629164dad4f2'
- '2026-12-15 inbox -> fixed-verified codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
status_since: 2026-12-15
---

**What happened:** With the mod's description advice alone, a Haiku and a Sonnet subagent each picked native `Bash` first in 3 of 3 runs. The advice quoted back in their reasoning did not change the choice. With the schemas pinned (`isDeferred:false`) the first call was `run_command` in 2 of 3 (Haiku, installed mod) and 3 of 3 (probe).

**Evidence:** `docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md` § Results; commit e556837.

**Recovery:** the guard or the redirect refuses the native call once, then the subagent calls `run_command`. One call lost per run.

**Severity:** low.

**Fix:** pin in the mod (e556837). Re-measure over more than 3 runs per model before `fixed-verified`.

## Closed

Re-measured 2026-12-15 with the installed mod (Claude Code 2.1.347, headless `claude -p`, one general-purpose subagent asked to show the last 2 commits, n=8 per model). Haiku: run_command first 3, native Bash first 5 and answered by the mod from codescout, 0 refused. Sonnet: run_command first 4, Bash first 4 and answered by the mod, 0 refused. 0 of 16 runs lost a call to a refusal. Native Bash is still the first pick in 9 of 16, but the redirect answers it, so no call is lost. Not measured: tasks other than reading git history, a real session's subagent brief.
