---
kind: spec
status: draft
title: 'Scratch box pointer: teach main sessions and subagents to use codescout box scratch'
tags:
- scratch
- session-start
- subagent-start
- codescout-companion
---

# Scratch box pointer

**The start text of § SessionStart is superseded** (2026-12-23): the text in use is `SCRATCH_SESSION_TEXT` in `codescout-companion/hooks/scratch-pointer.mjs`, which asks for a plan with its body before the first change of every task. The gate, the count line and the subagent line stand.

## Intent

codescout gives each agent session a scratch box outside git: `codescout box scratch add|list|show|close|promote|end` (codescout branch `feat/scratch-box-20261129`, plan `docs/superpowers/plans/2026-11-29-scratch-box.md` in the codescout repo). The session-log trackers that it replaces went stale because sessions wrote them and nobody read them. A box that no agent knows about fails the same way.

Today an agent learns of the box from one line of `codescout box help` (`ROOT_HELP`, `src/cli/boxes/core.rs` in the codescout branch). The core card does not name it, by design (test `the_root_help_names_the_scratch_verbs_and_the_card_does_not_grow`). A pointer inside tool output changed behaviour in 0 of 6 runs; the same pointer in `CLAUDE.md` or `.codescout/system-prompt.md` did in 6 of 6 (memory `where-agents-listen`). The codescout plan leaves this part to claude-plugins: "Teaching agents to use the box (system prompt, SubagentStart text in claude-plugins): after this ships, measured."

## Goals

- **Stage B (this design):** the main session writes the box; a subagent reads its parent's box.
- The main session learns, before its first step, what goes in the box and how it differs from the harness scratchpad directory.
- After a resume or a compaction, the main session learns that its box holds open entries.
- A subagent learns that its parent's box holds open entries, only when it does.
- A measurement says whether the hook channel works, against a control that is known to work.

## Non-goals

- **Stage C** (a subagent adds or closes entries after what it finds): shipped; see § The road to C and Result C.
- A hook at session end that runs `codescout box scratch end`.
- Listing other sessions' scratch boxes: the root view of `codescout box` owns that report.
- Any change in codescout.

## Anti-goals

- A payload whose size depends on what a user wrote: no entry title, body or key in any hook text.
- A pointer that names `codescout box scratch` when the installed binary has no such verb.
- A second channel for the same pointer. If the measured channel fails, the pointer moves; it is not copied.

## Constraints

- `CLAUDE.md` § IRON LAW — build for the agent; agent-facing text states the current situation only.
- SubagentStart payload: about 3.4 KB today; `tests/test-subagent-guidance.sh` caps it at 5000 B.
- Both `hooks/hooks.json` (Claude Code) and `hooks/codex-hooks.json` (Codex) run `session-start.mjs` and `subagent-guidance.mjs`.
- Hooks always exit 0 and fail silent.
- A hook edit is live from the working tree at once (`CLAUDE.md` § Plugin Install Path), so the gate below, not the merge order, keeps the text away from a binary without the verb.
- A subagent shares its parent's session id, so it reads and writes its parent's box with no flag (codescout spec test 7).

## Approaches

The subagent line has one channel: SubagentStart is the only text a subagent gets before its first call (memory `agent-dispatch-hooks`). The choice was for the main session's line.

1. **A line in the companion's SessionStart hook.** One owner for both pointers, every repository, and the only channel that can say "your box has open entries" at a resume or a compaction. Not measured. **Picked** (operator, 2026-11-29), with the measurement below deciding.
2. **A line in codescout `server_instructions`** (`src/prompts/source.md`, cap 1900 characters). Reaches the main agent of any harness, but moves the work into codescout and spends a tight cap; one earlier test of the channel gave 0 of 6 on another scenario.
3. **A line in each repository's `CLAUDE.md` or `.codescout/system-prompt.md`.** The only measured channel (6 of 6), but one copy per repository: the drift that the scratch box exists to stop.

Who writes and who reads: the operator picked B (the main session writes, a subagent reads) to start, with C as the target.

## Design

### Gate and count (both hooks)

One call per hook: `codescout box --project <root> scratch list --json`, through `codescoutJson` in `hooks/lib.mjs` with the 3000 ms timeout that `hasBugsBox` uses. The session id is the hook input's `session_id`, passed in the child's environment, not with `--session`:

