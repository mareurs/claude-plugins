---
kind: entry
status: open
title: 'Nested ToolUse rows re-render after the REPL ends: onScreen absent, then a viewport window'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Timeline of the nested ToolUse renders (probe v3, build 2.1.332, 2026-11-29). Per nested call: tool.call, two renders running with no output, one or two renders done with output undefined (the display draws its pending frame for those), then renders done with output set. When the REPL script ends, every earlier nested row renders again: first onScreen absent, then onScreen set to its viewport window ({first,last,of}), and rows scrolled out get null. So a finished card is re-rendered by the engine after the turn.

**Person's observation:** the cards are drawn nicely, then a redraw resets them (same day, this session).

**Not known:** what the display hook returns at the redraw. v4 of the probe logs the tree that next(e) returns (card or generic row, and its length) to tell a card from a reset.

**Data:** rerun jq -s over ~/.claude-codemode/probe-out/*.json.
