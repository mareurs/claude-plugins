---
kind: entry
status: fixed
title: 'codescout-companion skills: five texts name a value the tool refuses (a model id, a box that is not there, two wrong migration targets, a refusal read as silence)'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** five small defects in skill and agent texts; each costs the agent a refused call. Found by the sweep of 2026-12-26.

**Symptom:**
1. `skills/research-subagent/SKILL.md:17`: `Agent(subagent_type="general-purpose", model="claude-haiku-5-5", prompt=...)`. The Agent tool takes `model` from `sonnet|opus|haiku|fable`. Lines 21-22 then forbid a substitute, so a literal reader stops. The legal form is `model="haiku"`.
2. `agents/context-miner.md:3` (the description, always in context): "file one friction: codescout box miner add --kind friction; the box readme gives the body." This repository has no `miner` box: `codescout box miner` → `NOT SHOWN — no collection "miner"…`. The template `codescout-companion/box-templates/miner-box` is not named.
3. `skills/reconnaissance/references/migration.md` (Mapping draft): `[target] box = "recon"`. The skill's own `box new <skill dir>/recon-box` makes `codescout/recon`, and `trackers apply` refuses the draft: "Set target.box = \"codescout\"".
4. `skills/migrating-trackers/references/mapping.md` (block `bug-folder-mapping`): `[target] box = "bugs"`. `codescout box new issues` makes `quality/bugs`; `apply` refuses: "Set target.box = \"quality\"". The test passes because it builds `bugs/bugs` (migrating-trackers.test.sh, near line 493).
5. `skills/reconnaissance/SKILL.md:28`: "No recon box: nothing is printed, go on." The call prints `NOT DONE — no collection "recon" has a readme…`, exit 2.

**Reproduction:** HEAD 6670b914. 2 and 5: run the call in a repository with no such box. 3 and 4: the helper ran `box new` and `trackers apply` in a temp repository. 1: read the Agent tool schema.

**Root cause:** each text was right for an older layout or tool schema.

**Evidence:** the refusals quoted above; 1, 2 and 5 checked by the coordinator.

**Fix:** not made. All five are one-line edits. The text evals require the old lines of 1 and 2 (cc-research-subagent, cc-context-miner case-01), so the rubrics change with them.

**Tests added:** none.

**Resume:** fix 3 and 4 with their tests (build the default box in the test), then 5, then 1 and 2 with the rubrics.

## Closed

Fixed in 676e932b, with the rubrics of cc-research-subagent. The migrating-trackers test builds the default box, as the text tells the reader to.
