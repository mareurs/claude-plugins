---
kind: entry
status: fixed-verified
title: 'tracker-hygiene: no detector sees a heading that no parser reads, or a tracker edit that was never committed'
closed: 2026-12-28
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-28 inbox -> fixed-verified codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
severity: low
status_since: 2026-12-28
---

**Observed in three repositories:** a tracker entry written with a literal `\n` in place of a newline, so its heading is not a heading (two repositories, one of them in the hygiene log itself); seven headings glued to the end of the paragraph before them (codescout, `codescout:2026-08-17-proposal-a-structural-check-for-headings-no-parser-can-see`). In one of them three correct tracker edits also lay uncommitted for a day, one of them the broken entry; `git status` during unrelated work found them.

**Cost:** such an entry cannot be cited, indexed or judged for decay, and the sweep reports a clean result.

**Now:** the inventory lists records with a parsed heading only, and says nothing about the working tree.

**Proposed change:** `layout_inventory.py` marks a file that has uncommitted changes and a file with a line that holds `\n` or a `## <TOKEN>` that is not at the start of a line, outside code fences. Try it on archived trackers first: the first draft of the codescout check was mostly false alarms.

## Closed

Fixed in 61eaf5bc, 4aa86ae0 and 6fe2269c. An inventory row has `defects`: `uncommitted`, and `line N` for a heading or bold field glued to the text before it; D7 reads it.
Measured on 2026-12-28: 10 hits in codescout as it was on 2026-08-16, all real; 1 hit in the live files of codescout, real (line 209 of a bug file).
Limit: a heading with a literal `\n` before a lowercase word is not reported, because a Windows path looks the same.
