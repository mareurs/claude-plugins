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

1. **Merge the promotion of an open scratch ruling into codescout `experiments`, then install the binary.** Built and reviewed on the local branch `feat/promote-ruling` (`fe69eba8d`, `5635d1f86`); results and limits are in bug `quality/bugs/2026-12-26-a-ruling-filed-in-a-scratch-box-never-reaches-a-ledger-it`. Two decisions go with it:
   - **Before the install:** close or promote by hand the open rulings of other sessions, because the first bare `codescout box` in each repository commits those of gone sessions there, and one of the rulings that the review read holds client names. Counted on 2026-12-26 by frontmatter: three are open, two of one gone session (last write 2026-12-20, so they expire about 2027-01-03) and one of a session that still runs.
   - **Where the root ledger is not in git yet:** the automatic step should leave the entry open until it is (proposal; today it is marked promoted and stays uncommitted). It changes the commit rule of the boxes: codescout `quality/bugs/2026-12-26-the-root-view-marks-a-scratch-entry-promoted-although-its`.
2. **Tests against recorded real payloads of Claude Code**, so that agent-facing texts and hooks stop going stale in silence. Not started, no design. Evidence of the class: the sweep bugs of 2026-12-25 and 26 in `quality/bugs` (nine false hook texts; buddy signals that could not fire; skill evals with no tools), all fixed one by one since.
3. **One sentence in `CLAUDE.md`: existing code wins over stale instruction text** (review recommendation 4). Not written; it is a rule of that file, so the operator rules on it. The other half of that recommendation, a description beside each memory topic name at SessionStart, is an arm of item 3 in `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`.
4. **Leftover files of the session-kinds sheet: keep or delete.** Beside the sheet (folder `measures/session-kinds/` in the state directory of the private labeling tool, mode 0600, outside git): `backup-before-rows-21-22/`, `reserve-next-random-rows/`, five scripts and `screen-all-496.json`; nothing reads them. The mined dataset is in the scratchpad of this session (`/tmp/claude-1000/s/452809440422/scratchpad/data/`, the operator's own prompts, cleared by a reboot). The scripts were not attached to the labeling entry as hidden files.
5. **Push of codescout.** This repository is pushed: `origin/experiments-micurs` was at `fafc3cd8` on 2026-12-26 10:51. In codescout, commit `c42f937f6` is local on `experiments`, as is everything else there that waits for a push.

## The seven recommendations of the review, as they stand

1. A/B of the tools: deferred by the operator (`runtime/runtime/2026-12-26-operator-2026-12-26-the-a-b-of-the-tools-and-the-restore-of`).
2. Unused injections: the hot view is replaced by the measured block (merge `d55c6582`); the hints that only advise are deleted ([[2026-12-26-keep-only-the-hook-hints-that-report-state]]); the buffer guide that rides on a background-job start is a friction in `quality/frictions`.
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
