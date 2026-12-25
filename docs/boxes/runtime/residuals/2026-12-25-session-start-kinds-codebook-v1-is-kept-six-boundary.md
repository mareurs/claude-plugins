---
kind: entry
status: open
title: 'Session start kinds: codebook v1 is kept; six boundary sentences (v1.1) are drafted and wait for the operator''s ruling'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-25
---

**What this is:** codebook v1 of session start kinds, kept by the operator's blind slice of 2026-12-26 (8 of 10; overseer entry `system/operator-labeling/2026-12-25-session-kinds-sheet-tsv-20-held-out-session-starts-mark-the`, status scored), and a DRAFT of the boundary sentences that the slice asks for. The draft is a proposal: the operator rules on each sentence before it enters the codebook. Rows are rows of that sheet; prompts are paraphrased, never quoted.

**Why it is still open:** step 3 of typed injection (residual `2026-12-25-typed-injection-step-3-not-run-typed-text-against-today-s`) chooses a start text by kind, so a wrong boundary sends the wrong text.

## Codebook v1 (as marked)

The unit is the FIRST PROMPT: where does the work come from? A turn in prompt 2 does not change the kind. The "If kept" sentence says what such a session would receive; it is not a criterion.

- `errand`: One literal operation, or a probe of the harness, complete in itself. Against `operate`: nothing about the project's state or procedures has to be known. If kept: no start text at all.
- `operate`: Change the state of the environment or the repository, not its content: push, release, install, set up a profile, clean a disk, move files. Against `target`: the product is a changed setup, not changed behaviour of the code. Against `errand`: a project procedure or the repository's state matters. If kept: the procedure and the git state, no code map.
- `delegated`: The first prompt is a machine-written brief: a grant, a role, rules, or a pointer to a brief file. Against every other kind: the operator did not write the task. If kept: only how to report back.
- `target`: One named or pasted item, symptom or change that the operator already chose. Against `queue`: one item. Against `shape`: the end state is named. If kept: search what is already filed about the item before an edit.
- `plan`: Carry out a written plan or spec that the first prompt names by path, title or entry. Against `target`: the steps are already written. Against `thread`: the document is named, not implied. If kept: the document and what changed since it was written.
- `queue`: Ask what is open or next, or work through a set of items. Against `thread`: several unrelated items; a ledger holds the work. If kept: the map of open work with counts.
- `thread`: Continue one workstream whose state lives in an earlier session or a handover. Against `queue`: one workstream. Against `plan`: no document is named. If kept: the state of that one workstream.
- `shape`: An idea, a worry or a design question whose deliverable is not fixed. Against `target`: "done" is not defined. Against `examine`: something new is to be decided or made. If kept: the earlier decisions and ideas on the subject.
- `examine`: Measure, review, analyse or understand something that exists; no change is named. Against `shape`: the object exists and the product is a finding. If kept: the reports, probes and data that already exist.

## Draft boundary sentences (v1.1), one pair each

Each follows the operator's mark and the operator's own reason. Where the operator's first and second look differ, the sentence follows the second look and says so.

