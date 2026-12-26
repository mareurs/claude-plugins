---
kind: entry
status: done
title: 'Operator decides: keep only the hook hints that report state, delete the ones that advise a tool'
closed: 2026-12-26
created: 2026-12-26
entry_kind: residual
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-26 open -> done codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
---

Proposal of an Opus subagent (2026-12-26, passover-delegated-hints-skill-evals-start-blocks item 1), in ADR form. Nothing is deleted. `CH` = `buddy/scripts/cs_heuristics.py`.

**Decision (proposed).** Keep a hook hint only when it reports something the hook saw that the tool result does not say. Delete the hints that advise another tool or skill. Endorse none as a class. This amends the operator's "keep `[cs-hint]` in Claude Code" and the Codex line of 2026-11-28 (`docs/superpowers/specs/2026-11-28-tool-call-mods-design.md:24`): Codex runs the same heuristics.

**Context.** The reason for the earlier decision is recorded nowhere in the two repositories (`git log --all -S` and `--grep`, both box trees). Oldest trace: codescout 19c459c11 (2026-11-10), cited in codescout `docs/boxes/knowledge/reference/which-cs-hint-classes-could-the-codescout-server-deliver.md`. The nearest text, `docs/superpowers/specs/2026-11-09-cs-hint-codex-bundle-design.md:31`, speaks of which plugin delivers hints.

Counts are a pass over the local transcripts, with no control arm.

| Class | Where | Evidence | Verdict |
|---|---|---|---|
| structural edit | CH:52-80 | 956 deliveries. The next edit was `edit_code` in 14% (119 of 841) after a hint and in 13% (1,357 of 10,593) after an edit with no hint. The text claims "LSP range corruption", but codescout applies such an edit and refuses only a new parse error | delete |
| native Bash on source | CH:163-189 | 259; the next call was Bash again in 244 | delete |
| grep for concept | CH:217-270 | 193; followed in 0 | delete |
| forgot restore | CH:126-160 | 17, all to subagents, now silenced; needs a log write on every codescout call | delete (weakest case) |
| pre-task-hint | `codescout-companion/hooks/core/agent-hooks.mjs:20` | 313; the skill was loaded within 3 calls in 0; the mod adds the text after the call (`register.ts:465`) | delete |
| pre-edit-hint | `core/edit-guards.mjs:541` | 251; followed in 0; says "before this edit" and arrives after it | delete |
| suspicious zero | `core/post-tool.mjs:178` | 15; another search next in 13 | keep |
| uncommitted changes | `core/edit-guards.mjs:417` | 136; git inspected within 3 calls in 72 | keep |
| "Switch immediately to the suggested tool" | `buddy/data/gates.md:16-18` | wrong hints were followed 12 and 16 of 25 times once endorsed (eval of 2026-11-04) | delete the section |

**Alternatives.** Change nothing: about 2,000 deliveries with no visible effect, one with a false reason. Reword by the measured form: that form worked at session start and with the first prompt; after a call, advice was followed 1 of 11 and 3 of 10. No hints at all: loses the two that report state.

**Consequences.** `cs_heuristics.py`, `cs_tool_log.py` and their switch go; Codex and OpenCode lose the same hints; an agent that misuses `edit_file` or Bash gets no reminder after the call; case-04 of `eval/fixtures/buddy-runtime-protocols/suite.yaml` rewards obeying a hint and must change; a new ADR is written, since none exists.

**Process per call (separate decision).** buddy's PostToolUse hook has no matcher and starts Node, then Python: 166 ms (median of 10, loaded host; an earlier note said 260). A matcher `Skill|Bash|Edit|Write|NotebookEdit|mcp__codescout__run_command` keeps the test, commit and skill signals and skips 31% of the calls, but `tool_call_count` shrinks, which shifts two moods. After the deletions the hook feeds only the moods: ask first whether they earn it.

**Revisit when** a controlled run shows that an advice hint changes behaviour and is right; damage by `edit_file` on definitions rises; or the mod API can deliver context before a call.

**Confidence.** High: pre-task, pre-edit, grep, gates. Medium-high: structural, Bash. Medium: forgot restore, the matcher.

**Not checked.** Codex and OpenCode deliveries; other models separately; whether the two kept hints caused the next call; the matcher in a live session.

## Closed

The operator accepted the proposal on 2026-12-26. Decision: `runtime/runtime/2026-12-26-keep-only-the-hook-hints-that-report-state`. Code: `98ed623b`, tests `52bcaefb` and `8937c524`; the full suite passed on `8937c524`. Not pushed, no plugin release yet. The matcher of buddy's PostToolUse hook (process per call) is not decided; it stays in `2026-12-26-sweep-2026-12-26-buddy-texts-that-are-not-measured-or-cost`.
