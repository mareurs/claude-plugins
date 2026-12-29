---
kind: entry
status: promoted
title: 'Codex on this machine: session-bridge plugin add copies the whole plugin dir, so a leftover mcp-server/target goes with it'
closed: 2026-12-29
created: 2026-11-26
entry_kind: note
log:
- '2026-11-26 open created codescout:ce0a6936-5650-4ce2-bd20-10d01f955692'
- '2026-11-27 edited:topics codescout:8be1f019-5144-4ade-800f-60c84abd9d46'
- '2026-12-23 edited:title codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-29 open -> promoted codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
topics:
- machine-linux
---

`codex plugin add session-bridge@sdd-misc-plugins` copies the whole plugin dir. `session-bridge/build.sh`
builds into `~/.cache/session-bridge/target`, so the dir is about 1 MB and `plugin add` is fine
(fixed in 0.4.3, bug 2026-11-26-session-bridge-codex-plugin-add-copies-the-whole-plugin-dir).

A `cargo` run without `CARGO_TARGET_DIR` leaves `mcp-server/target` in the checkout, and `plugin add`
copies it (measured 2026-12-23: 439 MB). Delete it before an install;
`tests/test-session-bridge-build-target.sh` fails while it exists.

**Valid:** conditional — the build stops using `CARGO_TARGET_DIR` outside the plugin, or Codex stops copying the whole dir

## Closed

**Promoted to:** `session-bridge/scripts/build.sh` (its header gives the rule and the reason) and `tests/test-session-bridge-build-target.sh` (fails while `mcp-server/target` exists, and `tests/run-all.sh` runs it). Checked 2026-12-29: no `target/` in the plugin directory. Not checked again: that Codex still copies the whole directory.
