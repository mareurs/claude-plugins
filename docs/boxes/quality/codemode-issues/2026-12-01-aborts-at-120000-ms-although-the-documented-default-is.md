---
kind: entry
status: fixed
title: '`$` aborts at 120000 ms although the documented default is 600000 ms'
closed: 2026-12-28
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
- '2026-12-28 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-28
---

**Summary:** `$` aborts at 120000 ms although the documented default is 600000 ms.

**Symptom:** A cargo test run through `$` with no timeout stopped at about 120 s.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-aborts-at-120000-ms-although-the-documented).

**Resume:** Honour the documented default, or document the real limit.

## Closed

Seen live on 2026-12-28 in a headless Code Mode script (build 2.1.358, codescout connected, one run each with the same prompt). Before d72f273f every fix below was dead: Claude Code had changed the id of a script's call and the redirect no longer knew it. After it: `sleep 135; echo finished135` with no timeout returned "finished135" after 135131 ms (before: stopped at 120 s).

- **SHA:** d72f273fa025c00c29860f7f2f298a70d37b7a02 (main)
- **patch-id:** dd4df8716207e9795f7270f046dff813d54005bb
- also c4f0123e
