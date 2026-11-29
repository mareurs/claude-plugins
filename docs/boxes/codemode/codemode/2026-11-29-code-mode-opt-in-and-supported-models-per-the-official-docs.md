---
kind: entry
status: open
title: 'Code Mode opt-in and supported models per the official docs snippet: the env var, and Opus 5.5, Sonnet 5.5, Haiku 5.5'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: researcher report 2026-11-29 (Haiku subagent); code.claude.com/docs/en/code-mode snippet
status_since: 2026-11-29
topics:
- code-mode
- repl
---

**What:** The official page https://code.claude.com/docs/en/code-mode says Code Mode is opted into with the variable `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE="1"`, set on the command line or in the `env` block of settings, and lists the models Claude Opus 5.5, Claude Sonnet 5.5 and Claude Haiku 5.5. The researcher's report also names Fable 5.2, but the official snippet is cut before that entry, so it is not confirmed.

**Checked by:** a researcher MCP report (mode report, 2 calls) read by a Haiku subagent on 2026-11-29; only a truncated snippet of the official page was visible. Saved report: /home/marius/.local/share/researcher/2026-11-29T22-37-15-claude-code-code-mode-experimental-repl.md. It agrees with this profile: the variable sits in settings.json `env`, and the session on Sonnet 5.5 has a `REPL` tool.

**Why it matters:** the model list does not explain the earlier missing `REPL` on Sonnet 5.5, so that case was a startup effect or something else, not a model exclusion (see the open question about the opt-in).