1. **`target` against `examine`** (rows 1, 7, 12). Proposed (wording of the review session, overseer commit 89aeac90): "`target` when the prompt shows a defect (an error, something broken) or asks for a change; `examine` when it asks why, how or whether, and nothing in it says that something is broken, even if the operator suspects it." Evidence: row 7 pastes an error to investigate and row 12 names a filed bug: `target` for the operator (row 12: "done means fixed"). Rows 8, 15, 18 and 20 ask whether something works or what a document means: `examine`. Row 1 asks why some numbers are so small and how they are computed. Its first mark was `target`, confirmed at a second look; on 2026-12-26, with the model labels in view (not blind), the operator said `examine`: they wanted an investigation and no longer know whether there was a defect. All four models had said `examine`. The review session notes that its own question pushed the first mark (it put the symptom option first). The sentence was written after seeing these rows, so they are no test of it; the operator agreed on row 1 and did not rule on the wording. An earlier draft of this entry put "a number that looks wrong" under `target`; that followed the first mark of row 1 and is withdrawn.
2. **`target` against `shape`** (rows 4, 19). Proposed: "A named problem or feature is `target` only when 'done' can be read from the prompt alone (the error is gone, the bug is fixed). When the prompt asks how something could be improved, looks at what others do, or opens the design itself, the solution and 'done' are decided in the session: `shape`." Evidence: row 4 names a slow part and asks how to improve it and what others do; first mark `target`, second look `shape` in the operator's words ("the solution and done were to be decided in the session"), all models `shape`. Row 19 names a feature and thinks aloud about its design; `shape` for all.
3. **`errand` against `operate`** (rows 13, 21, 22). Proposed: "A git operation (push, merge, release) is `operate` even in one line: the state of the repository decides how it is done. A copy or move whose object, source and destination the prompt names in full is an `errand`." Evidence: row 21 is a one-line push; first mark `errand`, corrected to `operate` when the operator saw that the definition names push; all models `operate`. Rows 13 and 22 copy a session between two profile folders; operator and all models `errand`. OPEN for the operator: the definition of `operate` lists "move files", and a session copy has a procedure of its own on this machine (the skill `move-to`), so by "a project procedure matters" it could be `operate`. The operator kept `errand` and did not speak of these rows at the second look.
4. **`thread` against `queue`** (row 3). Proposed: "A list of leftovers handed over from one earlier session (its pasted closing text, a handover) is `thread`, however many items it holds: they are the state of one workstream. `queue` is when the items come from a ledger, or the prompt asks what is open in general." Evidence: row 3 pastes the "what is left open" text of an earlier session, with several items; operator `thread` ("continuing the same work of the session before"), confirmed at the second look; the whole-session model and one other said `queue`, two said `thread`.
5. **`plan` against `thread`** (row 17). Proposed: "A handover or passover file that the first prompt names by path is `plan`: the document is named and holds the steps. `thread` is when nothing is named and the state has to be found ('continue', 'where are we'). A document that is to be read for what it means, not carried out, is `examine`." Evidence: row 17 says only to read a passover file by its path; operator `plan` ("a document with written steps, to be carried out"), all four models `thread`. The letter of v1 already says it ("Against `thread`: the document is named, not implied"), and the models read "handover" in `thread` as stronger. If the operator confirms, the words "or a handover" leave the definition of `thread`. Row 20 names a handover report by path and asks how it affects two repositories: `examine` for the operator and all models, which the last sentence covers.
6. **`examine` against `operate`** (row 15). Proposed: "A question about the state of the setup ('is X up to date', 'is Y installed') is `examine`. It is `operate` only when the first prompt itself asks for the change." Evidence: row 15 asks whether some plugins are up to date; operator `examine` ("a check; done means an answer"); the two models that saw later prompts or the whole session said `operate`, the two that saw fewer said `examine`.

## Two things the slice shows beside the pairs

- **Label by what the first prompt hands over, not by what the session became.** On rows 15 and 3 the model that read the whole session moved away from the operator, and the model that read only the first prompt agreed with the operator. A classifier that runs at the first prompt has only that prompt, so the first-prompt reading is also the one the use needs. The reference label of the 80 held-out sessions (`full_opus`) is therefore not the best reference near these boundaries.
- **A first prompt with no object gets no kind.** Row 5 is six words that name nothing; the operator marked `unsure` and the four models gave three different labels. Proposed rule for the classifier: when the first prompt names no object, give no kind and keep today's uniform text. The models' label `unclear` does this already; the sheet had no such mark.

## Recount without the starts an agent typed (2026-12-26, `recount.py`, held-out set)

5 of the 80 held-out sessions had a first prompt typed by an agent; the reference labelled all 5 `errand`. Without them (75 sessions): `target` 13, `examine` 13, `delegated` 12, `queue` 10, `operate` 9, `errand` 7, `shape` 5, `unclear` 4, `thread` 1, `plan` 1. Agreement with the whole-session Opus label: Opus on the first prompt 69 of 75 (kappa 0.908; with them 74 of 80, 0.914); Opus on prompts 1 to 3: 74 of 75 (0.985); Haiku on prompts 1 to 3: 68 of 75 (0.892). The agreement between models hardly moves; the share of `errand` falls from 15% to 9%. Model against model is 0.89 to 0.99; the operator against the model is 8 of 10. The first figure is not a measure of the second.

**Waits for the operator:** yes or no on each of the six sentences, the open point of sentence 3, and the two rules beside them.

## Now

**2026-12-26, after step 3:** the start text will not be chosen by kind (`kinds.py`: one uniform text did as well as the chosen one; memory `where-agents-listen`). So nothing in the product reads this codebook, and the six sentences need no ruling for it. The codebook stays a vocabulary for describing sessions (mining, reviews). The operator's revised marks on the sheet (row 1 `examine`, row 4 `shape`, row 21 `operate`) agree with sentences 1, 2 and 3 as they stand here. Close this entry when the operator says the codebook is not to be kept up, or promote it to `knowledge/patterns` if it is.

Operator, 2026-12-26 (in chat): the slice reads 9 of 10 at least, the corrected mark was the operator's own slip; the codebook is good enough.
