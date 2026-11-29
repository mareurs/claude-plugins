---
kind: entry
status: open
title: Does this session run Code Mode proper (a REPL tool), and does the mods API need the variable at all?
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
source: this session tool list; profile settings.json files; codescout-companion hooks.json
status_since: 2026-11-29
topics:
- code-mode
- repl
- mods
---

**What:** The profile `~/.claude-codemode` sets `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1`, yet the tool list of this session holds ordinary function tools and no `REPL`. Two things are not known: whether Code Mode proper (Claude writing scripts) is on for this model and session, and whether the mods API (`modules` in `hooks.json`) needs the variable.

**Checked by:** (a question: the check that would settle it follows)
- Seen: the tool list of session `claude-plugins-d2` has no `REPL` and Claude calls tools one by one. `~/.claude-codemode/settings.json` has the variable; `~/.claude` and `~/.claude-stef` have none.
- Seen: `codescout-companion` ships `hooks/hooks.json` with `"modules": ["./register.ts"]`, and it is enabled in `~/.claude` and `~/.claude-stef` as well as in the code-mode profile. `CLAUDE.md` says its tool hooks run as that mod in Claude Code. That suggests mods load without the variable. It was not observed today that the module loaded in a classic profile.
- Settle it: (1) in a classic profile run `claude --debug` and read the mod load lines for `codescout-companion`; (2) in the code-mode profile write a mod that logs the names `$.tool.list` returns at `session.start` and look for `REPL`; (3) the changelog of 2.1.332 says a mod that lists only some tools used to keep Code Mode off: check whether the companion mod's `tool.describe` pin does that here.

**Why it matters:** until it is settled, "code mode" in this repository means "the profile with the variable", and nothing in it may be read as a property of the scripted mode. The user-visible differences found so far (`code-status`, `ui.render`) belong to the mods API.
