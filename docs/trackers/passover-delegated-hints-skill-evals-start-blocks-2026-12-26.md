---
kind: tracker
status: active
title: 'Passover — delegated: hints, skill evals with tools, the other start blocks — 2026-12-26'
tags:
- passover
topic: delegated-hints-skill-evals-start-blocks
time_scope: dated:2026-12-26
branch: main
origin_session_id: dccb64c1-06b5-49a7-8584-974c28ba712f
---

## State

The operator delegated the operational leftovers of a review of this repository (session dccb64c1, 2026-12-25 and 26) so that the origin session can stay on architecture. Their words, 2026-12-26: "as vrea sa dam handover cuiva decat sa ne batem noi capul. noi aici facem chestii mari, de arhitectura si delegam". Three work items below are yours. The bugs and stale lines of the same sweep went to another session already (see Anti-goals).

What the origin session measured and shipped, so that you build on it and do not redo it:

- A start text chosen by the kind of a session does not beat one uniform text: no classifier is built (memory `where-agents-listen`, section of 2026-12-26; `tests/acceptance/scratch-pointer/kinds.py`).
- An instruction tied to a step the session really takes, with a stated consequence and a bound, is acted on (6 of 6); a fact or a title in the payload is not. Two texts shipped on this finding: the earlier-sessions line (`be895fd5`) and the hot view block (merge `d55c6582`).
- The method: a harness of headless `claude -p` runs, arms that each run a COPY of the hooks, a bar committed before the first paid run, results read at the files. Models: `plan.py`, `channel.py`, `kinds.py`, `hotview.py` in `tests/acceptance/scratch-pointer/`.

## Next actions

1. **DONE 2026-12-26** (the operator accepted the proposal: `runtime/runtime/2026-12-26-keep-only-the-hook-hints-that-report-state`; code `98ed623b`). What follows is the item as handed over (`runtime/residuals/2026-12-26-operator-decides-keep-only-the-hook-hints-that-report-state`; the source of the earlier decision is found there): **Hints that are not followed, and the hook on every tool call (buddy).** Evidence is filed: residual `runtime/residuals/2026-12-26-sweep-2026-12-26-buddy-texts-that-are-not-measured-or-cost` (structural-edit hint: 954 deliveries, followed by `edit_code` in 179; concept-search hint: 193 deliveries, followed in 0; the PostToolUse hook starts Node and Python on every call, about 260 ms; `buddy/data/gates.md:18` tells the agent to follow every hint, although wrong hints were followed in about half the cases once endorsed) and bug `quality/bugs/2026-12-26-buddy-the-mood-signals-and-the-buffered-output-hint-cannot`. An Opus helper proposed: delete `pre-task-hint` (it landed after the Agent result 109 of 109 times) and buddy's structural-edit, grep-for-concept and native-Bash hints; keep the hints that report state; make none mandatory. **This conflicts with a recorded decision of the operator ("cs-hint stays in Claude Code"), whose source the helper did not find.** So: find that decision, then follow CLAUDE.md § Decision Conflicts (an Opus subagent writes the proposal in ADR form; the operator sees it before anything is deleted). Do not delete a hint before the operator answers.
2. **DONE 2026-12-26 by session d232d37f** (`tests/acceptance/skill-calls/run.py`, its header holds the results; the bug is closed): **a tier of skill evals that run with tools.** Bug `quality/bugs/2026-12-25-the-skill-fleet-evals-run-with-no-tools-and-one-turn-so-they`: the fleet evals run with `--tools ""` and `--max-turns 1`, so they grade what a skill's text makes a model say, not whether its calls work; some rubrics require calls that are broken. Build a small tier on the pattern of the harness above: a throwaway repository as fixture, the skill loaded, tools on, the pass read from the files and the calls. Start with two or three skills whose calls are known broken (the bugs `2026-12-25-skills-and-commands-write-doc-action-as-a-tool-call-and-doc` and `2026-12-25-codescout-companion-skills-five-texts-name-a-value-the-tool` name them), so the tier is shown to catch a real defect before it grades anything else. State the cost of a run before you start it.
3. **The three other blocks of the SessionStart text, by the method of `hotview.py`.** SKILLS AVAILABLE and CONTEXT MINER are done (2026-12-28: measured with `tests/acceptance/session-start/rules.py`, deleted); MEMORIES, STEP 4 and POST-COMPACT are open. Usage measured in transcripts (residual `runtime/residuals/2026-12-26-sweep-2026-12-26-hook-texts-of-codescout-companion-that-are`): MEMORIES is followed by a memory read in 68 of 372 sessions, SKILLS AVAILABLE in 55 of 510, CONTEXT MINER in 4 of 318. For each: a fixture in which the block's target holds the one fact the task needs, the shipped text against one instruction of the measured form (and against no block), a bar committed before the first run, 6 runs a cell. About 5 USD a block on sonnet. The review also proposed one line of description beside each memory topic name; that is an arm, not a decision. Two more texts have no acceptance test and belong to the same method, last: STEP 4 of `subagent-guidance.mjs` (122 of 3,278 subagents named the file it points to) and the POST-COMPACT lines of `session-start.mjs` (true, and followed after 608 of 862 compactions).

