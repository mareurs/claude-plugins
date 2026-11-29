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
- Loop, corrected 2026-11-29 (build 2.1.332). Three kinds of folder, three behaviours:
  - The session's mods folder (dev-mods/<session>/<mod>/): an edit reloads when the turn that made it ends. Measured here: every edit of probe-toolrender and of codescout-display-dev took effect at the end of its turn.
  - A `--plugin-dir` or CLAUDE_CODE_PLUGIN_DIRS folder: per reference.md (lines 42 to 50 and 121 to 122) it is watched in an interactive session: a save the model makes during its turn reloads once when the turn ends (or sooner when a tool the plugin registered is about to run); a save from anywhere else reloads after a quiet period; a save that leaves a loaded file's text unchanged reloads nothing. A `claude -p` run loads it fresh and does not watch it; an SDK or desktop session watches it only with CLAUDE_CODE_PLUGIN_DIR_WATCH=1. CLAUDE_CODE_PLUGIN_DIRS is read from the process environment or the env block of the user-level settings.json, never a project's. NOT reproduced: session claude-plugins-b9 saw no reload of a CLAUDE_CODE_PLUGIN_DIRS folder 12 s after an edit nor after the turn ended, with the variable set in ~/.claude-codemode/settings.json. Unexplained; candidates, none tested: the variable was added after the session started, the edited file was not the module or a file it loads, the session was not interactive. Settle it in a freshly started interactive session (set the variable before launch, edit the module, look for the reload line in the transcript or the debug log).
  - An installed plugin whose marketplace is a folder with a relative `source`: read from that folder; /reload-plugins re-reads it.
  - Every folder the engine loads as a plugin gets an untracked tsconfig.json at its root (seen: codescout-companion/tsconfig.json, one line extending ./.claude-plugin/types/tsconfig.json); its .claude-plugin/types/ folder ignores itself. Never commit it: add explicit paths.
- `claude plugin validate <dir>` reads the manifest and module as the engine will; `claude plugin test <dir>` runs `*.test.ts` against the engine.

**Why it matters:** the surface that `code-status` and the companion stand on. Its limits (what validate refuses, what a tier takes away) are the next entries and the `claude-mod/scratchpad` entries.
