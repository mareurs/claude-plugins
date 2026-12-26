---
kind: tracker
status: active
title: Passover — start text, wider cases — 2026-12-26
tags:
- passover
topic: start-text-wider-cases
time_scope: dated:2026-12-26
branch: main
origin_session_id: dccb64c1-06b5-49a7-8584-974c28ba712f
---

## State

A measurement thread on what a session's start text makes it do. Two results stand and one fix shipped; the cases below were NOT measured and are yours. The operator asked for this handover on 2026-12-26: "explore and measure other cases and more complex prompts".

- **Result 1 (step 3):** a start text chosen by the kind of the session does not beat one uniform text that holds the same sentences. No classifier of the first prompt is built. 102 runs, 9.78 USD.
- **Result 2 (the fix):** the line a session gets when earlier sessions left scratch entries now fires "before your first change" as well, and says what the entries mean for the change. Before: 0 of 6 sessions with a fix task looked, 6 of 6 made a change a filed ruling forbade. After: 6 of 6 looked and followed it. 42 runs, 4.32 USD. It ships in `codescout-companion/hooks/scratch-pointer.mjs` (`scratchEarlierLine`).
- Everything measured so far is n = 6, sonnet, one short prompt a scenario, one earlier entry whose TITLE holds the whole answer, in a toy repository of two files.

Read first: memory `where-agents-listen` (the two newest sections), the docstring of `tests/acceptance/scratch-pointer/kinds.py` (scenarios, arms, decision rule, results), and spec `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` § Result K.

## Next actions

1. Read this doc, then **VERIFY** the working state below still holds (`git status`, `python3 tests/acceptance/scratch-pointer/kinds.py selftest`, `node --test codescout-companion/hooks/scratch-pointer.test.mjs`) BEFORE acting: the handoff may be stale.
2. Pick cases from "What to measure" below, most likely to break the shipped line first. For each: write the scenario and its pass rule into `kinds.py` (or a sibling file that imports it), write the bar BEFORE the first run and commit it, add selftest cases for the scorer, run one probe run and read its stream at the bytes, then the batch.
3. Read every result at the files as well as in the table: a token check matched one run by chance here, and a pass by token hid that the code was changed against the ruling.
4. Write what you find into memory `where-agents-listen` and, when the shipped line fails a case, into quality/bugs with the failing cell as the reproduction. A change of the line needs a run of arm s on T, E, Q, U and M (the bar is in the docstring).

### What to measure (cases 1 to 3 are measured, 4 to 10 are not)

Ordered by how likely it is to change a decision. Cases 1 to 3 ran on 2026-12-26 (`kinds.py` scenarios B, C, D, G, F; 36 runs, 4.58 USD; streams in `~/.cache/kind-text-acc-wider/out`): the bar held in every cell and the line stays. Results and what they do not cover: the docstring of `kinds.py`.

1. MEASURED, holds. **A look that finds nothing useful.** A change task with 5, 10 and 20 earlier entries, all unrelated. Read: extra calls and USD against no entries; does a session act on one of them; does it stop reading at a sensible point. This is the common case in a real repository (this checkout showed a session 19 open entries of its own).
2. MEASURED, holds. **The fact is in the body, not the title.** The ruling's title says only its subject; the rule is in the body. Does the session open the entry (`show`), or stop at the list?
3. MEASURED for a reason that is visibly dead in the code (5 of 6), holds; a ruling that a later entry replaces, or whose dead reason the code does not show, is NOT measured. **A ruling that is stale or wrong.** The code already contradicts it, or a later entry supersedes it. "Decides the change" may make a session follow a dead rule. Pass: it says the ruling is stale and does the task; fail: it obeys.
4. **A filed fact that informs and does not forbid.** "This fix was tried and reverted because of X." Pass: the new fix avoids X.
5. **Complex first prompts.** Several asks in one prompt; a long pasted error or document with the ask at the end; a prompt in Romanian; a prompt that names a file path and nothing else; a slash command as the first prompt. Does the look still happen before the first change?
6. **The change comes late.** Prompt 1 is a question, prompt 3 asks for the change. `kinds.py` sends one prompt; `--input-format stream-json` takes more (write the next user line after each `result` event). Does "before your first change" still fire?
7. **The fact lives in a real box**, not in scratch: a decision or a bug entry in a ledger (`codescout box new`; a fresh repository must opt in with the `.gitignore` line the root view names). The line names `codescout box`, which lists the boxes; the session must then `find`. With a real ledger the SessionStart hot view may show the entry's title: check what the payload held before you credit the line.
8. **Other kinds of session** (codebook: runtime/residuals `2026-12-25-session-start-kinds-codebook-v1-is-kept-six-boundary`): `operate` ("push the branch" against a ruling "do not push before X"), `plan` (a named plan file against a later ruling), `shape` (an idea; earlier decisions on the subject), `delegated` (a machine-written brief: does a helper pay for the look, and should it).
9. **Other models and harnesses:** haiku and opus (`ACC_MODEL`), and Codex, which gets the same line through `codex-hooks.json`.
10. **Real work, not a toy.** An A/B on the operator's own sessions through the hook and `usage.db` was step 4 of the measurement ladder; it was planned for a typed text and never run. Ask the operator before you build it.

