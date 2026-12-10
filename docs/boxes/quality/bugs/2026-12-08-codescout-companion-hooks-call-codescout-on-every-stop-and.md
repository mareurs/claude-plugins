---
kind: entry
status: open
title: 'codescout-companion hooks call codescout on every Stop and session start whether or not there is anything to deliver: 0 active goal trackers, yet 731 and 910 goal finds in 3 days'
created: 2026-12-08
entry_kind: bug
log:
- '2026-12-08 open created codescout:97821387-518c-4fff-b9c7-a07bac4fa3ef'
severity: medium
status_since: 2026-12-08
---

**Summary:** Two companion hook paths call codescout on every event, whatever the state of the repository. Measured in the `usage.db` of codescout and MRV-poc, 2026-12-05 21:00 to 2026-12-08 21:00 UTC (rows `call:doc` and `call:box`).

**Symptom:**
1. `codescout-companion/hooks/goal-stop-hook.mjs:67` runs `codescout doc find --kind tracker --tag goal --status active --limit 5 --json` on every Stop. Both repositories have 0 active goal trackers (the same command, run by hand on 2026-12-08, returns `"count": 0`), so every call finds nothing.
   - codescout: 731 calls, 312 s in total, 427 ms on average.
   - MRV-poc: 910 calls, 195 s in total, 215 ms on average.
2. Session-start box calls (rows whose input carries `"caller":"hook"`; the hook sends `box --project <root> scratch list --json` and `box --project <root> --json`, see `codescout-companion/hooks/session-start.test.sh:750`):
   - codescout: 654 calls (329 `list scratch`, 325 `open`), 143 s; 34% of all `call:box` rows.
   - MRV-poc: 756 calls (379 `list scratch`, 288 `open bugs`, 89 `open`), 77 s; 45% of all `call:box` rows.
   Not checked: which of these outputs reach the agent's context, and how many bytes.

**Why now (Box v2):** codescout is redesigning boxes (decision `codescout:4effa5104`, refined in `codescout:8460db11a`; design doc to come at `docs/superpowers/specs/2026-12-08-box-v2-types-and-roles-design.md` in codescout). Box v2 splits collections into typed ledgers and staging collections (scratch, inbox, sprint, session logs), and default retrieval reads ledgers only. The operator reports noise in what agents receive; these hooks are the automatic half of it. The search half stays in the codescout design.

**Expected:** a hook that finds nothing to deliver costs no codescout call on most events (for example, it learns once that no goal tracker exists, or it reads a cheap marker), and what it delivers follows the Box v2 roles (ledgers, not drafts, unless the operator chose otherwise). The exact fix is open; the operator will take it in another session.

**Reproduction:** `sqlite3 <repo>/.codescout/usage.db "select count(*), sum(latency_ms) from tool_calls where called_at >= '2026-12-05 21:00' and tool_name='call:doc' and input_json like '%\"goal\"%'"`; the same with `tool_name='call:box' and input_json like '%\"caller\":\"hook\"%'`.

**Evidence record:** codescout box entry `2026-12-08-box-v2-evidence-what-agents-did-with-boxes-in-the-last-3` (codescout `be0055d38`).
