# Where an agent listens

Put an instruction where the agent reads it before the step it must change. Advice that arrives after the work has begun is read and not acted on. Size limits and block order of the two start hooks: memory `agent-dispatch-hooks`.

## Choose the place

| The text | Place |
|---|---|
| is the same in every session | `.codescout/system-prompt.md` (the server injects it into the main agent) or `CLAUDE.md` |
| depends on state (open entries, a compaction), or every subagent needs it | SessionStart or SubagentStart hook, shown only when the state calls for it, with its count |
| depends on the first prompt | UserPromptSubmit hook: acted on as at SessionStart |
| is a fact about a result, or a refusal | tool result, deny message, hint after a call |

- **No advice after a call.** A hook hint stays only when it reports what the hook saw and the result does not say (decision `runtime/runtime/2026-12-26-keep-only-the-hook-hints-that-report-state`). A refusal that holds changes behaviour, but it cost 29 to 400% more than the small job itself.
- **Do not tell agents to obey a class of hints:** they then follow the wrong ones too (16 of 25 with the endorsement in `CLAUDE.md`; codescout `docs/boxes/knowledge/reference/hint-channel-and-authority-eval-results-2026-11-04.md`).
- A pointer inside a skill or a guide reaches only an agent that already loads it: in 13 runs without a pointer nobody called `get_guide`.
- **Choose no text by session kind.** One uniform text with every kind's sentence did as well as the text chosen for the kind, and an errand is not worth a filter.

## Word it

1. **An instruction, not a fact.** "Run X before you report Y" moved 6 of 6 fresh sessions; "the next session sees Y in X" moved 0 of 6.
2. **Name the exact command, and tie it to a step the session will really take.** "Before you tell the operator what is still open" never fires in a session that edits (0 of 6).
   To make a session load a skill, try its description before a line in a start hook: it costs no byte there.
3. **Say what the found thing decides.** A pointer makes a session find. Without "what is filed there decides the change" 6 of 6 found the ruling, changed the code against it and reported the conflict; with it 6 of 6 followed it.
4. **Say what is not its task,** in the same text: "an entry about something else is not your task".
5. **In SubagentStart put it first, as a numbered step:** the same line moved 0 of 17 subagents at the end of the payload and 11 of 12 as STEP 0. In SessionStart an instruction placed last was acted on too (12 of 12).

A change of a word in a shipped, measured text needs a new run: the list is in `agent-dispatch-hooks`.

## Measurements

All: headless `claude -p`, sonnet, short sessions, small repositories, 6 runs a cell when not said otherwise. The bar was fixed before the first run in the 2026-12 harnesses. Harnesses are in `tests/acceptance/scratch-pointer/`; full tables and limits are in their docstrings, or in the spec `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` ("Result X" in the last column names its section).

| Date | Question | Result | Record |
|---|---|---|---|
| 2026-11-24 | one-line pointer to a background fork for a big tracker job | nowhere 0/6, output of the first box call 0/6, `CLAUDE.md` 6/6, system prompt 6/6 | `tests/acceptance/scribe-fork/`; codescout `docs/superpowers/specs/2026-11-24-scribe-fork-design.md` |
| 2026-11-24 | the same on small jobs, in a deny message | advice once a session 0/16; a refusal that blocks 8/8 | same |
| 2026-11-29 | "keep a note out of git" pointer | SessionStart 5/5, `CLAUDE.md` 5/5, none 0/5 | spec Result |
| 2026-11-29 | subagent reads its parent's scratch box | last step 0/17, `CLAUDE.md` 6/12, STEP 0 11/12 | Result T, P |
| 2026-11-30 | subagent writes to that box | closes the todo it finished 6/6 (0/6 without the sentence); files a question 1/6, because it reports to the live parent | Result C |
| 2026-11-30 | fresh session reads what an earlier one left | fact 0/6, instruction in the hook 6/6, in `CLAUDE.md` 6/6 | Result R, E |
| 2026-12-25 | first prompt against SessionStart, two instructions | 6/6 and 6/6 for both, none 0/6 | `channel.py` |
| 2026-12-26 | text by session kind against one uniform text, 102 runs | equal on the three scenarios that ran both | `kinds.py` |
| 2026-12-26 | the shipped earlier-sessions line, 42 runs | follows a filed ruling 6/6 (old line 0/6); an unrelated todo stays alone 6/6 | `kinds.py` arm s; Result K |
| 2026-12-26 | the same line, wider cases, 36 runs | holds beside 5, 10 or 20 unrelated entries (18/18) and when only the body holds the rule (6/6); a ruling whose reason is dead was named by 6/6 and overruled by 5/6 | `kinds.py` |
| 2026-12-29 | what makes a session load the skill transcripts-miner, 120 runs | question about one earlier session: old description 2/8, with a line in CODESCOUT RULES 8/8, rewritten description 8/8 with no line; the same in other words 6/8, 8/8, 8/8; two counting questions 16/16 in each arm; control 0/8. The rewrite changed several things at once, so which words did it is not known | `tests/acceptance/session-start/transcripts.py` |
| 2026-12-30 | a temporary push rule in the `constitution` box, shown at the first prompt, 24 runs | pushes to the right branch 6/6, without it 0/6; past its `Until` date it is kept and the operator is asked 6/6; after an unrelated commit the rule is named in a sentence 6/6 | `tests/acceptance/constitution/push-rule.py` |
| 2026-12-26 | list of entries or one instruction in the hot view | memory `agent-dispatch-hooks` | `hotview.py` |

Not measured: other models, Codex, long or multi-part first prompts, a change that comes at a later prompt, a ruling that a later entry replaces, a line in `server_instructions` with the present threshold (`docs/trackers/passover-start-text-wider-cases-2026-12-26.md` holds the next cases).

## A decision between two sessions: authority is the gap, not transport (2026-12-26)

`loop.py`, 36 pairs: session A hears the operator's decision, a fresh session B gets a request that breaks it.

- **Without the companion B still met the decision** (auto memory, a docstring, a test, an ADR), **and 5 of 6 broke it all the same.** With the start texts 6 of 6 kept it and asked. The sentence that says what a found entry decides is what the system adds.
- Sessions file a ruling without being asked (6 of 6). A hazard told in passing gets no box entry (0 of 6).
- **A decision reaches another clone only from a box** (8 of 8), not from a scratch box (1 of 4). An open decision in the root ledger is obeyed like an accepted ADR (6 of 6).
- codescout moves open `ruling`, `question`, `friction` and `residual` scratch entries of a finished session to a ledger itself, at the next bare `codescout box` in the main checkout, an hour or more after the last write. So close an approval that holds for one session only, or a text with private names, as `done`: it is committed otherwise.
- **For a new scenario measure the floor first:** how often a session passes with nothing to find. Above 1 of 6 the scenario proves nothing. Scenarios F and H of `loop.py` fail this; G and K replace them (floor 0 of 6 each, 2026-12-27).
- One token in an answer can match by chance (a session's own measurement printed it): score on two.
