---
kind: entry
status: open
title: 'REPL experiments: long and detached scripts, Agent from a script, abort, partial failure, whole stdout'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Five REPL experiments, one by one, 2026-11-29 (build 2.1.332, profile ~/.claude-codemode, companion redirect at 8c64e32e).

1. **Long scripts.** A script runs as long as its timeout allows (36 s with timeout 90000). Its self.log lines arrive together when it ends, not as they happen. A second script queued behind it does not start until the first has run about 30 s; the first then shows as detached (running() lists id, state, ageMs, self, abort) and both share globalThis: the second read the first one's counter live. A detached script's logs also come at its end.
2. **Agent from a script.** tools.Agent({description, prompt, subagent_type, model}) returns in about 0.3 s with {isAsync, status: "async_launched", agentId, outputFile, canContinueAgent}. The result comes later as a task-notification to the parent, tagged with the script's repl_ id, holding the agent's answer and usage (26,663 tokens, 2 tool uses, 4.7 s for a one-line question). outputFile is the agent's whole transcript as JSONL, 257 KB for that tiny task, so a script that wants the answer should not read it. SubagentStart hooks run in the subagent (agent-guide-snapshot). The first Agent call of the session got the reconnaissance hint.
3. **Abort.** running().find(...).abort() on a detached script stops it at once (a counter froze at 29 of 60) and the script's own eval ends with "REPL execution interrupted". Its finally block did not run: cleanup code is not guaranteed on an abort.
4. **A script that throws.** Writes done before the throw stay (no rollback). The error report names the line and lists the completed calls ("Tool calls that had completed: Write x1").
5. **Whole stdout of a long command.** tools.Bash with seq 1 20000 returns an envelope {type, exit_code, output_id, hint, stdout: <138-char head>}. The buffer answers run_command queries (tail -2 @cmd_... gave 19999 and 20000; wc -l counted 20000). The simplest way to get every byte: redirect to a file and read it (seq 1 20000 > /tmp/x, then file("/tmp/x").text() gave all 20000 lines intact).

**How to apply:** inside a script, check .error on a denied call, write long output to a file and read the file, wait for an agent by its notification (or poll outputFile for the final message), and keep cleanup out of finally.

**Not tried:** a script that waits on an agent's result itself; the abort of a script that is inside a tool call.
