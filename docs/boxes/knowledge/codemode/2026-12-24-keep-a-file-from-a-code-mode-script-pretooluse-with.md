---
kind: entry
status: open
title: 'Keep a file from a Code Mode script: PreToolUse with onFailure block held on every route; a Read deny rule let python through; redact on the nested tool, not on REPL'
created: 2026-12-24
entry_kind: fact
log:
- '2026-12-24 open created codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
source: claude -p runs with Haiku, 2026-12-24, build 2.1.358
status_since: 2026-12-24
topics:
- code-mode
- repl
- hooks
- permissions
---

**What:** how four ways of guarding one file held against four ways a script can read it: `file().text()` (native Read), `cat` in `$`, `python3 -c "print(open(…).read())"` in `$`, and `tools.Grep`. Two runs per guard, both runs alike.

| Guard | file() | cat | python | Grep |
|---|---|---|---|---|
| `deny: ["Read(./notes.txt)"]` | refused | refused | **real text** | no matches, no error |
| `PreToolUse` on `Read\|Bash\|Grep\|Glob` that crashes, `onFailure: "block"` | refused | refused | refused | refused |
| The same hook without `onFailure` | **real text** | **real text** | **real text** | **real text** |
| `PostToolUse` on `Read\|Bash\|Grep\|Glob` that redacts | `REDACTED` | `REDACTED` | `REDACTED` | `REDACTED` |

- **Redaction on the nested tool goes deeper than on `REPL`.** The script itself gets the redacted value, and so do the `stream-json` output and the saved transcript (one saved run, no copy of the real text in it). A hook on `REPL` leaves the real text in both: [[2026-12-24-a-posttooluse-hook-on-repl-redacts-what-claude-reads-not-the]].
- **A denied Grep is silent.** It answers "No matches found", so a script reads a denied file as a file without a match.
- **A `PostToolUse` hook on `REPL` that times out** lets the real text through, with `onFailure: "block"` too, as a crash does (2 runs).

**Checked by:** `claude -p` with Haiku on 2.1.358, 2026-12-24, permission mode `bypassPermissions`, `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` and the guard in `--settings`, a file that holds `marker-7431`, one prompt that names the four routes. The blocking hook only crashed; a hook that decides by path was not tried.

**Not tested:** MCP tools (codescout `read_file` and `run_command` read files too and need their own matcher), the sandbox, a crash of the nested `PostToolUse` hook, an interactive session, background scripts.

**Why it matters:** to keep a file from the model, a `Read` rule is not enough where Bash is allowed. Use a `PreToolUse` hook with `onFailure: "block"` on every tool that can read, or the sandbox for what shell commands can open (docs: https://code.claude.com/docs/en/permissions, limits of Bash rules).
