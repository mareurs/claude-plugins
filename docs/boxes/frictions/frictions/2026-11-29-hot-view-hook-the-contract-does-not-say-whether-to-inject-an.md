---
kind: entry
status: fixed-verified
title: 'hot-view hook: the contract does not say whether to inject an exit-0 view with 0 hot entries'
closed: 2026-11-30
created: 2026-11-29
entry_kind: friction
log:
- '2026-11-29 inbox created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-11-30 inbox -> fixed-verified codescout:anonymous'
status_since: 2026-11-30
---

From the archived session log collection-hot-path-session-log (F-4, 2026-11-15; archived 2026-11-29). The cost is context at every session start with no signal.

`codescout hot-view` exits 0 for a collection with no hot entries and prints a header such as `hot view: l (...): 0 of 0 hot, 0 live. Scope: ...` (test `an_empty_collection_prints_zero_hot_and_exits_0` in `src/cli/hot_view.rs` of codescout). The contract covers only "shown" and "not shown". It does not say whether a hook should inject a view that lists nothing.

If the hook injects every exit-0 view, each session start carries one header line per quiet collection. If it drops them, the agent cannot tell "quiet" from "not checked" (ADR 2026-08-27-negative-results-name-their-scope rules against an unscoped zero).

Original proposal: drop a view whose header says `0 of`, and add one summary line naming the collections checked and saying none had hot entries. The log's Index row says "mitigated" while the body said open; the hook as it stands shows a view verbatim unless it is the header line alone (test `quiet_view_with_problems_is_shown_verbatim` in `codescout-companion/hooks/hot-view.test.mjs`). The open question is the contract wording, not the hook.

## Fix provenance

- **SHA:** bcc3ad52a8840ec6ec390a97407cb60077cbd796 (main)
- **patch-id:** 8f5763e7b8b1a20421b0c9f79b2c64655aab113b

## Closed

2026-11-30: The SessionStart hot-view contract now specifies that a zero-hot header on its own goes into the named quiet summary, while additional lines keep the view visible. Verified with `node codescout-companion/hooks/hot-view.test.mjs`, including `composes_the_documented_block` and `quiet_view_with_problems_is_shown_verbatim`.
