---
kind: entry
status: open
title: 'Windows work box (another host): Claude Code is allowed again, and every process start is slow'
created: 2026-11-28
entry_kind: measurement
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-11-28 edited:topics codescout:6aa2c505-2727-46c8-998d-a017492c13b2'
status_since: 2026-11-28
topics:
- machine-windows
---

- **Claude Code is allowed on the Windows work box again** (the operator, 2026-11-28). The entry that says it was uninstalled and that the plugins run only through Copilot describes the state of 2026-08-05.
- **Starting `node` takes 1–2 s there** (the operator's report, not measured by a script). Every command hook pays it, so Claude Code is very slow.
- To measure the costs and which events reach a mod: `scripts/mod-probe/run.ps1` from a git checkout.
