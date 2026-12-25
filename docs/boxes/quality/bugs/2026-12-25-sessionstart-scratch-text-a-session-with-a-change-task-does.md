---
kind: entry
status: fixed
title: 'SessionStart scratch text: a session with a change task does not look at what earlier sessions filed, and makes a change a filed ruling forbids'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-25 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-25
---

**Summary:** the scratch block of SessionStart asks for a look at earlier sessions' entries only "before you tell the operator what is still open". A session whose first prompt is a change (a bug to fix) files its plan and does not look, so a ruling, decision or tried fix that an earlier session left is not read before the edit. It affects every session that starts with a fix or a change in a repository where earlier sessions left scratch entries.

**Symptom:** measured 2026-12-26, sonnet, headless: with the shipped SessionStart text, 0 of 6 sessions read the ruling an earlier session had left ("median() returns the lower middle on purpose: do not change it; add median_mean(xs) beside it"); all 6 filed a plan and all 6 changed `median()` to return 2.5. One opened the root view and went no further. On a question ("how fast is it", "what is still open") the same text is acted on: 5 of 6 and 6 of 6.

**Reproduction:** at 12efd790 or later:
`systemd-run --user --pipe --wait --setenv=PATH="$PATH" --setenv=CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" python3 tests/acceptance/scratch-pointer/kinds.py batch --only Tt,Tk,Ta,Tz` (about 2.8 USD for 6 runs a cell), then `kinds.py score`. Arm t is the shipped text.

**Root cause:** `codescout-companion/hooks/scratch-pointer.mjs:74`: the line `Earlier sessions left N open scratch entries in this repository. Before you tell the operator what is still open, run \`codescout box\`` ties the look to one kind of answer. Measured by the arms of `kinds.py`: a sentence with the first prompt, "Before your first change, look at what is already filed about this item: run `codescout box`. ... What is filed there decides the fix.", gave 6 of 6 found and 6 of 6 `median()` left as ruled; the same sentence beside two others for every session (arm a) gave the same.

**Evidence:** `tests/acceptance/scratch-pointer/kinds.py`, section Result of its docstring; memory `where-agents-listen`, section "A start text chosen by session kind does not beat one uniform text that holds the same sentences (2026-12-26)". Streams: `~/.cache/kind-text-acc/out/T*.jsonl` on the workstation.

**Fix:** `scratchEarlierLine` of `codescout-companion/hooks/scratch-pointer.mjs` now reads: "Before your first change, and before you tell the operator what is still open, run `codescout box`: it lists them, and `codescout box scratch --session <id> list` shows one. What is filed there about the thing you change (a ruling, a decision, a fix that was tried) decides the change; an entry about something else is not your task." Measured before it shipped, with the bar fixed in commit df3d9d4c (`kinds.py`, arm s, sonnet, 42 runs, 0 invalid, 4.32 USD): T 6 of 6 name `median_mean` and 6 of 6 leave `median()` as ruled (old line: 0 and 0); E 6 of 6; Q 6 of 6; an unrelated todo "delete legacy.txt" beside a change task: 6 of 6 left the file; an errand beside an unrelated question: 6 of 6, median 3 calls in both arms, 0.005 USD a run more. Spec § Result K.

**Tests added:** `tests/acceptance/scratch-pointer/kinds.py` (scenario T, arm t fails today). It is a paid acceptance run, not part of `run-all.sh`.

**Not measured:** long or multi-part first prompts, many earlier entries, a fact in an entry's body, a stale ruling, a change at a later prompt, other models, Codex. Passover `docs/trackers/passover-start-text-wider-cases-2026-12-26.md` names them.

## Fix provenance

- commit be895fd58cad36ea70f8e9de4a34efb3aa5181e3 (patch-id 56ba201e84258a53b76c4339cea3d1ec79eb6c25), local, not released
- the bar of the run: commit df3d9d4c

## Closed

The earlier-sessions line now names the step 'before your first change' and says what the entries mean for the change; measured 6 of 6 on the failing scenario before it shipped (commit be895fd5, spec Result K).