After 2 exists: the buddy ablation (which specialists earn their text) can use it. The operator decided on 2026-12-26 not to run it (about 35 USD): the specialists stay as they are.

## Working state

- Everything is committed on local `main`; nothing is pushed. Hooks and skills load from the working tree, so a change of yours reaches the next session of this repository at once: work on a branch in a worktree and merge when it is measured.
- Run a batch outside an agent's process tree (`systemd-run --user --pipe --wait --quiet --setenv=PATH="$PATH" --setenv=CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" --setenv=HOME="$HOME" --working-directory="$PWD" …`), and never hand-run a hook with a live session id in this repository's directory (CLAUDE.md § Development).
- In a stream the hook text is JSON-encoded: a marker that holds quotes never matches. Use a phrase without quotes to prove that an arm's text arrived.
- `hotview.py` arms `l` and `z` need `ACC_OLD_HOOKS` (a checkout of `codescout-companion/hooks` at 441a6d26 or earlier).
- The `plan.py` batch was rerun on 2026-12-27 (24 of 24). Not rerun since the texts changed: `./tests/run-all.sh` on `main` after merge `d55c6582` (it passed on the branch).

## Anti-goals

- **Not the A/B of the tools and not the restore of native Read, Edit and Write.** The operator ruled on 2026-12-26 that it is too early: the code is in heavy refactoring. Do not start a pilot.
- Not the eight bugs and the stale lines of the sweep: session d232d37f has them (seven bugs open on 2026-12-26). Ask it before you touch a file one of them names.
- No change of a measured string without a new run: the earlier-sessions line of `scratch-pointer.mjs` and `COUNTS` and `INSTRUCTION` of `hot-view.mjs`.
- No push, no version bump, no release. No paid run whose cost you did not state first.
- The mined dataset of the operator's prompts is private: cite a row by id, never print or commit prompt text.

## Open threads

- The operator's decision on the hints (item 1) is open, and so is where "cs-hint stays in Claude Code" was recorded.
- Memory `where-agents-listen` lines 3 and 27 and the row of CLAUDE.md § Where things live said that hook text is read and not acted on. The origin session amended the rule on 2026-12-26 (commit `68f1e4c4`, with the operator's yes): a start hook is a valid place for an instruction, and advice after a call is not. Build by the rule as it now reads.
- Not measured anywhere: other models than sonnet, Codex, a real repository with hundreds of entries.

## Pointers

- Memories: `where-agents-listen`, `agent-dispatch-hooks` (last section: the hot view result and what is not measured).
- Specs: `docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md` (amendment of 2026-12-26), `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` (Result K).
- The sister passover, finished cases 1 to 3: `docs/trackers/passover-start-text-wider-cases-2026-12-26.md`.
- codescout checkout: `docs/boxes/knowledge/reference/hint-channel-and-authority-eval-results-2026-11-04.md` (the hint eval).
