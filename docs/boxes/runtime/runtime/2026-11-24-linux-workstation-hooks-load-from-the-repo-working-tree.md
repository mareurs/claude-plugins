---
kind: entry
status: open
title: 'Linux workstation: a directory-source marketplace loads hooks and skills from the repo working tree'
created: 2026-11-24
entry_kind: measurement
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-12-23 edited:title codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
status_since: 2026-11-24
topics:
- machine-linux
---

- `sdd-misc-plugins` is a `directory` source whose `installLocation` is this checkout. Claude Code 2.1.357
  loads such a marketplace **in place**: hooks and skills come from the working tree. A skill is read when
  a session starts; a hook edit reaches the next call or reload.
- `installPath` in each profile is still that profile's cache dir. `install`, `update` and `release.sh`
  write it, `code-status` reads buddy from there, and `check-profile-parity.sh` demands it.
- Codex and a git-source install serve a versioned copy, so a release is what reaches them.
- Measurements and the older behaviour (2.1.332 served skills from the cache): memory
  `plugin-load-channels`.

**Valid:** conditional — the marketplace source changes, or a Claude Code version changes in-place loading
