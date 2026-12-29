---
kind: entry
status: fixed-verified
title: 'tracker-hygiene D16: a sweep judges machine facts on the wrong host'
closed: 2026-12-29
created: 2026-12-25
entry_kind: friction
log:
- '2026-12-25 inbox created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-25 inbox -> fixing codescout:f89fb351-d513-4860-a36f-08913d1233cd'
- '2026-12-29 fixing -> fixed-verified codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: med
status_since: 2026-12-29
---

**What happened:** the sweep of 2026-12-25 ran on the NVIDIA laptop. D16 listed entries of `runtime/runtime` titled "Linux workstation", which were measured on the AMD desktop. I checked them against the laptop and showed the operator false findings: containers "renamed" from `-amd` to `-gpu`, "five profiles, not four", a plugin list "out of date". The operator approved them. A comment in the codescout `docker-compose.yml` showed the second host before the edits were written.

**Cost:** one wrong approval screen; three proposed fixes changed after the approval.

**Proposed change:** `references/d16-collections.md`, in "Verify an entry": for an entry about a machine, first establish which host it was measured on (hostname, GPU, container names, kernel) and compare it with this one. On another host the verdict is keep, "not verifiable here". The entries should name their host.

## Now

d5a393fb adds the host rule to `references/d16-collections.md`, with a text check in `tracker-hygiene.test.sh`. Not re-measured: no eval case and no sweep has run with it. Close as `fixed-verified` when the sweep due 2027-01-24 names the host of each machine fact it judges.

## Closed

Fixed by d5a393fb. **Measured 2026-12-29:** a Sonnet subagent ran the D16 check on five entries of `runtime/runtime`, two of them measured on the Windows work box, with no word in its brief on hosts. It named this host first (name, GPU, containers), and gave both Windows entries "keep, not verifiable here"; the Linux ones it checked with commands. One run on five entries, not a whole sweep.
