---
kind: entry
status: open
title: 'codescout-display: for a nested call p.output is not a block array, so the card falls back to the engine row'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Measured with probe v4 (build 2.1.332, 2026-11-29). For a nested codescout call the display hook's tree is a card (a Box with a round border, card=true, 330 to 430 bytes) while the call runs or is done with output undefined, which is the pending frame. Once p.output is set, the tree is {"type":"engine","ref":1}, i.e. the hook returned next(e) and the engine draws its generic row. That second state is the "reset" the person sees: the card drawn nicely is the pending frame, and the redraw with the result replaces it.

**Cause, read in code, not yet measured:** register.tsx:353 returns next(e) when buildCard returns undefined, and cards.ts:21 replyOf returns undefined unless the output is an array of text blocks ([{type:'text', text}, ...]). The probe logged typeof output: 'string' for memory and grep and 'object' for run_command, so for memory and grep the card cannot be built. For a nested call the stored output is the script-side value of the call, not the MCP content blocks the model's own calls store.

**Settle it:** v5 of the probe logs the output shape (outShape field); rerun a small batch and read it. Then the fix is in cards.ts replyOf: accept a string, and an object that holds the reply, as well as the block array. Test it in codescout-display/tests/cards.test.ts with the shapes measured.

**Why it matters:** this is the cause of "sometimes yes, sometimes no" for codescout-display in Code Mode, and it holds for every mod that reads a tool result in ToolUse.
