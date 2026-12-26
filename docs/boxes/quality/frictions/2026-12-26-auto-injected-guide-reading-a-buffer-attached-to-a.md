---
kind: entry
status: inbox
title: auto-injected guide 'Reading a buffer' attached to a background-job start, where no buffer was returned
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

Dogfood 2026-12-25. `run_command(run_in_background=true)` returned the job handle plus two auto-injected progressive-disclosure sections (Output budgets, Reading a buffer; ~1.7 KB) about json_path on @tool_ buffers. The call had no overflow. The bg hint itself (wake rules) was the useful part and was already long. Expected: inject the buffer guide on the first overflow envelope, not on the first run_command.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-auto-injected-guide-reading-a-buffer-attached-to-a
