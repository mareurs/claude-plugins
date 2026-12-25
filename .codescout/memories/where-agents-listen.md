# Where an agent listens

The best place for an instruction that must change what an agent does is the system prompt: the text it has before its first step. In a codescout project that is `.codescout/system-prompt.md` (the server injects it into the main agent's instructions) or the project's `CLAUDE.md`. Text that reaches the agent later, in tool output or a hook message, is read and not acted on.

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

- To change what an agent does, put the sentence in the system prompt or `CLAUDE.md`. Put it in a hook message or a tool result only if the text is a fact or a refusal.
- In a hook payload, put the instruction FIRST and give it a step number: the same line moved 0 of 17 subagents at the end and 11 of 12 at the start.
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
