---
kind: entry
status: open
title: 'Scripts per run were counted twice: the request log repeats each REPL call'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: correction 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- measurement
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

Every "scripts" figure of this series measured with subs2.py is twice the real number of REPL calls; the ratios between arms hold, the absolute values halve.

**What went wrong.** The transcript of a subagent holds each REPL tool_use twice: once in the assistant line and once in an "api-request-blob" line (the request log). subs2.py counted every tool_use block of a line without checking the line type, so each script counted twice. The distinct tool_use ids prove it: in all 20 groups of transcripts the distinct ids are half the counted blocks (for the discovery pass 44 ids against 86 blocks; LAB5 162 against 313; the odd leftovers are a request blob without a pair at the end of a run). Token figures are not affected (tok.py counts distinct message ids). Nested call counts were not rechecked and the error counts may be doubled too.

**What this changes.**
- Absolute scripts per run are half of what the facts of this box say since the first lab run: base H 16.7 is about 8.4, K 16.0 about 8, L 15.7 about 7.8; forced arm 5.0, 2.7, 2.7 are about 2.5, 1.3, 1.3; "scripts 3 to 7" under a start hint is about 1.7 to 3.5.
- The comparisons between arms stand, because every arm was counted the same way. Adoption counts, correctness and tokens stand.
- The discovery pass "many scripts for few calls" (D1 11 scripts for 3 calls) is partly this artifact (6 real scripts for 3 calls); the pattern is weaker than written. In the first read of D1 I took two identical scripts for a resend; they were one script logged twice.

**Fix.** Count distinct tool_use ids of tool REPL on lines of type assistant.