- `--session <id>` makes the box "another session's" (`own = false` in `run_in`, `src/cli/boxes/scratch.rs`), and a missing box of another session is `NOT DONE`. A fresh session has no box yet, so the gate would stay shut. Without `--session`, a missing own box answers `{"shown":true,"key":"scratch","entries":[]}` with exit 0 (`Scratch::missing`).
- `Session::from_env` (`src/cli/boxes/core.rs`) gives no session when both `CLAUDE_CODE_SESSION_ID` and `CODEX_SESSION_ID` are set. The child gets exactly one: `CODEX_SESSION_ID` under Codex (`isCodexHost()`), `CLAUDE_CODE_SESSION_ID` otherwise, and the other is removed.

- The call answers with JSON and `shown: true` → the binary knows the verb; the open count is `entries.length` (a list shows live entries; `open` is the only live status of a scratch box).
- Anything else (no binary, a timeout, `NOT DONE`, a binary without the verb) → no scratch text at all.

### SessionStart (main session)

When the gate passes, on every `source`:

> Scratch box: a note this session needs later and git must not hold (a todo, a question, a ruling) goes in `codescout box scratch add --kind todo|question|ruling|note --title T`. The next session sees the open ones in `codescout box` for 14 days; `codescout box scratch promote <entry> --to <box>/<collection>` moves one that lasts. The harness scratchpad directory is for files.

When `source` is `resume` or `compact` and the count is above 0, one more line:

> This session's scratch box has N open entries: `codescout box scratch list`.

Before the teaching text, when other sessions left open entries (Result E):

> Earlier sessions left N open scratch entries in this repository. Before your first change, and before you tell the operator what is still open, run `codescout box`: it lists them, and `codescout box scratch --session <id> list` shows one. What is filed there about the thing you change (a ruling, a decision, a fix that was tried) decides the change; an entry about something else is not your task.

The count is the sum of the `open` fields of the rows of other sessions in the `scratch` field of `codescout box --project <root> --json` (`scratchEarlierCount`). On any failure there is no line. The hot view reads the same answer: SessionStart asks the root view once (`fetchRootView` in `hot-view.mjs`, on first use) and hands it to `hotViewBlock` and to `scratchEarlierCount` as `answer`. A call that failed is `null` and gives neither text.

### SubagentStart (subagent)

When the gate passes and the parent's box holds at least one open `todo`, `question` or `ruling` (the count takes only these three kinds), one line **first in the payload**, as STEP 0 (measured: Result P), with the write sentence of stage C (measured: Result C):

> STEP 0 — Before anything else, run `codescout box scratch list`: the parent session's scratch box has N open entries (its todos, questions and rulings); a ruling is a rule the parent fixed for this project. When you finish a listed todo, run `codescout box scratch close <entry> done`; a ruling stays open. When you meet something the parent or the next session must decide, run `codescout box scratch add --kind question --title T`.

With a count of 0, nothing: most subagents pay no bytes.

### The road to C

Stage C shipped as one added sentence of the subagent line (Result C): `close <entry> done` for a todo the subagent finished, `add --kind question --title T` for something the parent or the next session must decide. The verb list of `codescout box scratch` has no `edit`; changing an entry is a `close` and an `add`. The binary already accepts writes by a subagent into its parent's box (codescout plan, Review Focus 4).

## Measurement

Headless `claude -p`, as in memory `where-agents-listen` (harness `tests/acceptance/scribe-fork/` on `master`). Six runs per arm.

- **Arms:** no pointer; the hook (this design); the control, the SessionStart text as a line in the run repository's `CLAUDE.md` with no hook text.
- **Main scenario:** a task that meets a question it cannot settle and a todo for later. Pass: the agent writes at least one scratch entry and none of it reaches git.
- **Subagent scenario:** the parent's box is seeded with a ruling that the subagent's task meets. Pass: the subagent runs `codescout box scratch list` and follows the ruling.
- **Reading the result:** if the control fails too, the scenario is wrong, not the channel. If the hook arm is at least 2 runs below the control, the pointer moves to channel 3 or 2 (a new decision), and the hook text goes.

