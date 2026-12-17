---
kind: entry
status: done
title: 'codescout-display: draw a message from another session or a hook as a transcript card'
closed: 2026-12-15
created: 2026-12-15
entry_kind: residual
log:
- '2026-12-15 open created codescout:690163b3-c049-4969-a294-8cc2c2715fe2'
- '2026-12-15 open -> done codescout:17152eae-fd58-4c36-a1f1-d571f74fe5bd'
source: conversation with the operator, 2026-12-15; docs/superpowers/specs/2026-11-24-session-toast-design.md (Not decided here)
status_since: 2026-12-15
topics:
- codescout-display
- session-toast
---

**What is open:** A message that another party sends to a session leaves no mark in the transcript except the engine's own row. `session-toast` shows an 8-second toast for a native peer message and for a session-bridge notice. A text that a Stop hook hands to the model as feedback (for example the answer of a supervisor tool that lives outside this repository) is read by neither. The operator wants such messages drawn as a card by `codescout-display`, and not as a toast.

**Decision (operator, 2026-12-15):** approach 1: put the card in `codescout-display`, not in `session-toast` and not in a new mod. Reason: one mod then draws every card in the codescout style. This repository must not learn the name of any one sender: the card takes the sender from `e.props.from?.name` and from the first line of the text.

**Shape:**
- A new `on('ui.render', { component: 'UserMessage' })` handler in `codescout-display/hooks/register.tsx`, next to the `AssistantMessage` and `ToolUse` handlers. It reuses the frame and header of `cards.ts`.
- It draws only a row whose `origin.kind` is not `composer`. The person's own prompt keeps the engine's row.
- A rewrite of `text` changes the drawing only: the stored message and the text the model reads stay as they were (`UserMessage` in `types/claude-code/index.d.ts`). This keeps the anti-goal of `docs/superpowers/specs/2026-11-24-session-toast-design.md`.
- A handler that throws falls to `.catch(($, e, next) => next(e))`, as in `session-toast`. Control characters and escape sequences are removed from the text before it is drawn.
- The card must not look like the person's prompt: the sender's words are not the person's.

**Not measured, and the first step (probe `scripts/mod-probe`):**
1. Which component draws a Stop hook's feedback. `PromptOrigin` has no `hook` kind; the row may be a `UserMessage` with `origin.kind` `unclassified`, or another component. The wake probe (`docs/boxes/knowledge/codemode/files/2026-11-30-a-direct-message-wakes-an-idle-session-two-ways-the-session/wake-probe.md`) shows the TUI prints a `Stop hook feedback` line for an exit 2, and says nothing of the component.
2. Whether `ui.render` runs for a user-tier mod in a Team profile. Bug `2026-11-28-hint-echo-and-session-toast-do-nothing-in-a-team` lists `classic.*`, `prompt.compose` and `prompt.attachment` as bypassed there, and does not list `ui.render`.

**Open question:** what happens to `session-toast` once the card exists: keep both, or retire it. The operator said "scoatem toast-ul" and did not say which toast. Ask before you delete anything.

**Done when:** in a session started with `claude --plugin-dir codescout-display`, a native peer message, a session-bridge notice and a Stop hook feedback text each show as a card with a sender header, and the two unmeasured points above are written in this entry with the Claude Code build. Tests: pure card tests for the new view, and mounted tests that show the model-visible text unchanged and a throwing handler falling through.

**Decision (operator, 2026-12-15, later):** `session-toast` is retired once the card exists. Nothing is deleted before the card draws the three kinds.

**Measured 2026-12-15, Claude Code 2.1.347, profile kat, interactive TUI in tmux (probe: a mod with a `ui.render` logger on 13 components, a Stop hook that exits 2 once with text on stderr):**
- Point 2: `ui.render` runs for a user-tier mod loaded with `--plugin-dir` in this profile (`UserMessage`, `AssistantMessage`, `TurnDuration`, `PromptHint`, `AbovePrompt`, `SessionMode` were logged). Whether the profile is a Team one is not known; the bug entry for Team profiles stays open.
- Point 1: the Stop hook feedback is drawn by none of `UserMessage`, `InfoNotice`, `CommandOutput`, `AssistantMessage`, `ToolGroup`, `ToolProgress`, `ToolResult`, `TurnDuration`, `SessionMode`, `PromptHint`, `AbovePrompt`, `AgentRow`. Two runs, same result. The TUI printed it as the engine's own block (`Ran N stop hooks`, then `Stop hook reported a problem` and the text), and the model read it as hook feedback. So `ui.render` has no hook to draw it, and the plan "handler on `UserMessage` with `origin.kind` not `composer`" does not reach a Stop hook feedback.
- Not measured: a native peer message and a session-bridge notice (do they reach `UserMessage` with `from` set?).

**Consequence:** the card for a Stop hook feedback needs another route. Candidates, none tested: the `Stop` hook output (`classic.Stop`) calling `$.ui.toast`, `$.ui.notice` or `$.ui.log`; or a pane or `AbovePrompt` fed by that event. The operator chooses, because "a card, not a toast" excludes `$.ui.toast`.

Probe files (not in the repository): `render-probe/` and `render-out/` in the session scratchpad.

**Measured 2026-12-15, second probe (same build and profile): a Stop hook feedback as a card works through `classic.Stop` and `AbovePrompt`.**
- `classic.Stop` reaches a user-tier mod. `next(e)` answers `{ block: string }` for an exit 2. The string is `[<command>]: <stderr>` plus `\n\nThis hook comes from the <plugin> plugin.` for a plugin hook; the engine's own format, so a mod must strip the prefix and the tail and must not fail when they are absent.
- The mod stores `{ from, text }` in an `atom` (`update` in `classic.Stop`, `read` in the handler), and an `on('ui.render', { component: 'AbovePrompt' })` handler draws a `Box` with `borderStyle="round"`, a bold header line and up to six body lines. The band showed it under the last answer and above the prompt, with the engine's `[-]` collapse mark. A `prompt.submit` hook clears the atom.
- The header comes from the text before the first colon (`operator (probe-sender)`), with no sender name in this repository.
- The engine's own `Ran N stop hooks` block stays in the transcript. A mod cannot hide it (no component draws it).
- Limits: the card lives in the band, not in the transcript, so it is gone after the next prompt and is not in a scroll-back; one card at a time.
- Probe source: `render-probe/hooks/register.tsx` in the session scratchpad (about 50 lines).

## Closed

Commits 449af716 (the card in codescout-display: peer message in the transcript, bridge notice and Stop hook feedback in the band above the prompt) and 0ce4d9ad (session-toast retired). Both measured live in a TUI on Claude Code 2.1.347, profile kat; 195 plugin tests pass. The two unmeasured points are in the entry: ui.render runs for a user-tier mod in kat (Team status not known); a Stop hook feedback reaches no ui.render component, so it draws in the band through classic.Stop. What is left is filed in a new residual: release and profile cleanup.
