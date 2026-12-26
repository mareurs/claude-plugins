---
kind: entry
status: fixed
title: 'sdd: a doc update through the shell sets status approved with no guard, the doc branch of spec-guard cannot fire, and two texts tell the agent to run a user-only command'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** three defects of the stable plugin `sdd`, found by the sweep of 2026-12-26.

**Symptom:**
1. `sdd/skills/sdd-flow/references/gates.md` ("spec-guard (writes)") says: "Any tool write that sets `status: approved`, `implemented`, `done` or `approved:` on a spec or plan is denied, in every mode." A `run_command` with `codescout call doc '{"action":"update",…"status":"approved"}'` passes: review-guard prints nothing and spec-guard does not match `run_command`.
2. `docSetsApproval` and the `doc` branch of `main` in `sdd/hooks/spec-guard.mjs` are dead in Claude Code: the matcher in `sdd/hooks/hooks.json:26` is `Write|Edit|MultiEdit|NotebookEdit|mcp__codescout__edit_file|mcp__codescout__edit_code|mcp__codescout__create_file`, and the `doc` tool no longer exists. Its unit tests stay green on a path that cannot fire. It is the guard that defect 1 lacks.
3. `sdd/hooks/spec-guard.mjs:317-318` and the banner of `sdd/hooks/session-start.mjs` say "Write them, then run /sdd:approve." `sdd/commands/approve.md:3` has `disable-model-invocation: true`: the agent cannot run it. review-guard words it right ("Ask the user to run /sdd:approve …"). Also `sdd/commands/review.md:5, 65` name the command `/review`; the plugin's command is `/sdd:review`.

**Reproduction:** HEAD 6670b914. The helper ran the sdd hooks in a throwaway repository with the payloads above; the update call itself was not run. `grep -n matcher sdd/hooks/hooks.json`; `grep -n 'run /sdd:approve' sdd/hooks/*.mjs`.

**Root cause:** the guards match tool names; the write moved to a shell call.

**Evidence:** hooks.json:26 and :35 (the two matchers); approve.md:3.

**Fix:** 3 is fixed in 676e932b (both hooks ask the user; review.md names /sdd:review). 1 and 2 wait for the operator. Match the approval fields in the `Bash|mcp__codescout__run_command` guard for a `codescout call doc` payload, remove the dead branch, and word both texts as review-guard does.

**Tests added:** none.

**Resume:** decide whether `sdd` (stable, no active development) gets this fix; if yes, start with the wording of spec-guard.mjs:317-318 (two lines).

## Closed

Fixed in 676e932b (texts) and 0474f0b0: review-guard denies a codescout call doc that sets an approval, inline, from a file, a heredoc or a --text body; the dead branch of spec-guard is gone. Not covered, as for every shell write: codescout py scripts and sed.
