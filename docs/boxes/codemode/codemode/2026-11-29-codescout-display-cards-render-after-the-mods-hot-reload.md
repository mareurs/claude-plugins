---
kind: entry
status: open
title: codescout-display cards render after the mods hot-reload came on; cause not isolated
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** After the probe-toolrender mod loaded (2026-11-29, build 2.1.332) and hint-echo and session-toast were set to false in settings.json, the person reported that the codescout-display cards render for the codescout calls made inside REPL scripts. Earlier in the same session they did not.

**Checked by:** the person's report from the screen only (not measured by a script). The probe log shows the nested ToolUse renders reach a user-tier mod, see the entry on repl_ ids.

**Not known:** what changed. Candidates, none tested: (1) the mods hot-reload turned on and the session re-read all mods, codescout-display included; (2) the two disabled mods no longer sit in the ui.render chain; (3) the probe's presence. Settle it: disable the probe (rename its hooks.json) and watch whether cards stay; re-enable hint-echo to see whether cards drop.

**Why it matters:** if (1), a profile edit needs /reload-plugins before a mod draws, and the earlier non-working state was a stale load, not a Code Mode limit.
