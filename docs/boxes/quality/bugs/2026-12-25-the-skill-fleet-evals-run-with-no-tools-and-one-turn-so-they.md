---
kind: entry
status: fixed
title: The skill fleet evals run with no tools and one turn, so they grade recall of the skill text and reward calls that do not work
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** the baselines under `eval/baselines/2026-12-24/` and after score whether an answer repeats the skill's text. They cannot show whether a call the skill names works, and four of their rubrics require calls that are broken today. "Measured" for a skill therefore means "its text is recalled", for every skill except box-layout and transcripts-miner (the two with tool runs).

**Symptom:** `eval/scripts/matrix.py:66-67`: "Answer the user's request directly in this turn without calling any external tools or modifying repository state." The claude driver passes `--tools ""` and `--max-turns 1` (matrix.py:414-415).

**Reproduction:** HEAD 6670b914. Read matrix.py at the lines above; read the rubrics of cc-research-subagent (requires `model="claude-haiku-5-5"`), cc-context-miner case-03 (`<binary> dashboard …`) and case-01 (`box miner add`), cc-spec-drift (`doc(action="event_create"…)`).

**Root cause:** the suite was built for cost: one turn, no sandbox.

**Evidence:** three bugs filed the same day name the broken calls: the `doc(action=…)` entry, the dashboard entry and the five-texts entry of quality/bugs, 2026-12-25/26.

**Fix:** (a) done for the texts corrected in 676e932b; the dashboard rubric (cc-context-miner case-03) follows the decision on that command. (b) waits for the operator. Two parts: (a) rubrics follow the text when a call is corrected; (b) a small tier with tools for the skills whose value is a call that must work (the pattern of `tests/acceptance/scratch-pointer/kinds.py`: a throwaway repository, hooks from a copy, the result read at the files).

**Tests added:** none.

**Resume:** when one of the three bugs is fixed, change its rubric in the same commit; decide with the operator whether (b) is built.

## Closed

Rubrics follow the corrected texts (676e932b, c2da05d9). The tier with tools is tests/acceptance/skill-calls/run.py: spec-drift, /sdd:review and context-miner, first result 3 of 3, 0.41 USD on sonnet; its self-test runs in run-all. Not covered: research-subagent (needs the researcher server) and migrating-trackers (own test).