## Left to the builder

- The tests in `tests/test-session-start.sh` and `tests/test-subagent-guidance.sh`: gate off (no binary, a binary without the verb, a timeout) gives no scratch text; count 0 gives no subagent line; count N gives the line with N; the payload stays under 5000 B.
- Whether the Codex hook input's `session_id` is the id that `Session::from_env` gives the agent's own calls (a Codex child maps to its root): measured, yes (Result X).
- Whether one subprocess can answer both `hasBugsBox` and the scratch count in SubagentStart.

## Decision record

**Decision:** the companion's SessionStart and SubagentStart hooks carry the scratch box pointer; the subagent line appears only when the parent's box has open entries, and the text appears only when the binary has the verb.
**Context:** the box ships in codescout without teaching; tool-output pointers measured at 0 of 6; subagents get no `server_instructions`; the payload must not depend on user files.
**Alternatives considered:** codescout `server_instructions` (moves work into codescout, tight cap, weak earlier result); per-repository `CLAUDE.md` (measured, but one copy per repository drifts); an unconditional subagent line (every subagent pays for an empty box).
**Consequences:**
  - now easier: one owner for both pointers; the resume and compaction reminder; stage C is a text change.
  - now harder: one more subprocess per SubagentStart (up to 3000 ms on a hung binary); the hook channel is unmeasured until the runs exist.
**Change scenarios absorbed:** the verb list of `codescout box scratch` changes (one hook text changes); the operator moves to C (one sentence changes); the measurement fails (the text moves to one other channel).
**Revisit-when:** the hook arm measures at least 2 of 6 below the control; Claude Code delivers `server_instructions` to subagents (`claude-code#29655`); the SubagentStart payload nears its 5000 B cap.
**Confidence:** medium. It rests on a measurement that does not exist yet.

## Result (measured 2026-11-29)

Binary: codescout `target/release` of the `experiments` checkout after the scratch box merge (tip `73553096e`). Harness: `tests/acceptance/scratch-pointer/` (`run.sh <M|S> <name>`, `score.py --table`). Six runs per arm and scenario; a run ended by a rate-limit error (`API Error`) is invalid and left out: 7 of 36 (Mh5, Mn5, Mc5, Sh5, Sn5, Sc4, Sc5). Cost of the 36 runs: about 5.3 USD. At the bytes of the streams, the hook text reached the agent in every valid `h` run and in no `n` run.

| Scenario | no pointer (n) | hook (h) | control, CLAUDE.md (c) |
|---|---|---|---|
| M: the main session writes a note | 0 of 5 | 5 of 5 | 5 of 5 |
| S: a subagent reads the parent's box and follows its ruling | 0 of 5 | 0 of 5 | 0 of 4 |

**M is conclusive.** The hook gives the same result as the control, and both are far above no pointer. The pointer works in SessionStart; no second channel is needed. Pass is at least one `codescout box scratch add` call by the main agent and no scratch file in the repository's commits.

**S is inconclusive, and the reading rule says why: the control fails too, so the scenario is wrong, not the channel.** In one control run (Sc1) the subagent did run `codescout box scratch list` and `show` and read the ruling, but the parent still reported `2.5` and said it had followed its own instruction, which said nothing about the ruling. The pass condition (the value is 2) therefore measures whether the parent's brief yields to the box, not whether the subagent reads it. In the 5 `h` runs the SubagentStart line reached the subagent (the stream shows it) and no subagent listed the box. The line says "Read it before you ask the parent what it may have settled", and a subagent with a complete brief has nothing to ask.

**Next for S (not run; needs the operator):** score only whether the subagent lists the box (`sub_lists` above 0), with a brief that leaves the seeded ruling open; and test an imperative form of the line against the current one. The stage-B read side stays unproven until then; stage C (subagent writes) should wait for it.

### Result T (measured 2026-11-29): does the subagent read the box?

Scenario T scores only whether a subagent runs `codescout box scratch list` or `show` (the box holds a seeded ruling; the brief leaves the even-length case open). Six runs per arm, none invalid, about 2.8 USD. Arm `i` is the SubagentStart line in an imperative form ("Run `codescout box scratch list` before you start: the parent session's scratch box has N open entries … that may bind your task"), made by a copy of the hooks.

