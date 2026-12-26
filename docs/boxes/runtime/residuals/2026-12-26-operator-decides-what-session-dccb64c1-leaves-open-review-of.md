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

1. **Promote an open scratch ruling to the root ledger as a decision** (codescout, small). Proposal in ADR form: `runtime/runtime`, question "Opus proposal 2026-12-26: an open scratch ruling is promoted…"; evidence: bug `quality/bugs/2026-12-26-a-ruling-filed-in-a-scratch-box-never-reaches-a-ledger-it` (6 of 6 readers kept the ruling after the move, 0 of 2 without). It amends D1 to D3 of codescout spec `2026-12-14-scratch-plan-residual-frictions-design.md`. The branch it waited for has landed (codescout merge `34faeaa2c`, `fix/box-edit-show`); `PROMOTE_TARGETS` in `src/cli/boxes/scratch.rs:77` still names friction, residual and question only. A helper counted five open rulings in other sessions' scratch boxes on this machine that start to expire about 2027-01-04 (count not verified entry by entry): promote or close them by hand before then.
2. **Tests against recorded real payloads of Claude Code**, so that agent-facing texts and hooks stop going stale in silence. Not started, no design. Evidence of the class: the sweep bugs of 2026-12-25 and 26 in `quality/bugs` (nine false hook texts; buddy signals that could not fire; skill evals with no tools), all fixed one by one since.
3. **One sentence in `CLAUDE.md`: existing code wins over stale instruction text** (review recommendation 4). Not written; it is a rule of that file, so the operator rules on it. The other half of that recommendation, a description beside each memory topic name at SessionStart, is an arm of item 3 in `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`.
4. **Leftover files of the session-kinds sheet: keep or delete.** Beside the sheet (folder `measures/session-kinds/` in the state directory of the private labeling tool, mode 0600, outside git): `backup-before-rows-21-22/`, `reserve-next-random-rows/`, five scripts and `screen-all-496.json`; nothing reads them. The mined dataset is in the scratchpad of this session (`/tmp/claude-1000/s/452809440422/scratchpad/data/`, the operator's own prompts, cleared by a reboot). The scripts were not attached to the labeling entry as hidden files.
5. **Push.** Nothing of this session is pushed: `main` is 161 commits ahead of `origin/experiments-micurs`, and codescout commit `c42f937f6` is local on `experiments`.

## The seven recommendations of the review, as they stand

1. A/B of the tools: deferred by the operator (`runtime/runtime/2026-12-26-operator-2026-12-26-the-a-b-of-the-tools-and-the-restore-of`).
2. Unused injections: the hot view is replaced by the measured block (merge `d55c6582`); the hints wait for the operator (`runtime/residuals/2026-12-26-operator-decides-keep-only-the-hook-hints-that-report-state`); the buffer guide that rides on a background-job start is a friction in `quality/frictions`.
3. The native-tool wall: deferred with 1.
4. See decision 3 above.
5. Buddy: a held-out baseline ran (commit `33762357`: no harm, no gain shown; `runtime/residuals/2026-12-26-buddy-specialists-no-gain-shown-on-held-out-cases-which-are`). The operator decided on 2026-12-26 not to run the ablation of about 35 USD; that entry is closed.
6. Client label on `box` door calls: DONE before the review. codescout commit `6d6b06ddd` (2026-12-24) labels them; `.codescout/usage.db` shows `door:claude-code`, `door:hook` and the name of a private tool from 2026-12-24 on, and one bare `door` row a day. The review's 66,360 of 80,524 was a 30-day window, mostly before that commit.
7. Settled; the bug is fixed.

## Work that is placed, not waiting

- `docs/trackers/passover-start-text-wider-cases-2026-12-26.md`: cases 4 to 10 not measured.
- `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`: item 3 (MEMORIES, SKILLS, CONTEXT MINER blocks) not started.
- Residuals of this session in `runtime/residuals`: the loop test's scenarios F and H, the `plan.py` batch.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of
