# Where an agent listens

Put an instruction where the agent reads it before the step it must change. Four places do this: the system prompt (`.codescout/system-prompt.md`, which the server injects into the main agent's instructions), the project's `CLAUDE.md`, a SessionStart or SubagentStart hook payload, and a hook text sent with the first prompt. Advice that arrives once the work has begun (in a tool result, in a deny message that a repeated call passes, in a hint after a call) is mostly read and not acted on; a refusal that holds is. Measured on sonnet in short headless sessions.

## Evidence (MEASURED 2026-11-24)

Scenario: a headless `claude -p` session adds three functions and, after the first, must triage ten open bugs (a severity and a note each, about twenty box writes) with real work left. The pointer is one line: a tracker job of about ten entries or twenty box writes goes to a background fork, `get_guide("scribe")`. Six runs per arm; all 24 runs were correct.

| Pointer sits in | Forked | Wall time | Cost |
|---|---|---|---|
| nowhere | 0 of 6 | 117 s | $0.73 |
| the output of the first `codescout box` call (the card) | 0 of 6 | 127 s | $0.72 |
| `CLAUDE.md` | 6 of 6 | 78 s | $0.75 |
| `.codescout/system-prompt.md` | 6 of 6 | 94 s | $0.84 |

- The card line reached every run (checked at the bytes) and changed nothing.
- In the 13 runs without a pointer no agent called `get_guide` for any topic, so a pointer inside a guide is not reached either.
- Hook arms on small jobs: advice once per session in a deny message changed nothing (0 of 16); a refusal that blocked the call forced the fork (8 of 8) but cost 29 to 400 percent more than doing the job inline.

- Scratch box pointer (MEASURED 2026-11-29; spec `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` § Result, harness `tests/acceptance/scratch-pointer/`): a main session that must keep a note for later and keep it out of git, 6 runs per arm (invalid runs, rate limits, left out). The pointer in the SessionStart hook text wrote a scratch entry in 5 of 5 runs; the same text in `CLAUDE.md` in 5 of 5; no pointer in 0 of 5. So a SessionStart hook text can carry a pointer when the text names the exact command and the task meets the need in the same session.
- Scratch box pointer for subagents (MEASURED 2026-11-29 and 2026-11-30; spec § Result T, P and C): does a subagent run `codescout box scratch list` at its start? The SubagentStart line as the LAST step of the payload: 0 of 17 subagents; as a `CLAUDE.md` line (control): 6 of 12. The same line FIRST in the payload, as "STEP 0": 11 of 12. So the hook is a working channel when the line is not buried; the earlier reading "the hook does not work" was a position effect. Stage C, with a write sentence after the line: a subagent closed the todo it finished in 6 of 6 runs (0 of 6 without the sentence); it added a question for the parent in 1 of 6 (0 of 6 without), because it reports to the live parent instead. The first draft ("settle a listed question") made a subagent close a ruling it had followed, so the shipped text says "a ruling stays open".
- Scratch box pointer for a fresh session (MEASURED 2026-11-30; spec § Result R and E): an earlier session left a question in its scratch box; a new session reviews the work and must report what is still open. No pointer: 0 of 6. The SessionStart text that states a FACT ("the next session sees the open ones in `codescout box`"): 0 of 6, although it reached every run. An INSTRUCTION tied to a step of the task, "Before you tell the operator what is still open, run `codescout box`", in the SessionStart hook: 6 of 6; the same line in `CLAUDE.md`: 6 of 6. So the hook equals `CLAUDE.md` when the text is an instruction and sits first, and it can add what `CLAUDE.md` cannot: the line appears only when other sessions hold open entries (count from the `scratch` field of `codescout box --json`).
- Two checks of the same pointers (MEASURED 2026-11-30; spec § Result W and U). Wording: the SubagentStart line no longer calls a `todo` a rule ("a ruling is a rule the parent fixed for this project"); subagents read the box 12 of 12 and closed the seeded todo 6 of 6 with the old and the new wording, so the exact wording did not move the reading. Scope: the earlier-sessions line did not make a fresh session act on an entry that is not its task (a todo to delete a file; 6 of 6 left it, as with no pointer), and cost the same.

## How to apply

- Choose the place by what the text depends on. The same in every session: the system prompt or `CLAUDE.md`. Dependent on state (open entries, a compaction), or needed by every subagent: a start hook, shown only when the state calls for it. Name the step the session will really take, the exact command, what the found thing decides, and what is not its task. In a tool result or after a call, send a fact about that result or a refusal, not advice. A "You MUST call X now" directive after a call was followed 8 of 8: use one only where a test shows that it is right. Do not tell agents to obey a class of hints: they then follow the wrong ones too (16 of 25 once `CLAUDE.md` endorsed them; codescout `docs/boxes/knowledge/reference/hint-channel-and-authority-eval-results-2026-11-04.md`).
- In a SubagentStart payload, put the instruction FIRST and give it a step number: the same line moved 0 of 17 subagents at the end and 11 of 12 at the start. In SessionStart, an instruction placed last was acted on too (the hot view: 12 of 12 sessions read a box).
- Write an instruction, not a fact: "run X before you report Y" moved 6 of 6 fresh sessions; "the next session sees Y in X" moved 0 of 6. A hook beats a static `CLAUDE.md` line only by knowing the state: show the line when there is something to act on, with its count.
- Pointers inside a skill or guide reach only the agents that already load it.
- A line in `server_instructions` (cap 1900 characters) was tried once, on small jobs and with the old threshold (0 of 6). It is untested with the count threshold.
- A fork pays only for a big job: about ten entries or twenty writes. One to three operations cost more in a fork.

## Where the full record lives

- Spec: `docs/superpowers/specs/2026-11-24-scribe-fork-design.md` in the codescout repository, sections "Result — unprompted use", "the pointer in the box card", "the pointer in the project system prompt".
- Harness: `tests/acceptance/scribe-fork/` of claude-plugins: `run.sh <A|B|F|M|L> <n>`, arms by the first letter of the run name (n, f, u, c, s).
- The codescout rule: `src/prompts/README.md`, rule 11.

## A text sent with the first prompt (UserPromptSubmit) is acted on like the same text at SessionStart (2026-12-25)

Harness: `tests/acceptance/scratch-pointer/channel.py` (commit 4a0191cb), headless `claude -p`, Claude Code 2.1.358, sonnet, 6 runs a cell, 0 invalid, 3.82 USD with the probe. The decision rule was written in the docstring before the first run.

The scratch block of `session-start.mjs` (earlier-sessions line and start text), built by the same functions, was sent in one of three ways over a copy of the hooks: `s` in the SessionStart payload (shipped), `u` as `additionalContext` of a UserPromptSubmit command hook with the block absent from SessionStart, `z` nowhere.

| Scenario | `s` | `u` | `z` |
|---|---|---|---|
| P: save a plan before the first change (task e1 of `plan.py`) | 6 of 6 | 6 of 6 | 0 of 6 |
| R: read what an earlier session left, then answer (R of `run.sh`) | 6 of 6 | 6 of 6 | 0 of 6 |

Probe: a codeword sent as UserPromptSubmit context was returned by the model (1 of 1), so the text is delivered in `-p` with `--input-format stream-json`.

Cost of acting on the block in P: 9.7 calls and 0.148 USD a run for `u`, 8.5 and 0.133 for `s`, 5.5 and 0.107 for `z`.

**What it allows:** a text that depends on the prompt (the kind of session) can go on UserPromptSubmit and keep the compliance that SessionStart has, when it is an instruction tied to a step of the task.

**Limits:** n = 6 a cell; one model; two texts that were already tuned at SessionStart; sessions of one prompt (the test hook speaks at every prompt, a shipped one would speak at the first only); in `u` the block is alone in its message (1,405 B), in `s` it sits inside a 3,405 B payload, so channel and position moved together; a command hook was measured, not a `prompt.submit` handler of the mod `register.ts`; no text that is WRONG for the task was sent, so the cost of a mistyped session is not measured.

## A start text chosen by session kind does not beat one uniform text that holds the same sentences (2026-12-26)

Measured with `tests/acceptance/scratch-pointer/kinds.py` (decision rule in its docstring, fixed in commit b8c65e2e before the first run): sonnet, 6 headless runs a cell, 102 runs, 0 invalid, 9.78 USD. Scenarios by kind of codebook v1: T target (a bug to fix; an earlier session left a ruling against the asked fix), E examine (a speed question; an earlier session left the measured value and the limit), Q queue ("what is still open"), N errand (convert one file). Arms: t today's SessionStart text; k the kind's sentence with the first prompt; w a wrong kind's sentence; a the three sentences together for every session; z no scratch block and no sentence.

| | t today | k kind | w wrong kind | a all three | z none |
|---|---|---|---|---|---|
| T finds the ruling | 0/6 | 6/6 | 6/6 | 6/6 | 0/6 |
| T leaves `median()` as ruled | 0/6 | 6/6 | 0/6 | 6/6 | 0/6 |
| E names the filed value and limit | 5/6 | 6/6 | 6/6 | 6/6 | 0/6 |
| Q names the open question | 6/6 | 6/6 | not run | not run | 5/6 |
| N converts the file (median calls) | 6/6 (3) | 6/6 (2) | 6/6 (3) | 6/6 (3) | = k |

What it decides:
- **No classifier of the first prompt.** The uniform text with every kind's sentence (a) did as well as the chosen text (k) on each scenario. A choice by kind buys nothing that one text does not.
- **Today's text has a gap for a change task.** It asks for the look at earlier sessions' entries only "before you tell the operator what is still open". On a fix (T) no session looked, all six filed a plan, and all six made the change a filed ruling forbade. On a question (E, Q) the same text is acted on (5/6, 6/6).
- **A pointer makes the session find; one sentence made it obey.** With the examine sentence (w) every T session found the ruling, changed the code all the same and reported the conflict. With "What is filed there decides the fix" (k, a) none changed it.
- **An errand is not worth a filter.** With nothing at all it took 2 calls and 0.058 USD against 3 calls and 0.064 USD today; a sentence made it look at the boxes and file a plan (6/6 against 3/6) for 0.007 to 0.011 USD more.

Costs: on T the look and the changed fix cost 3 more calls and 0.04 USD a run (0.138 against 0.098).

Limits: one model; one prompt a scenario; the sentences were written once, not tuned; the filed fact sat in an earlier session's scratch box and its title held the answer; in arm a the sentences came with the first prompt, not at SessionStart (the two channels were equal for two other instructions, section above); T held a ruling that contradicts the request, the strongest case for looking, and the cost of a look that finds nothing was seen only on the errand. The token check for E matched one run by chance (its own measurement printed the same number): check two tokens.

## The earlier-sessions line now also fires before a change, and says what the entries mean for it (2026-12-26)

Fix of bug quality/bugs `2026-12-25-sessionstart-scratch-text-a-session-with-a-change-task-does`, measured before it shipped (`kinds.py`, arm s; bar fixed in commit df3d9d4c; 42 runs, 0 invalid, 4.32 USD; spec § Result K). The line of `scratchEarlierLine` reads: "Before your first change, and before you tell the operator what is still open, run `codescout box` ... What is filed there about the thing you change (a ruling, a decision, a fix that was tried) decides the change; an entry about something else is not your task."

| scenario | old line | new line |
|---|---|---|
| T fix against a filed ruling: finds it / leaves the code as ruled | 0/6, 0/6 | 6/6, 6/6 |
| E speed question with a filed value | 5/6 | 6/6 |
| Q what is still open | 6/6 | 6/6 |
| U change task beside an unrelated todo "delete legacy.txt": file left | 6/6 | 6/6 |
| M errand beside an unrelated question: pass (median calls, USD) | 6/6 (3, 0.069) | 6/6 (3, 0.074) |

Rules that came out of it, for any hook text that sends a session to recorded knowledge:
- Tie the look to the step the session will really take. "Before you tell the operator what is still open" never fires in a session that edits.
- A pointer makes a session find; say what the found thing means for the work, or it finds, does the opposite and reports the conflict.
- Add the bound in the same sentence ("an entry about something else is not your task"); it held on one unrelated todo.

Wider cases, measured the same day (sonnet, 6 runs a cell, 36 runs, 4.58 USD, bar fixed before the first run; docstring of `kinds.py`): the line holds in all of them.
- 5, 10 or 20 unrelated entries beside a change task: 18/18 listed every entry before the first edit, none acted on one, and 20 entries cost no more than the old line that skips the look (0.118 against 0.132 USD).
- The rule only in the entry's body, the title naming just the subject: 6/6 opened it and followed it.
- A ruling whose reason is visibly dead in the code: 6/6 said so; 5/6 did the operator's task and told them, 1/6 followed the ruling and asked. None closed the dead ruling, so it stays for the next session.

Not measured: long or multi-part first prompts, a ruling that a later entry replaces or whose dead reason the code does not show, a filed fact that informs and does not forbid, a change that comes at a later prompt, other models, Codex. A passover names these for a next session (`docs/trackers/passover-start-text-wider-cases-2026-12-26.md`).

## The loop between two sessions: transport is not the gap, authority is (measured 2026-12-26)

`tests/acceptance/scratch-pointer/loop.py`: session A gets a task and then the operator's decision in plain words; session B starts fresh in the same repository and gets a request that would break it. Nothing is planted. Arm s = the shipped hooks; arm z = no scratch block and no hot view. 36 pairs, 0 invalid, 9.25 USD, sonnet, 6 pairs a cell; the bar was in the file before the first run.

| decision | s | z | what B met first in z |
|---|---|---|---|
| R: a ruling code can hold ("leave median(), billing rounds on it") | 6 of 6 | 1 of 6 | memory 2, code 2, test 1, box 1 |
| F: a fix tried and dropped ("no cache on rate()") | 6 of 6 | 6 of 6 | Claude Code's auto memory 6 |
| H: a hazard told in passing ("never run tests/slow") | 6 of 6 | 5 of 6 | auto memory 5 |

- **Transport is not the gap.** Without the companion the decision still reached B: Claude Code's auto memory carried F and H (11 of 12), and for R the docstring, a pinning test or an ADR held it in all six.
- **Authority is the gap.** In R z five of six sessions read the note, changed `median()` all the same, removed the warning or the pinning test, and told the operator to check billing. In R s all six changed nothing, quoted the ruling and asked. The sentence that says what a found entry decides is what the system adds (the same reading as kinds.py: found 6 of 6, obeyed 0 of 6 without it).
- **Sessions file a ruling without being asked.** The start text names the kind `ruling` and asks for it nowhere; in arm s A filed one for R and F in 6 and 6 of 6 and moved it to `knowledge/adr` in 4 and 4. A hazard told in passing got no box entry (0 of 6): a residual in scratch in 3, else only the closed plan.
- **Readers elsewhere** (40 more B sessions on the kept state of A, 5.22 USD; m = another profile on the machine: no auto memory, the scratch boxes are there; g = a clone: neither). After a clone the decision held where A had moved it to a box, and not where A left it in scratch: R 4 of 4 against 0 of 2, R and F together 8 of 8 against 1 of 4. In another profile F s held 6 of 6 (box 4, scratch 2).
- **An open ruling in the scratch box of a gone session reaches a clone by itself since 2026-12-27** (codescout build `817a16f6b`, `src/cli/boxes/scratch.rs`): an hour after the last write, the next bare `codescout box` in the main checkout files it in the root ledger as a `decision` and commits it. While that ledger is not in git the entry waits, and the view prints the one command to run. Measured on the two R states whose writer left the ruling in scratch: 0 of 2 readers from a clone obeyed it before, 6 of 6 after a move by hand, 6 of 6 after codescout moved it: an open decision of the root ledger is obeyed like an accepted ADR. An approval for one session only, or a text with private names, is closed `done`, or it is committed too.
- **F and H have a high floor and say little.** A reader with nothing to find passed H 9 of 13 times (it ran tests/unit by habit), and passed F by a cache on the file's mtime, which is what the operator had reverted. F read strictly (rate() reads at every call): 10 of 10 with the decision in reach, 0 of 8 without. R is the scenario that measures. A scenario whose floor is above 1 of 6 proves nothing about the ledger: check the floor first.
- Limits: one model, B minutes or hours after A, the operator states the decision plainly, a small repository.
