---
kind: entry
status: fixed
title: Box semantic search misses entries found by project semantic search
closed: 2026-11-27
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
- '2026-11-27 edited:no_fix_commit codescout:anonymous'
- '2026-11-27 open -> fixed codescout:anonymous'
no_fix_commit: Local derived vector index rebuilt with librarian reindex; no source change was needed.
status_since: 2026-11-27
---

**Summary:** The box-specific semantic read returned no entries for hits that project semantic search can find in the same collection.

**Symptom:** `memory(action="read", box="bugs", query="CS_TEST_SKIP leaks into the release runner synthetic fixtures")` returned `count: 0`. The CLI box semantic query also printed `0 entries of bugs ranked`.

**Reproduction:** Observed in `claude-plugins` at `1c86aa09c38f211f7ef0a1bde896e8691c41a922` with the installed Codescout 0.15.0 build from `52511c08f`. Run `codescout box bugs find --meaning 'CS_TEST_SKIP leaks into the release runner synthetic fixtures' --limit 2`. In the same workspace, run `semantic_search(mode="full", query="CS_TEST_SKIP leaks into the release runner synthetic fixtures", limit=4)`.

**Root cause:** The checkout had opted in to the derived document index, but none of its 7,095 chunks had a vector for the current model. The box query uses that index through doc find. Project-wide semantic search uses a separate index.

**Evidence:** Project semantic search included `docs/boxes/quality/bugs/2026-11-27-cs-test-skip-leaks-into-the-release-runner-s-synthetic.md`. `codescout box bugs find 'CS_TEST_SKIP leaks into the release runner' --all` found that title on disk. The MCP box query and the CLI semantic box query both returned no matches.

**Fix:** Run librarian reindex at project scope to populate the derived vector store. The completed run covered all 7,095 chunks with zero reported derived embedding errors.

**Tests added:** None. The reproduction checks all three read paths.

**Resume:** If this recurs, compare the semantic coverage from doc find with the result of a project-scoped librarian reindex.

## Closed

Verified with the installed CodeScout through live MCP and the CLI. The original bugs query returns the CS_TEST_SKIP entry first on both paths, and the previously empty runtime query also returns entries through MCP. The last scoped doc response after reindex reported 7,095 of 7,095 chunks embedded.
