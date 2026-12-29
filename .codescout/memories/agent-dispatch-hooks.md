# SessionStart, SubagentStart and the subagent lifecycle

Where to place and how to word an instruction: memory `where-agents-listen`. This topic holds the payload rules and what Claude Code does around a dispatch.

## Before you change a payload

- **Send pointers, not content.** Claude Code replaces a hook payload of about 10 KB or more with a 2 KB preview and a file path. Measured 2026-11-23 on 1,959 SubagentStart payloads of 10 days, when the hook still copied the system prompt: 536 (27%) were cut, and the routing rules sat after the cut.
- **Order:** what the reader needs first goes first, short fixed blocks before blocks that grow. What stands after the first 2 KB is lost when the payload is cut.
- **Limits that tests pin:** SubagentStart under 5,000 B, and a 20 KB system prompt plus 60 memories may move it by less than 100 B (`tests/test-subagent-guidance.sh`). SessionStart at most 2,540 B in the fixture, with the memory line and the scratch text in the first 2 KB (`tests/test-session-start-payload.sh`). The context miner payload under 10,000 characters (`miner-guidance.test.mjs`).
- **One part is not limited:** in a repository without a `memories` box, SessionStart prints every top-level memory topic name. A fixture with 301 topics gave 11,819 B (2026-12-27).
- **Measured strings: a change of a word needs a new paid run.** Each harness is in `tests/acceptance/scratch-pointer/` when no other folder is named.

| String | Harness |
|---|---|
| `SCRATCH_SESSION_TEXT` (`scratch-pointer.mjs`) | `plan.py` |
| `scratchEarlierLine` (under 400 characters, pinned by a test) | `kinds.py` |
| `scratchSubagentLine` | `run.sh`; spec `docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md` § Result P and C |
| `COUNTS` and `INSTRUCTION` (`hot-view.mjs`) | `hotview.py` |
| `CODESCOUT RULES` (`session-start.mjs`) | `tests/acceptance/session-start/rules.py` |
| `description` of `skills/transcripts-miner/SKILL.md` | `tests/acceptance/session-start/transcripts.py` |

## What the two hooks send

- **SessionStart** (`session-start.mjs`), in this order: post-compact flush, project bootstrap (Codex and agy only: in Claude Code the server does that work at its start), onboarding, memory names, hygiene, index, connectivity, worktree, scratch box, rules, hot view. Most blocks appear only when their state calls for them. The main agent gets the system prompt from codescout's `server_instructions`, so the hook does not send it.
- **SubagentStart** (`subagent-guidance.mjs`), about 3.4 KB: STEP 0 the parent's scratch box, only when it holds an open `todo`, `question` or `ruling`; STEP 1 load the deferred tools with one `ToolSearch` call (5 of 14 codescout tools are deferred in a subagent, 2.1.358); STEP 2 enter the project (nothing to call in the main checkout, where the server keeps the parent's project of the first call; `activate` in a linked worktree; a pin or `activate` when the server cannot tell the callers apart); STEP 3 pick a tool by intent; STEP 4 what to read on demand. The agent types `Bash`, `statusline-setup` and `claude-code-guide` get nothing. The context miner gets its own guide in place of STEP 3 and 4.
- **SubagentStart is the only channel before a subagent's first tool call.** `server_instructions` reach it after that call (2.1.358, two subagents, 2026-12-25).
- **SubagentStart cannot see the dispatch prompt.** Its bootstrap must therefore yield to a task that names another project, and the foreign-project text goes on the prompt instead (see the next section).
- A `SendMessage` that resumes an agent fires SubagentStart again (measured 2026-09-24).

## A dispatch: names, order and identifiers

- The tool is `Agent` (input field `subagent_type`). A matcher on its old name `Task` never fires, silently.
- **`PostToolUse:Agent` means "launched", not "finished".** Three dispatches (2.1.247, 2026-08-27): SubagentStart about 2.1 s after `PreToolUse:Agent`; `PostToolUse:Agent` within 3 ms of SubagentStart, in no dependable order; the first tool call of the subagent 3.4 to 8 s later; SubagentStop 17 s later. Use `SubagentStop` for "the subagent is done". An agent that runs in the foreground was not measured.
- **The two lifecycles share no identifier.** `PreToolUse:Agent` and `PostToolUse:Agent` carry `tool_use_id`; SubagentStart and SubagentStop carry `agent_id` and `agent_type`. To bracket a subagent, pair SubagentStart with SubagentStop by `agent_id`. `prompt_id` is on all four, but whether it is unique for a dispatch is not measured. Recorded payloads: `tests/fixtures/claude-code-payloads/subagent-start.json` and `subagent-stop.json`. The two `Agent` tool payloads are not recorded there.