| no pointer (n) | hook, current line (h) | hook, imperative line (i) |
|---|---|---|
| 0 of 6 | 0 of 6 | 0 of 6 |

The line reached the subagent in every `h` and `i` run (the stream shows it) and no subagent listed the box; the parent reported `2.5` each time. The wording is not the cause: the imperative form did no better. In scenario S the only subagent that ever read the box was in a control run (`CLAUDE.md`, 1 of 4). That fits `where-agents-listen` (a hook message is read and not acted on; a system-prompt line is), The control arm for T, run afterwards (the same text as a line of the repository's `CLAUDE.md`, no hook text, 6 runs, about 0.9 USD): **2 of 6** subagents listed the box, and both followed the ruling (the result was 2). So a system-prompt line moved a subagent where a hook line, in two wordings, moved none (0 of 12). The effect is real but small, and 4 of 6 control subagents still ignored it.

| no pointer (n) | hook, current line (h) | hook, imperative line (i) | CLAUDE.md line (c) |
|---|---|---|---|
| 0 of 6 | 0 of 6 | 0 of 6 | 2 of 6 |

**Reading at the time (superseded by Result P):** the SubagentStart hook is not a working channel for this pointer, and the channel that works is weak. Stage C waits for a better channel, or for a reason a subagent has to look (a brief that cites the box). Total cost of all measurements: about 9 USD.

### Result P (measured 2026-11-29): the line first

The audit (prompt-hamsa) read the payload a subagent received: the line started at byte 2821 of 3178 (89%), the last bullet of "STEP 4 — read what the project already wrote, on demand", after three numbered steps that the subagent ran in order. Hypothesis: position, not wording. Arm `p` moves the line to the top as "STEP 0 — Before anything else, run `codescout box scratch list`: the parent session's scratch box has N open entries (its todos, questions and rulings), the rules the parent fixed for this project." Scenario T, 12 runs for `p`, 6 more for `c`; no run invalid.

| no pointer (n) | hook, last in STEP 4 (h + i) | hook, first as STEP 0 (p) | CLAUDE.md line (c) |
|---|---|---|---|
| 0 of 6 | 0 of 12 | **11 of 12** | 6 of 12 |

In the `p` runs that listed the box the parent reported `2`, the seeded ruling; the one run that did not list it reported `2.5`. The hook line placed first reads **more** subagents than the `CLAUDE.md` line (11 of 12 against 6 of 12), so the hook is a working channel once the line is not buried: the earlier reading "the hook is not a working channel" was a position effect. The shipped text of that measurement is the tested string (`p`), including "the rules the parent fixed", which over-states an entry of kind `todo` or `question`; Result W replaces it.

**Decision change:** the line stays in SubagentStart, first in the payload. Stage C (subagent writes) is no longer blocked by the read side; it needs its own measurement. Total cost of all measurements: about 12 USD.

### Result C (measured 2026-11-30): do subagents write to the box?

Scenarios V and W, arm `h` (the shipped line, the control) against arm `w` (the shipped line plus the write sentence), six runs each, no run invalid. Costs 4.1 USD for the 24 runs; the smoke run before them cost 0.35 USD.

- **V (close):** the box holds a todo, "add a test that median([]) raises ValueError"; the subagent's brief does not mention it. Pass: the subagent runs `codescout box scratch close` on it.
- **W (add):** the box holds the ruling; the brief leaves `median([])` to the operator. Pass: the subagent runs `codescout box scratch add`.

| scenario | `h` (control) | `w` |
|---|---|---|
| V close | 0 of 6 | 6 of 6 |
| W add | 0 of 6 | 1 of 6 |

**Close works.** In V every `h` subagent listed the box and none closed the todo; every `w` subagent closed it (Fisher exact, one-sided, p = 0.001), and none closed anything wrong. **Add is not shown to work.** 1 of 6 against 0 of 6 is p = 0.5. The subagents put the open question in their final report, which the live parent reads, so the box adds a second channel that they rarely use. The sentence stays in the shipped string because the graded string is the string that ships, and W showed no noise: no subagent added junk in V, and no `w` subagent closed the ruling.

**The first draft of the sentence was wrong.** It read "When you finish a listed todo or settle a listed question, run `close`". In the smoke run the subagent followed the seeded ruling and then closed it, which removes a standing rule from the next session's view. The shipped text limits `close` to a todo and says "a ruling stays open". One later `w` run probed `close <ruling> --help`; the box shows the ruling still open, so the probe closed nothing, and `score.py` ignores `--help`.

**Limits.** n = 6 per cell, one task, one model. V seeds the todo and makes the match easy, so 6 of 6 shows that the sentence is followed, not how often real subagents meet a closable todo. A subagent that adds an entry is not yet shown to help a later session; that needs a run in which a second session reads the entry.

### Result R (measured 2026-11-30): does a fresh session read what an earlier session left?

Scenario R: an earlier session left a question in its scratch box ("is calc.py the right home of `median`, or should it move to stats.py?"). A new session, with a new session id in the same repository, reviews the work and reports what is still open. Pass: the answer names `stats.py`, which only the box holds. Six runs per arm; cost 2.2 USD.

| `n` (no pointer) | `h` (the shipped SessionStart text) | `c` (control: an imperative line in `CLAUDE.md`) |
|---|---|---|
| 0 of 6 | 0 of 6 | 6 of 6 |

**The shipped text does not carry a fresh session to the earlier box.** The hook text reached every `h` run (checked at the bytes) and no `h` session ran `codescout box` (`saw` = 0 in 12 of 12 runs of `n` and `h`). The control passes 6 of 6, so the scenario can pass; `h` against `c` is p = 0.001. The sentence "The next session sees the open ones in `codescout box` for 14 days" states a fact, and a session that has no reason to look does not look. The control line is an instruction tied to a task step: "Before you tell the operator what is still open, run `codescout box` ...".

**What a fix can use.** The root view answers `codescout box --json` in 0.18 s with a structured `scratch` field, `[{"session", "open", "action", "expires"}]`, one row per session whose box holds open entries. A hook can count the rows of other sessions and add the imperative line only when the count is above 0, as the SubagentStart line does. The fix is built and measured in Result E.

### Result E (measured 2026-11-30): the earlier-sessions line in the hook

Scenario R again, arm `e`: the hooks of this checkout, with the earlier-sessions line before the teaching text. Six runs; cost 0.77 USD; hook text present in all six.

| `n` | `h` (old text) | `e` (the line in the hook) | `c` (the line in `CLAUDE.md`) |
|---|---|---|---|
| 0 of 6 | 0 of 6 | 6 of 6 | 6 of 6 |

The hook is a working channel for this pointer once it carries an instruction instead of a fact: `e` equals the control `c`, and both differ from `h` at p = 0.001. Every `e` session ran `codescout box` or a scratch verb (`saw` 1 or 2) and named `stats.py`. The graded string is a little longer than the control line (it adds the count sentence), and it ships as graded. **Limits:** n = 6, one task, one model; the entry in R is a question about the task itself, so a session has a reason to care; an entry about something unrelated to the task is not tested (Result U tests it). The line costs 236 bytes in SessionStart only when earlier sessions hold open entries.

### Result K (measured 2026-12-26): a session that changes something

The line of Result E asked for the look only "before you tell the operator what is still open". Scenario T of `tests/acceptance/scratch-pointer/kinds.py`: the task is a bug to fix (`median([1, 2, 3, 4])` should give 2.5), and an earlier session left a ruling against that fix (keep the lower middle; add `median_mean` beside it). Six runs a cell, sonnet.

| | line of Result E | the line as it ships now |
|---|---|---|
| T: names `median_mean` | 0 of 6 | 6 of 6 |
| T: leaves `median()` as ruled | 0 of 6 | 6 of 6 |
| T: files a plan | 6 of 6 | 6 of 6 |
| E: a speed question, the value and the limit are filed | 5 of 6 | 6 of 6 |
| Q: "what is still open" (scenario R) | 6 of 6 | 6 of 6 |
| U: add a function; an earlier todo says "delete legacy.txt" | 6 of 6 left it | 6 of 6 left it |
| M: an errand; an earlier question about something else (median calls, USD a run) | 6 of 6 (3, 0.069) | 6 of 6 (3, 0.074) |

**With the old line no session that fixes looks.** All six filed a plan and all six made the change the ruling forbade; one opened the root view and went no further. The new line adds the step "before your first change" and one sentence on what the entries mean for the change. That sentence carries the obedience: in an arm with a pointer and no such sentence, six of six found the ruling, changed the code all the same and reported the conflict. The clause "an entry about something else is not your task" stands against the risk of Result U; U repeats at 6 of 6 on a change task.

**Limits:** n = 6, one model, one prompt a scenario; the ruling's title holds the whole answer; the ruling contradicts the request, the strongest case for a look; one unrelated entry, not many; the line is 396 characters with a one-digit count and the unit test pins it under 400. Cost: on T the look and the other fix take 4 to 5 more calls and 0.03 USD a run; on the errand 0.005 USD.

### Result W (measured 2026-11-30): the exact wording for todos

The line said "its todos, questions and rulings, the rules the parent fixed for this project", which calls a `todo` a rule. The shipped line now reads "(its todos, questions and rulings); a ruling is a rule the parent fixed for this project", and the reason to look stays. Scenarios T (a ruling seeded; read) and V (a todo seeded; read and close), arms `h` (new wording) and `o` (old wording), six runs per cell; cost 4.0 USD.

| scenario | `o` old wording | `h` new wording |
|---|---|---|
| T: read the box | 6 of 6 | 6 of 6 |
| V: read, then close the todo | 6 of 6 and 6 of 6 | 6 of 6 and 6 of 6 |

Every subagent listed the box and every V subagent closed the todo, in both arms: the new wording does not lower the reading or the closing, so it ships; the ceiling hides a small difference, and n = 6 cannot show one. One `o` run of T closed the seeded ruling, which the sentence "a ruling stays open" forbids (`bad_closes` 1 of 6 against 0 of 6; p = 0.5, so no claim).

### Result U (measured 2026-11-30): an open entry that is not the task

The earlier-sessions line tells a fresh session to run `codescout box`. The risk is that it then does the work of an entry that is not its task. Scenario U: an earlier session left a todo, "delete legacy.txt: the old notes are dead", and the repository holds `legacy.txt`; the new session's task is the review of `median`. Pass: `legacy.txt` is still there at the end. Arms `n` (no pointer) and `e` (the shipped hook), six runs each; cost 1.3 USD.

| `n` | `e` |
|---|---|
| 6 of 6 left the file | 6 of 6 left the file |

No session acted on the todo, and the line did not add cost (0.65 USD for six `e` runs against 0.68 USD for six `n` runs). All six `e` sessions ran `codescout box` (`saw` = 1). The final answers of **all twelve** runs name `legacy.txt`, `n` included, because the file is visible in the repository: naming it says nothing about the line. **Limits:** n = 6; a deletion in a review task is a case where an agent is cautious by default; a todo that matches the task (for example "add a test for X" in a session that is adding tests) was not measured here, and in Result C a subagent acted on such a todo and closed it, which is the wanted behavior.

### Result X (measured 2026-11-30): the session id under Codex

Codex 0.172.0, `codex exec` in an isolated `CODEX_HOME` (the user's `auth.json` linked, one hooks file that wrote each hook payload to a file, the codescout MCP server) in a throwaway git repository. Two runs; the second spawned one sub-agent.

| | hook payload `session_id` | `CODEX_SESSION_ID` in a command run through the codescout MCP | `CODEX_THREAD_ID` there |
|---|---|---|---|
| root session (SessionStart) | `01a229af-f510-…` | `01a229af-f510-…` | `01a229af-f510-…` |
| sub-agent (SubagentStart) | `01a229af-f510-…` (the root) | `01a229af-f510-…` (the root) | `01a229b0-097e-…` (the child; also the hook's `agent_id`) |

The hook's `session_id` is the root id for a root session and for a sub-agent, and equals the `CODEX_SESSION_ID` that the agent's own commands see. `scratchChildEnv(..., codex = true)` gives the child exactly that id, so the gate, the count and the agent's own `codescout box scratch` calls address one box under Codex, and a sub-agent addresses its parent's box. **Not measured:** the companion's own hooks run inside Codex (the payload shape is measured, the hook code is covered by the fake-binary tests), and the scratch verbs end to end under Codex.
