---
kind: entry
status: fixed
title: 'companion mod: the Bash redirect denies a REPL shell call whose output mentions pending_ack (the test reads stdout, not the field)'
closed: 2026-11-30
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-11-30 open -> fixed codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
status_since: 2026-11-30
---

**What happens:** In a REPL script, a shell call whose output merely mentions the text pending_ack is treated as a codescout acknowledgement request and falls through to the deny path. The script gets exit 1, empty stdout and the message "This call is blocked because codescout offers a leaner path for shell work", with no error thrown. With `.nothrow()` the script goes on with an empty string.

**Where:** codescout-companion/hooks/register.ts, the Bash redirect, `if (res.isError || !out || typeof out.exit_code !== 'number' || /pending_ack/.test(text))`. `text` is the whole run_command reply, stdout included, so the test reads file content. The same file's shellOut tests the field (`out.pending_ack`) and is not affected.

**Repro:** `git show 2afc32ab3fc73f2e19bc4971d95e94f981a772e5:docs/boxes/knowledge/codemode/2026-11-29-every-repl-read-write-and-edit-is-answered-by-the-companion.md` through `$`: refused. The same call through tools.mcp__codescout__run_command: exit 0 with the content. The file's body contains the words pending_ack. The other 56 files of that folder pass.

**Measured:** 5 of 6 Haiku runs of a task that reads the 57 entries with `git show` hit it, every time on this one file; one run did not read the `<refused>` block above `<result>` and answered 52 open and 53 entry where the truth is 53 and 54.

**Fix direction:** test `out.pending_ack` (the field), as shellOut does. The two sites at `/pending_ack|"error"/.test(text)` in the Read and Write redirects read the same text and carry the same risk for file content.

## Closed

Fixed in 28210ed5. Checked live after /reload-plugins on 2026-11-30: a script git show of the file that mentions pending_ack returns exit 0 and 4470 chars; a script git ls-tree -r of 1956 lines returns Exit code 1, the head and a note that names a file, read_file pages and a grep of the buffer; the same command redirected to a file reads back 1956 lines. 87 plugin tests pass, and the two new ones fail on the old register.ts.
