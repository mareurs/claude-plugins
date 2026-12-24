---
kind: entry
status: open
title: A PostToolUse hook on REPL redacts what Claude reads, but lets the real text through when it fails, and the stream and transcript keep it
created: 2026-12-24
entry_kind: fact
log:
- '2026-12-24 open created codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
- '2026-12-24 edited:source codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
- '2026-12-24 edited:title codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
source: claude -p runs with Haiku, 2026-12-24, build 2.1.358
status_since: 2026-12-24
topics:
- code-mode
- repl
- hooks
---

**What:** a `PostToolUse` hook that matches `REPL` and returns `updatedToolOutput` changes what the model reads from a script. It does not hide the text from anything else, and it lets the text through when it fails.

| Case | Runs | What the model read |
|---|---|---|
| Full copy of `tool_response`, marker replaced in every string | 2 | `REDACTED` |
| The script throws; `error` redacted | 2 | `REDACTED` |
| Output over 30,000 characters, then the uncut file read by a second script | 2 | `REDACTED` (the hook ran on the second script too) |
| Copy with only `result` | 1 | nothing: a message that the output cannot be shown |
| Full copy, `stdout` a number | 2 | nothing: the same message |
| The hook exits 1 | 2 | **the real text** |
| The hook exits 1, with `onFailure: "block"` | 2 | **the real text**, with a hook error beside it |

**Where the real text stays, even with a correct hook:**

- the nested call's result in `--output-format stream-json` (id `toolu_cc_…`);
- the saved transcript, in the nested call's row (`toolUseResult.stdout`, `hostContent`);
- the file of the uncut output, `<profile>/projects/<project>/<session>/tool-results/uncut-….txt`. `uncutOutputNote` gives the model its path.

**Checked by:** `claude -p` runs with Haiku on 2.1.358, 2026-12-24, with `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` and the hook in `--settings`, on files that hold `marker-7431`. Docs: https://code.claude.com/docs/en/code-mode, "Check code output with a hook"; https://code.claude.com/docs/en/hooks, "Block the action when a hook fails". The docs warn that a broken shape can give Claude the unredacted output; the two shapes tried here did not.

**Not tested:** images and PDFs, background scripts, an interactive session.

**Why it matters:** `PostToolUse` comes after the script has run, so `onFailure: "block"` has nothing left to block. To keep a secret from the model, stop the read before it runs; which guards held is in [[2026-12-24-keep-a-file-from-a-code-mode-script-pretooluse-with]], with the hook that times out and redaction on the nested tool. Use redaction on `REPL` as a second layer, have the script catch its own errors and always print the full shape.
