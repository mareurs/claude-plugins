---
kind: entry
status: fixed-verified
title: 'tracker-hygiene: the idle clock is the last commit, and bulk commits reset it, so dead trackers look alive'
closed: 2026-12-28
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-28 inbox -> fixed-verified codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
severity: med
status_since: 2026-12-28
---

**Observed:** codescout sweep of 2026-10-30, `codescout:2026-10-30-miss-the-idle-clock-that-d3-and-d10-read-is-last-git-touch`. Ten session logs showed the touch date 2026-10-01, from two commits that rewrote a recipe in every log. Their newest dated entries were 33 to 74 days old. A second measurement of 32 stale trackers in the same repository (2026-10-01) met the same polluted date.

**Cost:** the sweep spent its first hour working out real activity by hand; every idle threshold fires late.

**Now:** `layout_inventory.py` takes `days_idle` from the last commit. The D10 row tells the agent to add by hand a log whose last commit only repoints citations. That is a rule, not a measure.

**Proposed change:** take the newest date that an entry states (`**Valid:** dated`, `**Observed:**`, an index row), and the last commit only when no entry has one. Measure on one repository first how many trackers carry such a date.

## Closed

Fixed in 61eaf5bc and 4aa86ae0. `last_touch` is the newest of the commit that added the file, the last commit that touched at most 5 tracker or bug files, and a date in the text. The proposed rule (the date a labelled line states) was measured first and refused: it called active trackers dead (239 days for one touched 29 days before).
Measured again on 2026-12-28: this repository goes from 0 trackers proposed for the archive to 3, codescout from 0 to 1; no verdict was lost. Every new test rule was checked by mutation (21 of 21 killed).
Limit: a repoint commit of 5 files or fewer still counts as work.
