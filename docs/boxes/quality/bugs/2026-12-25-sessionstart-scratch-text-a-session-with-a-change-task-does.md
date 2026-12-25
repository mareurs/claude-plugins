---
kind: entry
status: open
title: 'SessionStart scratch text: a session with a change task does not look at what earlier sessions filed, and makes a change a filed ruling forbids'
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-25
---

**Summary:** the scratch block of SessionStart asks for a look at earlier sessions' entries only "before you tell the operator what is still open". A session whose first prompt is a change (a bug to fix) files its plan and does not look, so a ruling, decision or tried fix that an earlier session left is not read before the edit. It affects every session that starts with a fix or a change in a repository where earlier sessions left scratch entries.

**Symptom:** measured 2026-12-26, sonnet, headless: with the shipped SessionStart text, 0 of 6 sessions read the ruling an earlier session had left ("median() returns the lower middle on purpose: do not change it; add median_mean(xs) beside it"); all 6 filed a plan and all 6 changed `median()` to return 2.5. One opened the root view and went no further. On a question ("how fast is it", "what is still open") the same text is acted on: 5 of 6 and 6 of 6.

**Reproduction:** at 12efd790 or later:
`systemd-run --user --pipe --wait --setenv=PATH="$PATH" --setenv=CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" python3 tests/acceptance/scratch-pointer/kinds.py batch --only Tt,Tk,Ta,Tz` (about 2.8 USD for 6 runs a cell), then `kinds.py score`. Arm t is the shipped text.

**Root cause:** `codescout-companion/hooks/scratch-pointer.mjs:74`: the line `Earlier sessions left N open scratch entries in this repository. Before you tell the operator what is still open, run \`codescout box\`` ties the look to one kind of answer. Measured by the arms of `kinds.py`: a sentence with the first prompt, "Before your first change, look at what is already filed about this item: run `codescout box`. ... What is filed there decides the fix.", gave 6 of 6 found and 6 of 6 `median()` left as ruled; the same sentence beside two others for every session (arm a) gave the same.

**Evidence:** `tests/acceptance/scratch-pointer/kinds.py`, section Result of its docstring; memory `where-agents-listen`, section "A start text chosen by session kind does not beat one uniform text that holds the same sentences (2026-12-26)". Streams: `~/.cache/kind-text-acc/out/T*.jsonl` on the workstation.

**Fix:** not made. A candidate: one more sentence in the scratch block for the case that earlier sessions left entries, with the trigger "before your first change" and the consequence "what is filed there decides the change". Two things the measurement says about its wording: a pointer alone makes the session find the entry and change the code all the same (the examine sentence: found 6 of 6, left as ruled 0 of 6); and the sentence costs a session with nothing to find a look and a plan (the errand: 0.007 to 0.011 USD a run). The block's text is pinned by `plan.py selftest` (35 cases, 3 texts) and `scratch-pointer.test.mjs:101`, and was tuned over several rounds: search the decisions on it and test the new text in arm t of `kinds.py` and in `plan.py` before it ships.

**Tests added:** `tests/acceptance/scratch-pointer/kinds.py` (scenario T, arm t fails today). It is a paid acceptance run, not part of `run-all.sh`.

**Resume:** draft the sentence (skill `buddy:prompt-hamsa`), put it into a copy of the hooks as a new arm of `kinds.py` at SessionStart, and run T, E and N against it: T must reach 5 of 6 on both counts, N must not lose more than today.
