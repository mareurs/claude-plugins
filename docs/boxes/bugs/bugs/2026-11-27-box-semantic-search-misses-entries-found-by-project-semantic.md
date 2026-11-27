---
kind: entry
status: open
title: Box semantic search misses entries found by project semantic search
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
status_since: 2026-11-27
---

**Summary:** The box-specific semantic read returned no entries for hits that project semantic search can find in the same collection.

**Symptom:** `memory(action="read", box="bugs", query="CS_TEST_SKIP leaks into the release runner synthetic fixtures")` returned `count: 0`. The CLI box semantic query also printed `0 entries of bugs ranked`.

**Reproduction:** Observed in `claude-plugins` at `1c86aa09c38f211f7ef0a1bde896e8691c41a922` with the installed Codescout 0.15.0 build from `52511c08f`. Run `codescout box bugs find --meaning 'CS_TEST_SKIP leaks into the release runner synthetic fixtures' --limit 2`. In the same workspace, run `semantic_search(mode="full", query="CS_TEST_SKIP leaks into the release runner synthetic fixtures", limit=4)`.

**Root cause:** Unconfirmed. The box-specific and project-wide semantic reads produced different results on the same title and workspace. A box listing, a text find and a direct document read could also find the entry.

**Evidence:** Project semantic search included `docs/boxes/bugs/bugs/2026-11-27-cs-test-skip-leaks-into-the-release-runner-s-synthetic.md`. `codescout box bugs find 'CS_TEST_SKIP leaks into the release runner' --all` found that title on disk. The MCP box query and the CLI semantic box query both returned no matches.

**Fix:** Pending.

**Tests added:** None. The reproduction checks all three read paths.

**Resume:** Trace the collection filter and document identifiers through `box_query`, then compare its retrieval request with project-wide semantic search for the same entry.
