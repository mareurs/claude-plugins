---
kind: entry
status: open
title: 'Code Mode against legacy (native tool calls, claude -p in the main profile) on the two complex tasks of the large file (n=4 per cell): the cheapest arm differs by cell, and legacy native-only wins the two Haiku cells'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Eighth entry of the symbols series, the arm the series lacked: Code Mode against legacy. Same two tasks (E1 call sites, E2 impl and counts) on src/agent/mod.rs of codescout, same truth as entry 7, same checkout (f52d89b11), n=4 per cell, Haiku and Sonnet.

**Arms.** Code Mode: subagents of this session, whose tools are REPL scripts (arms d and g of entry 7). Legacy: `claude -p` started from the main profile (~/.claude), the tools called one by one, with no REPL. Two legacy arms. L2: native tools plus the codescout MCP server added with --mcp-config (same command and environment as the codemode profile), allowed tools mcp__codescout__* and Read. L1: native tools only (Bash and Read), no codescout. 8 runs at a time. Input tokens are counted as in the earlier entries: the three input fields of each distinct assistant message, summed. The first request of a trivial `claude -p` run in the main profile held 41,943 tokens.

| task | model | Code Mode with symbols | Code Mode without symbols | legacy L2 (codescout) | legacy L1 (native only) |
|---|---|---|---|---|---|
| E1 | Haiku | 229K (4.8 req) | 362K (7.0) | 392K (6.3) | 183K (4.0) |
| E1 | Sonnet | 128K (3.3) | 158K (4.0) | 135K (2.5) | 149K (3.5) |
| E2 | Haiku | 764K (14.5) | 870K (16.5) | 599K (9.3) | 408K (8.8) |
| E2 | Sonnet | 392K (9.0) | 220K (5.5) | 398K (6.8) | 359K (8.0) |

Right in content: 62 of 64 runs. The two others are E2 legacy L1 Sonnet runs that took the span of a function from its first doc comment or attribute (existing_project_dir 60 instead of 44, and so on, and workspace_member_id 33 added): a different definition of the span, which symbols gives and a text tool leaves to the agent. The same note appears in one Code Mode run without symbols (entry 7).

**Reading.**
- The cheapest arm per cell: E1 Haiku legacy L1 (183K); E1 Sonnet Code Mode with symbols (128K, within noise of L2 135K); E2 Haiku legacy L1 (408K); E2 Sonnet Code Mode without symbols (220K). Legacy L2 (native calls to codescout) is the cheapest in none.
- On Haiku, legacy native-only costs less than Code Mode with symbols on both tasks (E1 183K against 229K; E2 408K against 764K). Only the E2 gap is more than noise: the spread inside the Code Mode cell is 172K to 1288K, and every legacy L1 run was under 600K.
- On Sonnet the arms are within about 20% of each other on E1 (128K to 158K). On E2 the Code Mode run without symbols (220K) is about 40% under the other three (359K to 398K).
- Mean requests per run are lower or level in legacy for E2 and for Haiku E1; in E1 Sonnet Code Mode with symbols takes 3.3 requests against 2.5 for L2. The saving that REPL scripts give by bundling calls does not show on these tasks, where most steps are single greps.

Limits: n=4 per cell; two tasks; one file. The two harnesses differ in more than the REPL: `claude -p` loads the main profile (its plugins, hooks and a 42K first request) while the Code Mode subagent has its own prefix, so a part of any gap is the prefix and the harness, not the tool shape. The legacy arm in this session cannot be compared with the tables of entries 1 to 6, which ran in the codemode lab session. The measurement is of cost, with answers right in both; it says nothing about turns of wall time (legacy runs took 30 to 100 s each).
