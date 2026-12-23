---
kind: entry
status: done
title: A leftover session-bridge/mcp-server/target (439 MB) was copied into the Codex plugin cache by the 2026-12-23 reinstall
closed: 2026-12-23
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> done codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
source: Codex plugin reinstall, 2026-12-23
status_since: 2026-12-23
topics:
- plugins
---

**What is open:** `session-bridge/mcp-server/target` (439 MB, dated 2026-12-19, git-ignored) is left in the checkout from a cargo run without `CARGO_TARGET_DIR`. The reinstall through `sync-codex.py` ran `codex plugin add`, so `~/.codex/plugins/cache/sdd-misc-plugins/session-bridge` is 473 MB. It also fails `tests/test-session-bridge-build-target.sh`. Not measured: whether `hooks/list` stalls at this size.

The runtime entry [[2026-11-26-codex-on-this-machine-codex-plugin-add-session-bridge-copies]] says never to run `plugin add` for session-bridge; its bug [[2026-11-26-session-bridge-codex-plugin-add-copies-the-whole-plugin-dir]] is fixed since 0.4.3, so the entry is out of date.

**Done when:** the leftover `target/` is removed or moved, `./scripts/sync-codex.py session-bridge <version>` has re-copied the plugin, the Codex cache holds no `mcp-server/target`, and the runtime entry says what is true now.

**From:** the profile parity repair ([[2026-12-23-check-profile-parity-sh-fails-with-25-problems-three]])

## Closed

2026-12-23: target/ deleted, session-bridge re-copied with sync-codex.py (cache 1.3 MB), build-target test 6/6, parity holds; runtime entry corrected.
