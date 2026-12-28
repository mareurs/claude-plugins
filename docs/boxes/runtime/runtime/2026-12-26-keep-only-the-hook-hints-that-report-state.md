---
kind: entry
status: open
title: Keep only the hook hints that report state
anchors:
- codescout-companion/hooks/core/post-tool.mjs sha256:7a691a6ab3920114a65ca88b1bea42791c6470c20d9b0530c149fa8aaaf88ad7
- codescout-companion/hooks/core/edit-guards.mjs sha256:0118ea655d869ec83eb042b89c85a80a72848b4ff07d8d0abc8adad81ffd32f0
- codescout-companion/hooks/core/review-range.mjs sha256:4c9783dbceef2a586b8c6bc0aa9b5e0602df2bac9c0ba0dc67588543b93ab292
created: 2026-12-26
entry_kind: decision
log:
- '2026-12-26 open created codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
- '2026-12-26 edited:topics codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
status_since: 2026-12-26
topics:
- hooks
---

Accepted by the operator on 2026-12-26 (session d232d37f). It rests on the proposal in `runtime/residuals/2026-12-26-operator-decides-keep-only-the-hook-hints-that-report-state`, which holds the count per hint.

**Decision:** a hook hint stays only when it reports something the hook saw that the tool result does not say. A hint that recommends another tool or skill is deleted, and no text tells the agent to obey hints as a class. This replaces the operator's earlier "keep `[cs-hint]` in Claude Code" and the Codex line of `docs/superpowers/specs/2026-11-28-tool-call-mods-design.md:24`.

**Kept:** suspicious zero (`codescout-companion/hooks/core/post-tool.mjs`), uncommitted changes (`core/edit-guards.mjs`), commits of other sessions in a review package (`core/review-range.mjs`).

**Deleted (98ed623b):** buddy's codescout heuristics and their call log; the reconnaissance pointers on the first Agent dispatch and the first `edit_code`; the "Switch immediately to the suggested tool" section of `buddy/data/gates.md`. Codex and OpenCode lose the same hints. On 2026-12-28 the start text lost its two pointers of this kind, SKILLS AVAILABLE and CONTEXT MINER, after a controlled run (`tests/acceptance/session-start/rules.py`: 0 starts of either in the 60 runs that had them, and no worse result in the 80 that did not). In real sessions that had the pointer 55 of 510 called the reconnaissance skill and 4 of 318 the miner; there is no control arm, so the pointer may have caused some of the 55: count the calls again some weeks after the release. `CODESCOUT RULES` stays: without the blocks 9 of 10 sessions changed files from the shell, with the rules 13 of 30.

**Context:** the deleted hints show no effect in the local transcripts (no control arm): after a structural-edit hint the next edit was `edit_code` in 14%, against 13% without one; the concept-search hint was followed in 0 of 193, the two companion pointers in 0 of 313 (within 3 calls) and 0 of 251 (another count: 13 of 148 transcripts with the `edit_code` pointer called the skill at some later point). After the kept ones the agent acted: another search in 13 of 15, a look at git in 72 of 136.

**Alternatives considered:** change nothing (about 2,000 deliveries with no visible effect, one with a false reason); reword (after a call, advice was followed 1 of 11 and 3 of 10); no hints at all (loses the ones that report state).

**Consequences:** an agent that uses `edit_file` or Bash where another tool fits gets no reminder after the call. buddy's PostToolUse hook now feeds only the moods; whether they earn a process on every tool call is a separate decision, not taken here.

**Revisit when** a controlled run shows that an advice hint changes behaviour and is right, damage by `edit_file` on definitions rises, or the mod API can deliver context before a call.

**Confidence:** high for the companion pointers, the concept-search hint and gates.md; medium-high for the structural-edit and Bash hints; medium for the "forgot restore" hint.
