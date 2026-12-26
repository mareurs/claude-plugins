---
kind: entry
status: fixed-verified
title: 'hygiene migration: the mapping draft maps only open words, and says nothing about fixed-verified or about the closed date of a done entry'
closed: 2026-11-29
created: 2026-11-28
entry_kind: friction
friction_kind: discoverability
log:
- '2026-11-28 inbox created codescout:5fa0112c-e156-4190-8c8b-ba18b8de369b'
- '2026-11-29 inbox -> fixed-verified codescout:b0648a72-9282-472c-9882-4d5372f2e1bc'
severity: low
status_since: 2026-11-29
tool: codescout trackers apply
---

**What happened (2026-11-28):** The mapping draft of `skills/tracker-hygiene/references/migration.md` has `status_source = "body_label"`, `status_none = "open"` and a `[status_map]` described as "`open` and `proposal filed below` → `open`". The inventory of `docs/trackers/tracker-hygiene-log.md` in report-poc had two other raw words: `fixed-verified` and `fixed-verified for sp-platform-feedback.md. ingestion-defects.md params rebuild is`. The box `hygiene` has the statuses `open`, `done`, `promoted`, `dropped`, so `fixed-verified` needs a target and the page does not give one.

**Second gap, same page:** The planner sets `closed` from a date in the text, and the text of HY-5 and HY-6 (`fixed-verified`) states none. A first `check` of the trial showed `closed: 2026-11-28`, the day of the migration. A closed date that equals the migration day is not a fact about the entry. The page does not say that a `done` entry needs `overrides.<token>.closed`.

**What I did:** I mapped both words to `done`, set `[overrides."HY-5"] closed = "2026-08-05"` and the same for HY-6 (the `created` date, since the text gives no other), and showed both on the proposal screen (parts 3 and 4). Result: 2 `done` and 19 `open`.

**Why it is a friction:** The page covers the words the old log used in 2026-07, and an agent that copies `open` and `proposal filed below` meets `status_map` refusals for the other words. The migrating-trackers screen would catch it, but the page could tell the mapping beforehand.

**Worth keeping:** Add to `migration.md`: a raw word that says fixed or closed maps to `done`, a word that says promoted maps to `promoted` (and then needs a `**Promoted to:**` line), and each `done` entry that states no date needs `overrides.<token>.closed`: use the `created` date or the date the text names, never the migration day. Verified: the inventory words and the trial `check` output; after the overrides `closed` read 2026-08-05 for both.

## Closed

Fixed in 473f4676: skills/tracker-hygiene/references/migration.md now carries this snag; tests pin it in migrating-trackers.test.sh.
