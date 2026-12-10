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
  - A `--plugin-dir` or CLAUDE_CODE_PLUGIN_DIRS folder: watched in an INTERACTIVE session; measured 2026-11-29 (build 2.1.332) in a fresh interactive session driven through tmux (Haiku, scratch folder, user settings left out with --setting-sources project), with a probe mod that wrote one file per load. Three routes, same result each: `--plugin-dir <folder>`, CLAUDE_CODE_PLUGIN_DIRS=<folder> in the process environment, and CLAUDE_CODE_PLUGIN_DIRS in the env block of a `--settings` file. (1) A save from outside the session reloaded the module within 8 s (debug log: "hooks module <plugin>@inline reloaded in 9 ms; events: session.start"; transcript line "<plugin>: reloaded (1 hook: session.start)"). (2) A save the model made with its Edit tool reloaded it at the END of that turn, not at the edit: the file changed at 4.0 s, the model then ran `sleep 14`, and the load came at 17.8 to 19.0 s, with the turn's end. reference.md says the same (a save during the session's own turn reloads once when the turn ends). A headless `claude -p` loads the folder fresh and does not watch it; SDK and desktop sessions watch only with CLAUDE_CODE_PLUGIN_DIR_WATCH=1 (read, not measured). CLAUDE_CODE_PLUGIN_DIRS comes from the process environment or the env block of a settings file; the user-level settings.json route was not measured (a scratch profile would have to share .credentials.json, and a refreshed token written to the wrong copy could log the profile out). Two prompts a driver must answer: the folder-trust dialog (Down, Enter) and, for the model's edit of a plugin module, "Do you want to make this edit" even in accept-edits mode.
  - Session claude-plugins-b9 reported no reload of a CLAUDE_CODE_PLUGIN_DIRS folder within 12 s of an edit nor after the turn ended. Not reproduced by the three routes above. Untested candidates: the variable added to settings.json after the session started; the folder holds a plugin of the same name as an installed, enabled one (b9 worked on codescout-companion, which is installed in that profile as codescout-companion@sdd-misc-plugins); the edited file was not the module or one it loads.
  - An installed plugin whose marketplace is a folder with a relative `source`: read from that folder; /reload-plugins re-reads it.
  - Every folder the engine loads and watches as a plugin gets an untracked tsconfig.json at its root (one line extending ./.claude-plugin/types/tsconfig.json; its .claude-plugin/types/ folder ignores itself). The codemode sessions are started with CLAUDE_CODE_PLUGIN_DIRS=<repo>/codescout-companion:<repo>/code-status in the process environment (seen with env in a session and in a child process's environ), which is why codescout-companion/tsconfig.json shows in git status, and why those two plugins are loaded twice there: from the folder (@inline) and as installed plugins. Never commit the file: add explicit paths.
- `claude plugin validate <dir>` reads the manifest and module as the engine will; `claude plugin test <dir>` runs `*.test.ts` against the engine.

**Why it matters:** the surface that `code-status` and the companion stand on. Its limits (what validate refuses, what a tier takes away) are the next entries and the `knowledge-log/claude-mod-session-log` entries.
