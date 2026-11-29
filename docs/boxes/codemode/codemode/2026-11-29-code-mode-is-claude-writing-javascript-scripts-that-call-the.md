---
kind: entry
status: open
title: Code Mode is Claude writing JavaScript scripts that call the tools through a REPL tool; this profile turns it on from settings.json env
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
source: claude binary 2.1.332 (changelog text, variable name); bundled plugin-authoring types file
status_since: 2026-11-29
topics:
- code-mode
- repl
---

**What:** Code Mode is a mode of Claude Code, named "Code Mode (experimental)" in the binary and switched by the variable `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE`. In it Claude writes JavaScript scripts that call the tools (a `REPL` tool; the changelog names `write()`, `edit()`, `log`, `preview`, `sleep`). A script can run in the background, outlive its turn, and is stopped at ten minutes.

**Checked by:** build 2.1.332 (the version the bundled skill folder carries).
- The variable name and the label "Code Mode (experimental)" sit side by side in the `claude` binary (a python search, one offset).
- The changelog text in the same binary says: a script can outlive its turn; a PreToolUse hook fires for each tool call a script makes, and one that errors no longer refuses it unless the hook sets `"onFailure": "block"`; UserPromptSubmit hooks do not run on a script's output (redact it with a PostToolUse hook and `updatedToolOutput`); an administrator can keep it off in managed settings; a mod that hooks tool calls no longer keeps it from starting.
- `types/claude-code.d.ts` of the bundled plugin-authoring skill: "Under Code Mode's opt-in" a `tool.call` hook hears each call a script makes, only a matcher that spells `REPL` hears the model's own call, and `tool.list` cannot remove the mode's own tools (lines 3996-4006, 5312-5320, 19148-19156).
- In this profile the variable comes from `~/.claude-codemode/settings.json`, block `env` (file read). `/proc/<pid>/environ` of the session holds only `CLAUDE_CONFIG_DIR`.

**Why it matters:** the word "code mode" in this repository names a profile, and the profile may or may not run the mode this entry describes. See the open question beside it.
