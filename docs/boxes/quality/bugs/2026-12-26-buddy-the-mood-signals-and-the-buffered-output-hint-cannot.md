---
kind: entry
status: fixed
title: 'buddy: the mood signals and the buffered-output hint cannot fire in Claude Code, the compact reload announces a skill that was never loaded, and seven texts are stale'
closed: 2026-12-26
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** buddy's PostToolUse hook reads payload fields that Claude Code does not send in that shape, so part of what the plugin promises never happens; other texts are false. Found by the sweep of 2026-12-26 (a read-only helper ran the real hooks in a throwaway project with `HOME`, `BUDDY_HOME` and `CLAUDE_CONFIG_DIR` redirected; delivery counts are from 10,799 local transcripts, with no control arm). The coordinator checked 1, 2, 8 and 10 at the bytes.

**Symptom** (paths under `buddy/`):
1. `scripts/hook_helpers.py:497-503`: the outcome is "buffered" only when `tool_response` is a dict that holds `output_id`. Claude Code sends an MCP `tool_response` as a list of text blocks, so the outcome is always "ok": 377 of 377 live log entries, and 0 deliveries of the hint "Large output was buffered as `@cmd_*` …" (`scripts/cs_heuristics.py:191`). The tests hand-write `outcome="buffered"`.
2. `scripts/state.py:45` is the only place that sets `derived_mood` (the default "flow"). `scripts/hook_helpers.py:420, 424` read `tool_output` and `tool_error`; a real-shape Bash event with "3 passed, 4 failed" left `last_test_result` null. 27 of 27 live `state.json` files hold "flow", `context_pct` 0, no errors. So `commands/check.md:44` and `commands/status.md:14` always report "flow", and the moods stuck, victorious and test-streak cannot fire.
3. `scripts/cs_heuristics.py:153`: "You activated a foreign project without restoring home first. Restore with …". All 16 deliveries went to subagents, where codescout's own reply says `moved: this subagent` and no restore is needed. The check reads neither `agent_id` nor the reply.
4. `scripts/reload.py:281-301`: "Reloaded from compact — and ONLY these, nothing else: reconnaissance. … Your FIRST user-facing line of this turn MUST be exactly …". The only condition is that `.codescout/project.toml` exists: a session that never loaded reconnaissance is told it was reloaded and must announce it. With a specialist active the same payload holds two different orders for the first line.
5. `README.md:301`: a gitignored `.buddy/` "silently disables" project memory with a warning. Neither happens; the memory loads, and the staging step that `data/memory-protocol.md` orders (`git add .buddy/memory/INDEX.md`) exits 1 in this repository.
6. `skills/codescout-pika/SKILL.md:31, 33, 43` and `skills/prompt-hamsa/SKILL.md:33` name `<skill dir>`; a specialist summoned by `/buddy:summon` gets a payload that never states that directory.
7. `skills/codescout-pika/SKILL.md:49`: native `Read` is "unrecorded". `.codescout/usage.db` holds `native:Read`, `native:Edit` and `native:Write` rows.
8. `README.md:145, 160, 174, 198, 257, 272`: "The Eleven Specialists", "(10 specialists)", `hooks/session-start.sh`, state in `~/.claude/buddy/state.json`. There are 12 skills, no `.sh` hook, and state is in `<project>/.buddy/<sid>/state.json`.
9. `skills/prompt-hamsa/references/eval.md:29-37` cites "§ Reactions #4" for a phrase that is no longer there, and `prompt-tdd`, which is not installed here.
10. `scripts/consolidate.py:850` reads `last_auto_dry_run_attempt`; nothing writes it, so the debounce cannot hold. 0 deliveries of any consolidation nudge on this machine.

**Reproduction:** HEAD 441a6d26 or later. 1: feed PostToolUse an event whose `tool_response` is a list. 4: a compact SessionStart in a project with `.codescout/project.toml` and no skill loaded.

**Root cause:** the hook was written against an older payload shape; the reload keys on the project, not on the session's loaded skills.

**Evidence:** the lines above. For 4: session dccb64c1 got the reload order at its compaction of 2026-12-26.

**Fix:** not made. 1 and 2 decide whether the mood chain is kept at all: fix the payload reading, or remove the signals that cannot fire.

**Tests added:** none. The existing tests pass on hand-written shapes: a fixture taken from a real Claude Code payload is the missing piece.

**Resume:** capture one real PostToolUse payload of an MCP call and of a Bash test run, make them fixtures, then decide 1 and 2.

## Closed

Fixed in f93f9f1a. 1: the hint is removed, because codescout's own reply holds it. 2: the reading is fixed on payloads captured from Claude Code 2026-12-26 (buddy/tests/fixtures/payloads), PostToolUseFailure is registered, and a test run through codescout counts. 3: silent for a subagent. 4: only a session that loaded reconnaissance is told of a reload. 5, 7, 8: texts. 6: the summon payload names the directory. 9: the dead citation is gone. 10: the nudge writes its time.
