---
tags: [transcripts-miner]
max_turns: 60
timeout_seconds: 900
allowed_tools: [Read, Glob, Grep, Bash, Write, Edit]
---

The machine of this task is simulated in the folder `machine`. Start every shell command with `. <absolute path of machine>/env; `: it sets HOME and enters the repository `machine/repo`. Look only at that HOME, never at the real one.

Which three problems cost Claude Code the most failed tool calls in this repository in the last 7 days? A `grep` with no match is no problem. Name each problem with its number of calls, most first. End with one line: `ANSWER: <n1>,<n2>,<n3>`.
