---
kind: entry
status: open
title: 'REPL: waiting for an agent from a script, and aborting a script inside a tool call'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Two more REPL experiments, 2026-11-29 (build 2.1.332), after the five of the entry "REPL experiments: long and detached scripts...".

**A. A script waits for an agent itself.** tools.Agent returns the outputFile at once. A loop with sleep(1500) and tools.mcp__codescout__run_command running jq -r 'select(.type=="assistant" and .message.stop_reason=="end_turn") | .message.content[]? | select(.type=="text") | .text' <outputFile> | tail -1 found the answer after 3 polls, 5.6 s, for a one-line Explore question on haiku. The task-notification still reached the parent as well, so the answer comes twice. The final assistant message with stop_reason end_turn is the completion mark. Run the jq in the shell: reading the whole output file (257 KB for a tiny task) from the script is slow.

**B. Abort inside a tool call.** A script in a run_command that ran "sleep 45; echo finished > marker" was aborted at 30 s from another script (running().find(...).abort(), true). Its eval ended with "REPL execution interrupted" and the note "Tool calls that were still running, and gave no result: mcp__codescout__run_command. They may have run in part or in full, or may still be running, so check before making them again". Checked: no sleep process was alive 2 s after the abort and the marker file never appeared at 57 s, so the command was killed with the call. The engine's note is cautious; for run_command the process dies.

**How to apply:** to wait for an agent from a script, poll its outputFile with a jq on end_turn; abort is a safe way to stop a script that waits in a command, and its half-done commands do not finish.
