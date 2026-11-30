---
kind: entry
status: fixed
title: 'companion mod: a REPL script gets a 7-line buffer envelope from $ instead of the data once the output passes about 1.5 KB'
closed: 2026-11-30
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-11-30 open -> fixed codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
status_since: 2026-11-30
---

**What happens:** In a REPL script, a shell call (`$`, a nested native Bash call with tool_use_id repl_<uuid>) whose output passes about 1.5 KB returns codescout's buffer envelope, not the data. `await $\`git ls-tree -r --name-only HEAD\`.text()` gives 7 lines (`{"type":"generic","exit_code":0,"output_id":"@cmd_…","stdout":"<head>"}`) where the command prints 1956. A script that splits the text, counts matches or parses it gets 0 matches, NaN or an empty-array error, with no error from the harness.

**Where:** codescout-companion/hooks/register.ts, the Bash redirect (`on('tool.call', { tool: 'Bash' }`), the result line `stdout: nested && !out.output_id ? stdout : text`. A buffered reply stays whole for a nested call, by design: its comment says the script needs the output_id. The Read redirect, by contrast, re-reads with readRaw because "a script needs every byte" (shellOut, same file).

**Measured:** 20 Haiku subagents (2026-11-30, 6 aggregation tasks over git history, git grep and box files, n=1 to 3): 18 of 20 got the envelope signature as the result of their first script (`lines: 7`, `total: 0`, `NaN`, `reduce of empty array`) and spent their next 2 to 5 scripts diagnosing it (cat-file -t, rev-parse, redirecting to a file and reading it back). My own session hit it 3 times in a row.

**Fix direction:** for a nested call with an output_id, return the whole stdout to the script (the script returns what the model reads; the data inside it costs the model nothing), or throw a visible error that names the cut. Keep the buffer for the model's own call.

## Closed

Fixed in 28210ed5. Checked live after /reload-plugins on 2026-11-30: a script git show of the file that mentions pending_ack returns exit 0 and 4470 chars; a script git ls-tree -r of 1956 lines returns Exit code 1, the head and a note that names a file, read_file pages and a grep of the buffer; the same command redirected to a file reads back 1956 lines. 87 plugin tests pass, and the two new ones fail on the old register.ts.
