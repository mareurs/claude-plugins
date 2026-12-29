---
kind: entry
status: duplicate
title: 'Injected context repeats itself: memory list twice, custom instructions repeat CLAUDE.md and the server instructions, reconnaissance is nudged three times'
closed: 2026-12-29
created: 2026-12-20
entry_kind: friction
friction_kind: other
log:
- '2026-12-20 inbox created codescout:ed4fc7b4-ee55-4681-b51b-c8fc01684e32'
- '2026-12-29 inbox -> duplicate codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: low
status_since: 2026-12-29
tool: SessionStart / first-call hooks
---

**What happened (read from my own context this session, not sampled):**
- The memory name list arrives in the SessionStart additionalContext and again in the `Project Status (details)` block that the first codescout call injects.
- The injected `Custom Instructions` block repeats CLAUDE.md (gate command, bug-box and box-verb rules, cite-a-fix rule) and its Navigation Strategy repeats the Search/Edit quickref of the MCP server instructions.
- Three separate nudges say to run reconnaissance: SessionStart (SKILLS AVAILABLE), the activation guide, and the PreToolUse:Agent hook.
- The profile `~/.claude-kat` loads two near-identical CLAUDE.md files (`~/.claude/CLAUDE.md` as a file attachment after compaction, `~/.claude-kat/CLAUDE.md` as instructions); exact-line overlap is only 1.4 KB but the content is near-duplicate.

**Measured limit:** an exact-line comparison of the real post-compact rows of e3d5a776 (api-request-* logging rows excluded) found only 1,372 repeated characters, so most of the above is paraphrase, not byte duplicates. I did not measure the token cost of each item.

**Worth keeping:** one fact, one carrier; a hook that restates CLAUDE.md should point to it.

**Moved from:** codescout `quality/frictions` entry `2026-11-26-injected-context-repeats-itself-memory-list-twice-custom` (2026-12-20): the text or hook named here lives in this repository.

**Done on 2026-12-28:** the reconnaissance pointer of SessionStart is deleted (the one before an Agent call went on 2026-12-26), and so is the CONTEXT MINER block. `CODESCOUT RULES` repeats the server instructions and stays: it is measured (`tests/acceptance/session-start/rules.py`). **Left:** the memory list that arrives twice, the custom instructions that repeat CLAUDE.md, the reconnaissance line of the activation guide; the last two texts come from the codescout server.

## Closed

The part of this repository was done on 2026-12-28. The rest (the memory names twice, the custom instructions repeated) is text of the codescout server, filed there as `quality/frictions/2026-12-29-every-workspace-activate-repeats-operator-chores-and-the`.
