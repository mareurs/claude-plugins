---
kind: entry
status: inbox
title: 'tracker-hygiene: no detector sees a heading that no parser reads, or a tracker edit that was never committed'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: low
status_since: 2026-12-25
---

**Observed in three repositories:** a tracker entry written with a literal `\n` in place of a newline, so its heading is not a heading (two repositories, one of them in the hygiene log itself); seven headings glued to the end of the paragraph before them (codescout, `codescout:2026-08-17-proposal-a-structural-check-for-headings-no-parser-can-see`). In one of them three correct tracker edits also lay uncommitted for a day, one of them the broken entry; `git status` during unrelated work found them.

**Cost:** such an entry cannot be cited, indexed or judged for decay, and the sweep reports a clean result.

**Now:** the inventory lists records with a parsed heading only, and says nothing about the working tree.

**Proposed change:** `layout_inventory.py` marks a file that has uncommitted changes and a file with a line that holds `\n` or a `## <TOKEN>` that is not at the start of a line, outside code fences. Try it on archived trackers first: the first draft of the codescout check was mostly false alarms.
