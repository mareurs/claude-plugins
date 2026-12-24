---
kind: entry
status: open
title: A PostToolUse hook on REPL redacts what Claude reads, not the nested result in the output stream; a copy with missing fields was withheld
created: 2026-12-24
entry_kind: fact
log:
- '2026-12-24 open created codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
source: two claude -p runs with Haiku, 2026-12-24, build 2.1.358
status_since: 2026-12-24
topics:
- code-mode
- repl
- hooks
---

**What:** a `PostToolUse` hook that matches `REPL` and returns `updatedToolOutput` changes what the model reads from a script.

- **Right shape** (the whole `tool_response` returned, with the marker replaced in every string): the model read `REDACTED` and said so.
- **The nested call is not redacted in the stream.** In `--output-format stream-json` the result of the nested `cat` (id `toolu_cc_…`) still held the marker. The model did not read it there, but a program that consumes the stream does.
- **Broken shape** (only `result`, without `code`, `stdout` and `stderr`): the output was withheld. The model reported a message that the output cannot be shown, on three scripts in a row, and never gave the marker. The docs warn that a broken shape can give Claude the unredacted output; this form of it did not.

**Checked by:** two `claude -p` runs with Haiku on 2.1.358, 2026-12-24, one per shape, with `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` and the hook in `--settings`, a file that holds `marker-7431`, and the prompt to read it once and reply with its content. n=1 per shape. Docs: https://code.claude.com/docs/en/code-mode, "Check code output with a hook".

**Not tested:** other broken shapes (a field of the wrong type), `error`, images and PDFs, `uncutOutputNote`, background scripts, an interactive session, and what the saved transcript holds.

**Why it matters:** redaction on `REPL` protects the model's context, not a log or an app that reads the stream. Return the full shape: a partial one costs the script's output and made the model retry twice.
