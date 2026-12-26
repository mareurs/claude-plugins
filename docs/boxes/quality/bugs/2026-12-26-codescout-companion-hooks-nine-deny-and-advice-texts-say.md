---
kind: entry
status: fixed
title: 'codescout-companion hooks: nine deny and advice texts say something false (a stand-down that never comes, a symlink that is not made, a moved script, create_file overwrites)'
closed: 2026-12-26
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** nine texts that `codescout-companion/hooks/` puts in front of an agent are false today. Each was checked at its line by the coordinator; the behaviour behind 1, 2, 4, 7 and 9 was run by a read-only helper in throwaway directories (sweep of 2026-12-26). Delivery counts are from Claude Code transcripts of the last 21 days (rates, not an experiment).

**Symptom** (paths under `codescout-companion/hooks/`):
1. `core/pre-tool.mjs:459-460`, to a subagent: "you cannot reach the user from here: retry the call. This guard stands down after 3 unanswered redirects, so retrying releases it." In Claude Code `register.ts:444` always sets `TOOLS_LISTED: 'true'`, and `core/pre-tool.mjs:758-761` then never stands down: 7 of 7 retries denied, each with the same sentence. Delivered 44 times in 38 transcripts; the stand-down text 0 times. `pre-tool-guard.test.sh:371` pins the sentence on the command-hook path, where it is still true.
2. `session-start.mjs:540`: "Memory writes go directly to the main project via symlink and can be committed there." The symlink is made only when the worktree has no `.codescout`; this repository tracks files there, so a worktree has a real directory. The server writes into the worktree's own checkout.
3. `core/edit-guards.mjs:428, 432`: `./scripts/file-provenance.py` "codescout repo". The script is at `bundled/file-provenance.py`; the issue file named at :428 is not in codescout's tracked files. The advice also arrives after the edit it is about. Fired 148 times in 85 transcripts.
4. `core/pre-tool.mjs:976` (Write deny): "create_file(path=PATH, content=CONTENT) — create or overwrite". `create_file` on an existing file answers "file already exists … pass overwrite: true": an agent that wanted to overwrite is refused twice.
5. `subagent-guidance.mjs:140`: "If no mcp__codescout__* tool is in your tool list, they are deferred. Load them with ONE ToolSearch call". The mod pins 8 tools (`core/pin.mjs:7`), so the condition is false for a normal subagent and the step reads as "skip", yet STEP 2 calls `workspace`, which is not pinned. SessionStart has the right wording: "If a codescout tool is not in your tool list".
6. `core/edit-guards.mjs:101-103` (worktree write deny): "use git worktree prune (not git worktree remove — that requires the directory to still exist)". `git worktree prune` leaves a live worktree listed; `git worktree remove` removes it. Fired 0 times in 21 days.
7. `core/pre-tool.mjs:854, 869-871` (also 806, 815): "codescout has a pre-built index for source files", "codescout already knows every file in the project. Use the index directly". codescout's grep and tree walk the disk. The advised tools are right; the reason is false.
8. `core/pre-tool.mjs:850-851, 911-912`: `symbols(name=…, scope="lib:<crate>")`. `symbols` has no `scope`; the call warns that it is not applied. Delivered 0 times in 21 days.
9. `core/pre-tool.mjs:129-130` (worktree git deny): "Each Bash call starts a fresh shell from CC's PWD — a prior 'cd' does NOT carry over." True for a subagent, false for a main session by the current Bash tool description (not tested).

**Reproduction:** HEAD 40c1c3ee. Read the lines. For 4: `create_file` on a path that exists. For 1: call the guard core with `agent_id` and `TOOLS_LISTED: 'true'` more than 3 times.

**Root cause:** each text was right when written; the behaviour beside it changed (1: bug 2026-11-29-companion-guard-breaker-stands-down-with-the-server-up-and, fixed without the text).

**Evidence:** the quoted lines, read on 2026-12-26; the coordinator met 4 itself the day before (scratch friction on the Bash guard and `create_file`).

**Fix:** not made. 3 and 4 are one-line edits. 1 needs two texts: the Claude Code one says what a subagent with no way out should do now.

**Tests added:** none.

**Resume:** fix 4, then 3, then 1 with `pre-tool-guard.test.sh`; run `./tests/run-all.sh`.

## Closed

Fixed in 77fa5d4d. All nine texts corrected; the subagent text is new and has a test, and the pinned fixtures hold the new texts. scripts/check-codescout-surface.py (f509d406) finds a call that does not exist from now on; it does not find a false sentence.
