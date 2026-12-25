---
kind: entry
status: inbox
title: 'tracker-hygiene: the idle clock is the last commit, and bulk commits reset it, so dead trackers look alive'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: med
status_since: 2026-12-25
---

**Observed:** codescout sweep of 2026-10-30, `codescout:2026-10-30-miss-the-idle-clock-that-d3-and-d10-read-is-last-git-touch`. Ten session logs showed the touch date 2026-10-01, from two commits that rewrote a recipe in every log. Their newest dated entries were 33 to 74 days old. A second measurement of 32 stale trackers in the same repository (2026-10-01) met the same polluted date.

**Cost:** the sweep spent its first hour working out real activity by hand; every idle threshold fires late.

**Now:** `layout_inventory.py` takes `days_idle` from the last commit. The D10 row tells the agent to add by hand a log whose last commit only repoints citations. That is a rule, not a measure.

**Proposed change:** take the newest date that an entry states (`**Valid:** dated`, `**Observed:**`, an index row), and the last commit only when no entry has one. Measure on one repository first how many trackers carry such a date.
