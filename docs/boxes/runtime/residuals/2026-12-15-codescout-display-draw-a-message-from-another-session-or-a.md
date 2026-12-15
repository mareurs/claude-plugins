---
kind: entry
status: open
title: 'codescout-display: draw a message from another session or a hook as a transcript card'
created: 2026-12-15
entry_kind: residual
log:
- '2026-12-15 open created codescout:690163b3-c049-4969-a294-8cc2c2715fe2'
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
