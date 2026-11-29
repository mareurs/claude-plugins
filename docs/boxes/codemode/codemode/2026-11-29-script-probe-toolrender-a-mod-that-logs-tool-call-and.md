---
kind: entry
status: open
title: 'Script: probe-toolrender, a mod that logs tool.call and ToolUse renders, and its timeline'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** probe-toolrender, the mod that measured how nested ToolUse rows behave in Code Mode (build 2.1.332, 2026-11-29). Files attached: register.ts (v5), hooks.json, plugin.json, timeline.sh.

**Use:** copy the three mod files to <profile>/dev-mods/<session>/probe-toolrender/ (register.ts and hooks.json under hooks/, plugin.json under .claude-plugin/); mkdir <profile>/probe-out first. The mod loads when the turn ends. It writes one JSON file per event to <profile>/probe-out/ (the path in register.ts is the codemode profile, edit DIR for another): tool.call, session.start, render.ToolUse (running, output set, isErrored, isInterrupted, onScreen) and tree.ToolUse (the tree that next(e) returned, whether it holds the card glyph, the output shape). timeline.sh prints the nested calls in time order.

**Rules it learned:** one file per event, no module variable (a fresh module instance resets it), and no \u escape in the REPL code that writes it (the auto-mode check refuses it; use String.fromCodePoint). It does not run for a row that a mod above it answers, so its silence on a row means a layer above answered. claude plugin validate warns about README, license and icon only.
