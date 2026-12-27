---
kind: entry
status: open
title: 'Operator decides: what session dccb64c1 leaves open (review of 2026-12-25, architecture thread of 2026-12-26)'
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-26
---

One list of what waits for the operator from session dccb64c1, checked against the repository on 2026-12-26 after the other sessions' fixes. Each item is a decision or a start signal, not a task to pick up unasked.

## Decisions that wait

1. **Name `ruling` and `question` in the start text that says what is promoted** (`codescout-companion/hooks/scratch-pointer.mjs:22` names only `friction` and `residual`). It is a measured string, so a change needs a new paid run. Options: change it now with a run of its own; change it with the next paid run of the start text; leave it. Recommended: with the next run, because sessions file a ruling without being asked (6 of 6 in R and F, arm s) and codescout moves it whatever the text says. A yes to "now" starts the edit and one `plan.py batch` (last cost 9.69 USD), which also closes `2026-12-26-plan-py-batch-not-rerun-after-the-change-of-the-earlier`. The promotion itself is DONE: merged (`43aa29c8f`), installed on 2026-12-27 (build `817a16f6b`, not pushed), measured 6 of 6 from a clone; bug `quality/bugs/2026-12-26-a-ruling-filed-in-a-scratch-box-never-reaches-a-ledger-it` is closed.
2. **DONE 2026-12-27 for the payloads (merge `e73b1a27`, operator "ok, go"): tests against recorded real payloads of Claude Code.** `scripts/record-hook-payloads.py`, `tests/test_hook_payloads.py`; design and limits in `docs/superpowers/specs/2026-12-26-recorded-hook-payloads-design.md`. The tool guards of the companion's mod run on recordings from inside a mod since 2026-12-27 (operator "go"; branch `feat/recorded-mod-calls`). Not covered, and not started: Codex, and false sentences in agent-facing texts (they need a test that runs the claim). Evidence of the class: the sweep bugs of 2026-12-25 and 26 in `quality/bugs` (nine false hook texts; buddy signals that could not fire; skill evals with no tools), all fixed one by one since.
3. **DECIDED 2026-12-26, not added** (operator: "da, închide-l ca „nu se adaugă”"): **one sentence in `CLAUDE.md`: existing code wins over stale instruction text** (review recommendation 4). Reasons: the operator's global rule to verify at the code and the start guide of codescout already cover most of it; stated broadly, it would let an agent treat an ADR or a rule as stale because the code breaks it; no measurement was found that shows a session going wrong without the line. The other half of that recommendation, a description beside each memory topic name at SessionStart, is an arm of item 3 in `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`.
4. **Leftover files of the session-kinds sheet: keep or delete.** Beside the sheet (folder `measures/session-kinds/` in the state directory of the private labeling tool, mode 0600, outside git): `backup-before-rows-21-22/`, `reserve-next-random-rows/`, five scripts and `screen-all-496.json`; nothing reads them. The mined dataset is in the scratchpad of this session (`/tmp/claude-1000/s/452809440422/scratchpad/data/`, the operator's own prompts, cleared by a reboot). The scripts were not attached to the labeling entry as hidden files.
5. **Push of codescout.** This repository is pushed: `origin/experiments-micurs` was at `fafc3cd8` on 2026-12-26 10:51. In codescout, commit `c42f937f6` is local on `experiments`, as is everything else there that waits for a push.

## The seven recommendations of the review, as they stand

1. A/B of the tools: deferred by the operator (`runtime/runtime/2026-12-26-operator-2026-12-26-the-a-b-of-the-tools-and-the-restore-of`).
2. Unused injections: the hot view is replaced by the measured block (merge `d55c6582`); the hints that only advise are deleted ([[2026-12-26-keep-only-the-hook-hints-that-report-state]]); the buffer guide that rides on a background-job start is a friction in `quality/frictions`.
3. The native-tool wall: deferred with 1.
4. The `CLAUDE.md` sentence is not added (decision 3 above); the descriptions beside memory topics are still an arm of the delegated item.
5. Buddy: a held-out baseline ran (commit `33762357`: no harm, no gain shown; `runtime/residuals/2026-12-26-buddy-specialists-no-gain-shown-on-held-out-cases-which-are`). The operator decided on 2026-12-26 not to run the ablation of about 35 USD; that entry is closed.
6. Client label on `box` door calls: DONE before the review. codescout commit `6d6b06ddd` (2026-12-24) labels them; `.codescout/usage.db` shows `door:claude-code`, `door:hook` and the name of a private tool from 2026-12-24 on, and one bare `door` row a day. The review's 66,360 of 80,524 was a 30-day window, mostly before that commit.
7. Settled; the bug is fixed.

## Work that is placed, not waiting

- `docs/trackers/passover-start-text-wider-cases-2026-12-26.md`: cases 4 to 10 not measured.
- `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`: item 3 (MEMORIES, SKILLS, CONTEXT MINER blocks) not started.
- Residuals of this session in `runtime/residuals`: the loop test's scenarios F and H, the `plan.py` batch.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of
