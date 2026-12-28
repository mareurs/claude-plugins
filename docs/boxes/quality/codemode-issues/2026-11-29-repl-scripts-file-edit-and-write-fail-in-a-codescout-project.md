---
kind: entry
status: fixed
title: 'REPL scripts: file(), edit() and write() fail in a codescout project (Read answers an outline, Write and Edit are sandbox-only)'
closed: 2026-12-28
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-28 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-28
---

**Problem.** In a codescout project the three file helpers of a Code Mode REPL script do not work: `file(path).text()` returns a codescout outline or a text with a stray newline, `edit()` fails, `write()` is refused. A script has no way to read or change a file except by calling `tools.mcp__codescout__read_file / edit_file / create_file` itself. The user wants them to work, even if the redirect contract of Read, Write and Edit is rewritten for scripts.

**Evidence (all measured 2026-11-29, build 2.1.332, profile ~/.claude-codemode, session claude-plugins):**
1. Read of a source file with no range: codescout read_file answers "1141 lines\n  … showing 0 of 1141 — Outline only — no file content included." for codescout-companion/tests/companion-mod.test.ts. The Read redirect (codescout-companion/hooks/register.ts, the `Read -> codescout read_file` hook) returns that text as the file content. A 695-line register.ts came back as "[188 of 695 lines shown]" plus a buffer id.
2. `edit(path, old, new)` of the REPL first reads the file through Read. It saw the outline, so it threw "text not found ... the file is untouched" for a string that is in the file.
3. Small non-source file: the reply starts "24 lines\n\n{". The non-ranged regex `/^(\d+) lines?\n/` strips one newline, so `file(p).text()` was 522 characters for a 521-byte file (leading "\n"). The ranged regex already takes `\n\n?`.
4. Write and Edit are answered by the redirect only inside `redirect-probe-sandbox/` (`SANDBOX_RE`, register.ts). Elsewhere the guard denies: "codescout's edit_code is the safer path". So `edit()` and `write()` of a script are refused for every real file.
5. A REPL call is recognised by `tool_use_id` starting with `repl_` (model calls: `toolu_`). Measured in box entry "Calls nested in a REPL script raise tool.call and ToolUse renders with repl_ ids".

**Done already (Bash, same pattern):** commits 4c961637 (every Bash command goes to run_command) and 74030e9c (a repl_ call gets the raw stdout; a buffered reply keeps the envelope). Bash exit code and stderr cannot reach `$`: the Bash output schema has no exit code and only the engine sets isError; the hook can only deny.

**Proposed change (register.ts, one helper `fromRepl(e)` shared with the Bash hook):**
- Read, for a repl_ call, after the same gate and exemptReason checks: answer with `$.fs.read(path)`, the exact bytes. With offset or limit slice the lines (offset 1-based). result.file = {filePath, content, numLines, startLine, totalLines}. If the read throws, `next(e)`. No codescout call.
- Read, for every call: fix the header regex so the blank line after "N lines" is stripped in the unranged case too (`^(\d+) lines?\n\n`, else the old one).
- Write and Edit: answer when `SANDBOX_RE` matches OR the call is from a repl_ script, through create_file and edit_file as today. For a repl_ call, a codescout error text (for example "old_string not found") is returned as `{ deny: text }` so the script reads the real reason; a `pending_ack` still goes on to the guard.
- A model's own Read, Write and Edit stay as they are.

**Tests first (codescout-companion/tests/companion-mod.test.ts, run with bash tests/test-companion-mod.sh):** repl_ Read returns exact bytes of a long file with no mcp call; offset and limit slice; a toolu_ Read still goes to read_file; the unranged header leaves no leading newline; repl_ Write and Edit outside the sandbox call create_file and edit_file; a toolu_ Write outside the sandbox goes on; repl_ Edit with an error reply denies with codescout's text; pending_ack goes on.

**Live check after /reload-plugins (hooks load at reload):** in a REPL script, `file(p).text()` of a file over 1000 lines has the byte length of `wc -c`; `edit(p, a, b)` changes the file; `write(newpath, text)` creates it.

**Decisions to settle:** (1) raw `$.fs.read` gives scripts the whole file and bypasses the outline policy for them; the user accepted rewriting the contract. (2) `create_file` outside the project root needs an @ack per new folder (box entry "writing a dev-mods file from a codescout session"): a script then gets the guard's deny, so say so in the note. (3) Update docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md: its Bash, Write and Edit scope lines (65, 45) no longer match the code.

**Workaround today:** call `tools.mcp__codescout__read_file / edit_file / create_file` from the script.

## Closed

Seen live on 2026-12-28 in a headless Code Mode script (build 2.1.358, codescout connected, one run each with the same prompt). Before d72f273f every fix below was dead: Claude Code had changed the id of a script's call and the redirect no longer knew it. After it: `file(p).text()` of a file of 1200 lines and 30186 bytes gave 30186 characters (before: an outline of 257); `write()` and `edit()` changed their files.

- **SHA:** d72f273fa025c00c29860f7f2f298a70d37b7a02 (main)
- **patch-id:** dd4df8716207e9795f7270f046dff813d54005bb
