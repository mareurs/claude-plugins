---
kind: entry
status: done
title: 'Operator decides: what session dccb64c1 leaves open (review of 2026-12-25, architecture thread of 2026-12-26)'
closed: 2026-12-27
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

One list of what waits for the operator from session dccb64c1, checked against the repository on 2026-12-26 after the other sessions' fixes. Each item is a decision or a start signal, not a task to pick up unasked.

## Decisions that wait

1. **DONE 2026-12-27** (operator: "continuă cu tot în afară de push"): codescout promotes an open scratch ruling (merge `43aa29c8f`, installed build `817a16f6b`, 6 of 6 from a clone), and the start text names all four promoted kinds (`plan.py`, 24 of 24).
2. **DONE 2026-12-27 for the payloads (merge `e73b1a27`, operator "ok, go"): tests against recorded real payloads of Claude Code.** `scripts/record-hook-payloads.py`, `tests/test_hook_payloads.py`; design and limits in `docs/superpowers/specs/2026-12-26-recorded-hook-payloads-design.md`. The tool guards of the companion's mod run on recordings from inside a mod since 2026-12-27 (operator "go"; branch `feat/recorded-mod-calls`). Not covered, and not started: Codex, and false sentences in agent-facing texts (they need a test that runs the claim). Evidence of the class: the sweep bugs of 2026-12-25 and 26 in `quality/bugs` (nine false hook texts; buddy signals that could not fire; skill evals with no tools), all fixed one by one since.
3. **DECIDED 2026-12-26, not added** (operator: "da, închide-l ca „nu se adaugă”"): **one sentence in `CLAUDE.md`: existing code wins over stale instruction text** (review recommendation 4). Reasons: the operator's global rule to verify at the code and the start guide of codescout already cover most of it; stated broadly, it would let an agent treat an ADR or a rule as stale because the code breaks it; no measurement was found that shows a session going wrong without the line. The other half of that recommendation, a description beside each memory topic name at SessionStart, is an arm of item 3 in `docs/trackers/passover-delegated-hints-skill-evals-start-blocks-2026-12-26.md`.
4. **DONE 2026-12-27, deleted** (operator: "șterge fișierele rămase de la session-kinds"): **leftover files of the session-kinds sheet.** Kept beside the sheet: its key, its units and `backup-first-marks/`, which holds the marks that the score of 8 of 10 rests on. The mined dataset named below is deleted too (operator, 2026-12-27: "da, șterge-l"). Beside the sheet (folder `measures/session-kinds/` in the state directory of the private labeling tool, mode 0600, outside git): `backup-before-rows-21-22/`, `reserve-next-random-rows/`, five scripts and `screen-all-496.json`; nothing read them. The mined dataset was in the scratchpad of this session (`/tmp/claude-1000/s/452809440422/scratchpad/data/`, the operator's own prompts, cleared by a reboot). The scripts were not attached to the labeling entry as hidden files.
5. **Push: DONE 2026-12-27 on the operator's word** (`experiments-micurs`: this repository `7abe3738`, codescout `76879c1f2`). The local release that was left is done too: codescout-companion 1.30.3 (`47e66953`, 2026-12-27), in the six Claude Code profiles and in Codex. After it `buddy` 0.15.1 (`905055e0`) and `code-status` 0.3.7 (`88008b18`). All three are pushed since 2026-12-27 (operator: "da, fă push"; `experiments-micurs` at `ab9d1740`). What was written before the push: both repositories: codescout `experiments`, and this one (`origin/experiments-micurs` was at `fafc3cd8` on 2026-12-26 10:51). The releases that the push needs are made, locally (2026-12-27): `buddy` 0.15.0, `compact-skill-filter` 0.1.1, `code-status` 0.3.6; codescout-companion 1.30.2 and session-bridge 0.10.2 (the six bugs closed on 2026-12-27) are released locally too. After 1.30.2, `d053459c` and `24ac8e85` changed codescout-companion again: the push needs one more local release of it.
6. **Two questions about buddy:** DONE 2026-12-27 (`9e0ab422`, `d049e038`). The operator approved buddy's changed `PostToolUse` hook in Codex on 2026-12-27. The same two fixes for Codex, OpenCode and agy: DONE 2026-12-27 (`75bbf9c3`, `a5e0df05`), in the installed Codex copy since buddy 0.15.0.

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

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of

## Closed

All six decisions are made and carried out (each is marked with its date). What is left has its own place: the deferred A/B of the tools in `runtime/runtime/2026-12-26-operator-2026-12-26-the-a-b-of-the-tools-and-the-restore-of`, the unmeasured start-text cases and blocks in the two passovers under `docs/trackers/`, the questions after the last releases in [[2026-12-27-local-release-of-codescout-companion-1-30-4-and-sdd-3-0-7]].
