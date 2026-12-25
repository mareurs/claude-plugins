---
kind: entry
status: inbox
title: 'tracker-hygiene D16: a sweep judges machine facts on the wrong host'
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
severity: med
status_since: 2026-12-25
---

**What happened:** the sweep of 2026-12-25 ran on the NVIDIA laptop. D16 listed entries of `runtime/runtime` titled "Linux workstation", which were measured on the AMD desktop. I checked them against the laptop and showed the operator false findings: containers "renamed" from `-amd` to `-gpu`, "five profiles, not four", a plugin list "out of date". The operator approved them. A comment in the codescout `docker-compose.yml` showed the second host before the edits were written.

**Cost:** one wrong approval screen; three proposed fixes changed after the approval.

**Proposed change:** `references/d16-collections.md`, in "Verify an entry": for an entry about a machine, first establish which host it was measured on (hostname, GPU, container names, kernel) and compare it with this one. On another host the verdict is keep, "not verifiable here". The entries should name their host.
