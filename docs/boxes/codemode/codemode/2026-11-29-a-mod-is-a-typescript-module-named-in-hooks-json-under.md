---
kind: entry
status: open
title: 'A mod is a TypeScript module named in hooks.json under modules: on(event, matcher, hook) with a $ engine interface, loaded in tiers'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
source: bundled plugin-authoring reference.md lines 1-131 and types/claude-code.d.ts, build 2.1.332; used in code-status and codescout-companion
status_since: 2026-11-29
topics:
- mods
- api
- tiers
---

**What:** A plugin of function hooks has `.claude-plugin/plugin.json` and one module that `hooks/hooks.json` names under `modules` (one path). The module exports `register(on, options)`; `on(event, matcher?, hook)` adds a hook of shape `($, e, next)`. `$` is the engine interface (display, model, session, prompt, tools, filesystem, store, clock, network, commands, settings); `next(e)` runs the plugins beneath and then the engine. The module has no DOM and no Node. Events cover tool calls (`tool.call`, `tool.check`, `tool.run`, `tool.list`), the prompt, the system prompt (`prompt.compose`), what is drawn (`ui.render`: `StatusLine`, `AbovePrompt`, `Pane`, `ToolUse`, `ContextMenu` and others), the turn and session lifecycle, `session.append`, and each settings-hook event as `classic.<Event>`. A hook that fails is skipped unless its registration has a `.catch`. State lives in `$.state` atoms, never in a module variable (a hot reload loses those).

**Checked by:** read in build 2.1.332: `reference.md` (the long form) and `types/claude-code.d.ts` of the bundled `plugin-authoring` skill, 29,574 lines, header and the passages cited by line. Exercised here: `code-status` (a `StatusLine` render hook over atoms) and `codescout-companion` (`tool.call` guards).
- Tiers: a mod loads as `user`, `prepend`, `append`, `builtin` or managed. A plugin above a mod can answer or skip its hook; the debug log (`claude --debug`) says `<plugin>: <event> bypassed by <plugin> (tier <tier>); beneath runs`.
- Loop: a folder under the session's mods folder or `--plugin-dir` hot-reloads at the end of the turn; an installed plugin whose marketplace is a folder with a relative `source` is read from that folder, and `/reload-plugins` re-reads it. `claude plugin validate <dir>` reads the manifest and module as the engine will; `claude plugin test <dir>` runs `*.test.ts` against the engine.

**Why it matters:** the surface that `code-status` and the companion stand on. Its limits (what validate refuses, what a tier takes away) are the next entries and the `claude-mod/scratchpad` entries.