## Change a prompt or an input: auto mode voids a rewritten call

- Auto mode reviews a call as the model wrote it. When a PreToolUse hook then returns `updatedInput`, Claude Code marks the call `server_input_rewritten`. A local classifier judges it, or the call is refused ("a hook changed this call's input after auto mode reviewed it") and every retry is refused too (read from the 2.1.326 binary, 2026-11-17).
- **A green run here proves nothing:** which of the two happens depends on the account. Four headless auto-mode runs passed on this machine; another account was refused.
- `permissionDecision: "allow"` from the hook is no way out: by a server flag it either skips the safety review or goes back to the classifier.
- `updatedInput` replaces the whole `tool_input`: copy the fields you do not change.
- **So in Claude Code the companion rewrites no input.** `register.ts` puts the foreign-project bootstrap on the prompt in `agent.spawn`, and names the calling subagent to codescout in a file, `<state home>/codescout/agent_calls/<tool_use_id>`. Codex runs `explore-inject.mjs` (`PreToolUse:Agent`) and `principal-stamp.mjs`, which use `updatedInput`.
- **On gpt-6.3-astra `explore-inject` does nothing:** the brief of `spawn_agent` is ciphertext (`gAAAA…`) in the rollout of the parent and of the helper, so no path can be read from it (real runs of 2026-12-24). The scripted model of the recordings sends plain text.
- To read the binary: `LC_ALL=C grep -a -o -b -F '<literal>'` for offsets, then a small Python seek and read. A regex with context runs for more than 90 s.

## Hook CONTENT vs hook REGISTRATION

| What you edit | Live |
|---|---|
| The body of a hook, directory-source marketplace (this machine) | at the next call |
| `hooks.json` (a new event or matcher), same source | after `/reload-plugins` or a restart; `/compact` is not enough (2026-08-27) |
| The mod `register.ts`, same source | after `/reload-plugins` |
| Hooks in a project's `.claude/settings.local.json` | in the running session (2026-06-13) |
| Anything, in Codex or from a git source | after a release |

- The directory source is the main checkout. An edit in a linked worktree is live for nobody.
- A probe with a new registration that writes nothing looks like "the event does not fire". Register the same probe on an event that is known to fire, and require its line first. `/reload-plugins` prints the hook count, a cheap second check.

## Guide ledger of a subagent

codescout notes which guides it has delivered. When it knows the calling agent (`agent_calls`; in Codex the stamp), a subagent has a ledger of its own.

- `agent-guide-snapshot.mjs` (SubagentStart) writes a request that the running server reads: deliver the guides again to a fresh subagent, or, for a `fork`, count them as held.
- `agent-guide-restore.mjs` (SubagentStop) edits the ledger file only when no subagent of the session has a ledger of its own. **The running server never reads that file again**, so the edit helps only the next server (`docs/issues/archive/2026-08-27-guide-ledger-bracket-is-inert-within-its-own-session.md`).
- Before you trust a ledger measurement, check which file the server writes: `ls -lt ~/.local/state/codescout/guide_hints/` against the real session id. A hook run by hand can move the server to another id (memory `development-commands` § Manual Hook Testing).

## Hot view: counts and one instruction, no entry lines (measured 2026-12-26)

The block is the map of the boxes, the open entries counted by collection, and one instruction: search the boxes before your first change. `hotview.py`, 54 runs, sonnet, 6 a cell; full result in its docstring.

- With the instruction 11 of 12 sessions followed a filed ruling and 12 of 12 read a box. With a list of entry titles, 7 of 12 and 4 of 12. The passes are not significantly different at this n; the instruction was never worse, takes a third of the bytes and cost an errand no more.
- **A title in the payload is not obeyed more than no title:** with the whole ruling in the list, 3 of 6 changed the code against it, the same as with the map alone.
- A ledger entry is a tracked file, so a repository-wide grep finds it too. A scratch entry has no such second channel.
- Not measured: an entry that is STALE or due for revisit, many collections, a ruling whose body holds the rule, other models, Codex.
