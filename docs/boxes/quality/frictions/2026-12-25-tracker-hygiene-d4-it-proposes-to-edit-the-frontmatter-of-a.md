---
kind: entry
status: inbox
title: 'tracker-hygiene D4: it proposes to edit the frontmatter of a generated file, and the next run of the generator removes the edit'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: low
status_since: 2026-12-25
---

**Observed:** a sweep of 2026-09-01 in another repository. An index tracker had no frontmatter block. A script rewrites the whole file at each run, so a hand edit lives until the next run and then goes without an error. The right repair was in the script.

**Cost:** a repair that looks right and does not last; the file stays out of reach of every detector that reads its status.

**Now:** the D4 row says "reconcile via `doc(update)`" with no word on generated files.

**Proposed change:** the D4 row says to look for the script that writes the file (`git grep` of its name) before the edit, and to repair the script.
