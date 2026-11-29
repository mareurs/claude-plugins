---
kind: entry
status: done
title: Does this session run Code Mode proper (a REPL tool), and does the mods API need the variable at all?
closed: 2026-11-29
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
- '2026-11-29 open -> done codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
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
- Seen (2026-11-29, later): the profile is "on" in config. `~/.claude-codemode/settings.json` has the variable and `~/.claude-codemode/.claude.json` has `codeModeCaveatsAcceptedV1` and `codeModeAutoModeCaveatAcceptedV1`, both true. Yet this session (model Sonnet 5.5, permission mode auto) has no `REPL` and calls tools one by one.
- Seen in the 2.1.332 binary, names only, no logic read: `codeModeRouted`, `codeModeModelNotices`, `claudeCodeModelSettings`, `settleCodeModeOptInAtStartup`, and a call `withdrawHeadlessCodeModeOptInForModel()` made after the model is resolved (headless path). The variable names `..._CODE_MODE_RESTART` and `..._RESTARTED_FROM` and a changelog line about Claude Code "restarting itself at startup ... when turning on Code Mode" say the opt-in is settled at startup and may restart the CLI. The process environment of this session holds none of these variables. So two readings stand, neither verified: the opt-in is settled per model (Sonnet 5.5 may be withdrawn), or it is settled once at startup and this session started before it took.
- Settle it: (0) start a fresh session of this profile and switch with `/model` to another model, then list the tools for `REPL`; (1) in a classic profile run `claude --debug` and read the mod load lines for `codescout-companion`; (2) in the code-mode profile write a mod that logs the names `$.tool.list` returns at `session.start` and look for `REPL`; (3) the changelog of 2.1.332 says a mod that lists only some tools used to keep Code Mode off: check whether the companion mod's `tool.describe` pin does that here.

**Why it matters:** until it is settled, "code mode" in this repository means "the profile with the variable", and nothing in it may be read as a property of the scripted mode. The user-visible differences found so far (`code-status`, `ui.render`) belong to the mods API.

## Closed

Answered 2026-11-29/30, session claude-plugins (profile ~/.claude-codemode, Sonnet 5.5, build 2.1.332, CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 from settings.json env).
- Code Mode proper runs here: after a restart the session ran scripts through a REPL tool, and its nested calls raised tool.call hooks with tool_use_id repl_<uuid> (see the entry on repl_ ids).
- The tool list cannot show it: tools.list() inside a script does not name REPL (see that entry).
- The official docs snippet lists Opus 5.5, Sonnet 5.5 and Haiku 5.5, so the model is not what withheld REPL earlier (see the entry on the opt-in and models).
- The mods API (modules in hooks.json) loads in this profile with the variable set; it was not tested without it.
Not settled: why the first session had no REPL. Two readings stand, unverified: the opt-in is settled at startup and that session started before it took, or it is settled per model. claude --debug was not run.
