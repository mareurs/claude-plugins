---
kind: entry
status: blocked
title: 'Sweep of 2027-01-24: check the tracker-hygiene text of 2026-12-28 in a real sweep'
created: 2026-12-28
entry_kind: residual
log:
- '2026-12-28 blocked created codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
revisit_by: 2027-01-24
status_since: 2026-12-28
---

**What is open:** the text and the inventory changed in merge f2e996c2. They are measured by eval cases without tools and by the script on real repositories; no full sweep has run on them.

**Done when:** the sweep due 2027-01-24 is filed and answers three points: did the reason lookup of Phase 4 stay at one index read and one `git grep`; were the trackers that the new idle clock proposes approved or rejected (on 2026-12-28 this repository had 3: `effort-steering-research-2026-10-06`, `harness-identification-session-log`, `passover-harness-neutral-session-identity-2026-10-10`); does the entry hold the D11 counts. A reject for "still in use" reopens `quality/frictions/2026-12-25-tracker-hygiene-the-idle-clock-is-the-last-commit-and-bulk`.

**What stops it:** the date.
