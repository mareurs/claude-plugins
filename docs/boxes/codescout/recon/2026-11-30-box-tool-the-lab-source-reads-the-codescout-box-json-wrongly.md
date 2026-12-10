---
kind: entry
status: open
title: 'box-tool: the lab source reads the codescout box JSON wrongly in four places'
created: 2026-11-30
entry_kind: friction
log:
- '2026-11-30 open created codescout:3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08'
status_since: 2026-11-30
---

**What happened:** The plan (docs/superpowers/plans/2026-11-30-box-tool-companion.md) ports the lab source, which assumes: (1) the root `--json` collections are named by `c.key ?? c.address`, but `key` is the bare name (`scratchpad`) and only `address` (`knowledge-log/claude-mod-session-log`) is unique; (2) `status:"all"` with a query needs `find --all` (the plain find leaves out terminal entries: `not_searched.terminal: 55` on `bugs`), and the lab passes `--all` to `list` only; (3) `find` hits carry no `box` field, so with no box key the result's `box` stays empty; (4) an unknown box answers `{shown:false, not_shown:"…"}`, not an `error` field.

**What I did:** Edited Task 1 of the plan: use `address`, pass `--all` to both verbs, derive `box` from `docs/boxes/<box>/<collection>/` in the path, read `not_shown`. Each has a test line.

**Worth keeping:** A port of lab code is scouted against the real output of the CLI it wraps, not against the lab's reading of it.
