---
kind: entry
status: open
title: 'transcripts-miner: release codescout-companion after the history rewrite, and measure whether the skill loads by itself'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
status_since: 2026-12-25
---

The skill is on local main (merge e333b88b, then 1dc7e804). Colleagues get it with a release and a push.

**Waits for the operator:** the push, which waits for the rewrite in [[runtime/residuals/2026-12-23-rewrite-local-history-before-pushing-main-so-a-private]].

**Before the release:** run `CS_TEST_ALL=1 ./tests/run-all.sh`. The full suite passed on e333b88b, not on 1dc7e804, where only the tests of the skill, the skill-call legality and the OSS boundary ran.

**Not measured:** whether the description loads the skill (the eval agents were told to read it), whether an existing box saves calls (about 0.6 USD), and macOS. The eval showed no gain on small clean data: 6 of 6 right with and without the skill, 11.8 against 8.7 calls. A few days after the merge, `codescout box codescout/transcripts skills` counts the real loads.