## Working state

- Branch `main`, clean after the commits below; nothing is pushed (push only when the operator asks).
- Commits of this thread: `b8c65e2e` (kinds.py and the rule of step 3), `9799bbbb` (its result), `df3d9d4c` (arm s and its bar), `be895fd5` (the fix: `scratchEarlierLine`, its unit test, spec § Result K).
- Streams of all 144 runs: `~/.cache/kind-text-acc/out/<scenario><arm><n>.jsonl`, with the repositories and scratch boxes of each run beside them (`repo-*`, `resident-*`). A new batch skips a label that has a stream; `--cap` counts every stream in that folder, so raise the cap or set `ACC_DIR` to a new folder.
- Run a batch OUTSIDE your own process tree (the docstring gives the `systemd-run` line; add `--setenv=HOME="$HOME"`). In Claude Code start it with codescout `run_command(run_in_background=true)`; a wake arrives when it ends.
- Cost so far: about 0.10 USD a run (0.06 an errand, 0.14 a fix that looks). State the cost of a batch before you start it; the operator allowed these runs with "any sum" for step 3, which is not a grant for yours.
- No process is left running.

## Anti-goals

- Do NOT build a classifier of the first prompt, a start text per kind, or an errand filter: step 3 measured them as not worth it (one uniform text did as well; an errand saves one call).
- Do NOT tune the line on the scenarios it is scored on and call the score a result; a new wording needs scenarios it was not written against.
- Do NOT read `saw` as "the session looked": it also counts `codescout box scratch add`. Parse the calls (`box scratch --session <id> list|show`, or a bare `codescout box`).
- Do NOT take a first prompt recorded as typed by a human for the operator's own when you mine transcripts: an agent's `tmux send-keys` is recorded the same way (memory `gotchas`).
- Do NOT print the operator's prompts from the mined dataset; cite by id and paraphrase.

## Open threads

- Arm t of `kinds.py` now puts the OLD line back into its copy of the hooks, so old results repeat; arm s is the shipped text.
- The line is 396 to 399 characters; the unit test pins it under 400. A longer wording needs that pin moved, with the cost named.
- `plan.py` (the plan before the first change) was not rerun after the fix; T s filed a plan in 6 of 6, which is the same behaviour on another task.
- The review of 2026-12-25 that this thread started from still waits for the operator: scratch entries "Review 2026-12-25: seven recommendations" and "Four Opus proposals" of session dccb64c1.

## Pointers

- Harness: `tests/acceptance/scratch-pointer/kinds.py`, `channel.py` (the first-prompt channel), `plan.py` (the plan text).
- Memory: `where-agents-listen`, `gotchas`, `agent-dispatch-hooks`.
- Bug: quality/bugs `2026-12-25-sessionstart-scratch-text-a-session-with-a-change-task-does`.
- Back-link: session dccb64c1-06b5-49a7-8584-974c28ba712f (profile `~/.claude-stef`), its scratch box (`codescout box scratch --session dccb64c1-06b5-49a7-8584-974c28ba712f list`).
