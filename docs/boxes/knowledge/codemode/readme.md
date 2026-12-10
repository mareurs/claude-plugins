---
kind: collection
title: Claude Code code mode
candidate_min: 5
commit: new-entries
entry_kinds:
- fact
- question
- lesson
- decision
fields:
  topics:
    type: list
  source:
    type: scalar
hot_cap: 12
initial_status: open
key_style: dated
lifetime: ledger
stale_after: 60d
statuses:
  open: open
  blocked: blocked
  done: terminal
  promoted: terminal
  dropped: terminal
  superseded: terminal
template: knowledge
template_version: 1
---

# Knowledge

What this repository has verified about one platform or tool it builds on. One entry per fact. It never ends.

Here sit the facts about Claude Code's Code Mode and its mods API (function hooks): what each is, how a mod is written, loaded and checked, and what a security layer takes away. Each fact says how it was checked and for which build. File here what you verify or still need to verify about them. Frictions and wins of the work stream that built `code-status` stay in `knowledge-log/claude-mod-session-log`.

## Entry template

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>
