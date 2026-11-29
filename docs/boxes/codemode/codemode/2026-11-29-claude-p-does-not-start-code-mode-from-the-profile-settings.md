---
kind: entry
status: open
title: 'claude -p does not start Code Mode from the profile settings: the variable must be in the env block of --settings'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude -p run with --debug-file, 2026-11-30, build 2.1.332
status_since: 2026-11-29
topics:
- code-mode
- repl
- headless
---

**What:** A headless run, `claude -p` (and an Agent SDK app), does not start Code Mode from the variable in the profile's `settings.json`. It prints this warning and starts with the ordinary tools: "Code Mode (experimental) isn't available: claude -p and Agent SDK apps get it only when CLAUDE_CODE_EXPERIMENTAL_CODE_MODE is in the env block of --settings (the SDK's settings option). Starting with the ordinary tools."

**Checked by:** run on 2026-11-30, build 2.1.332, profile ~/.claude-codemode (`CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` in its settings.json `env`): `claude -p "Reply with the word ok." --model haiku --max-budget-usd 0.2 --debug-file <file>`. The warning is on stderr, the reply was "ok". The debug log shows the variable read from the settings env block ("settingsEnv keys: CLAUDE_CODE_EXPERIMENTAL_CODE_MODE") and no later Code Mode line, so the mode was not started.

**Why it matters:** a probe or test that runs a script through `claude -p` needs `--settings '{"env":{"CLAUDE_CODE_EXPERIMENTAL_CODE_MODE":"1"}}'`; the profile setting is not enough. This is the headless path only: it does not say why the first interactive session of this profile had no `REPL` (see the closed question).
