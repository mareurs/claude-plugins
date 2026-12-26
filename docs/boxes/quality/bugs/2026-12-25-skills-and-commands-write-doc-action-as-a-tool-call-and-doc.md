---
kind: entry
status: fixed
title: 'Skills and commands write doc(action=...) as a tool call, and doc is not an MCP tool: sdd, spec-drift, migrating-trackers, box-layout'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** four agent-facing texts tell the agent to call `doc(action=…)`. The codescout server registers no `doc` tool; the route is the shell call `codescout call doc '<json>'`. An agent that follows the text gets "unknown tool" and must find the route alone. In `sdd` steps 1, 7, 8 and 9 of the flow depend on these calls.

**Symptom:** `doc(action="event_list", id="<spec id>", kinds=["verdict"])` (sdd/commands/review.md:26). No file under `sdd/` holds `codescout call doc` (0 matches).

**Reproduction:** HEAD 6670b914. `grep -rn 'doc(action' sdd/ codescout-companion/skills/spec-drift/SKILL.md` gives 5 lines in sdd (review.md:26; skills/sdd-flow/references/artifacts.md:36, 37, 43, 49) and 5 in spec-drift/SKILL.md (lines 16 to 19, 68). Also `doc(move)` in migrating-trackers/SKILL.md:21 and "the `doc` tool's `move` action" in box-layout/references/execute.md. `tools/list` of `codescout start` holds no `doc`.

**Root cause:** the texts were written while `doc` was an MCP tool. `codescout-companion/skills/tracker-hygiene/SKILL.md:13` holds the one sentence that says how to make the call; the others lack it. Found by the sweep of 2026-12-26 (read-only helpers, each line checked by the coordinator).

**Evidence:** the project status of the codescout server: "`doc` and `librarian` are not MCP tools, so every `doc(action=...)` … is the same fields sent through the shell".

**Fix:** not made. Write each call as `codescout call doc '<json>'`, or add the one sentence of tracker-hygiene/SKILL.md:13 at the top of each file. The text evals grade the old form (eval/scripts/matrix.py runs with no tools; cc-spec-drift requires `doc(action="event_create"…)`), so the rubrics change with the text.

**Tests added:** none. `tests/test-skill-call-legality.sh` is the suite that should catch it; it is in the optional tier.

**Resume:** change spec-drift first (5 lines), run `bash tests/test-skill-call-legality.sh`, then sdd.

## Closed

Fixed in 676e932b: every doc(...) text names the route codescout call doc, or is the shell line itself. scripts/check-codescout-surface.py (f509d406) judges the form that the text writes, which tests/test-skill-call-legality.sh cannot, because its harness reroutes the call.
