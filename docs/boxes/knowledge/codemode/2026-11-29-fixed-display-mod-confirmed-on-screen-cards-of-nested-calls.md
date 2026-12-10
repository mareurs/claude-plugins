---
kind: entry
status: open
title: 'Fixed display mod confirmed on screen: cards of nested calls stay after the redraw'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Result of the dev copy of codescout-display with the replyOf fix (build 2.1.332, 2026-11-29): the person confirmed on screen that the cards of calls made inside a REPL script now stay after the redraw ("perfect"). The batch covered run_command (small, 60 lines, error, box list), memory, grep and doc.

**Checked by:** the person's report from the screen. The probe agrees without proving it: in this batch it logged tool.call for the nested calls but no ToolUse render or tree for any repl_ id, only for the REPL and Poll rows (engine row, len=25). The likely reason, not verified, is that the display mod sits above the probe and answers those rows without calling next.

**Open:** release the fix (the profile runs the cached 0.1.8 until then; the dev copy stands in), then set codescout-display back to true, delete codescout-display-dev, and remove probe-toolrender and probe-out when no longer needed. The person has not asked to release yet.
