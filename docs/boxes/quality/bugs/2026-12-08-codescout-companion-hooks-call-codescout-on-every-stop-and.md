---
kind: entry
status: fixed
title: 'codescout-companion hooks call codescout on every Stop and session start whether or not there is anything to deliver: 0 active goal trackers, yet 731 and 910 goal finds in 3 days'
closed: 2026-12-15
created: 2026-12-08
entry_kind: bug
log:
- '2026-12-08 open created codescout:97821387-518c-4fff-b9c7-a07bac4fa3ef'
- '2026-12-15 open -> fixed codescout:f522a060-19ce-4dff-a28f-8b36c9246ed1'
severity: medium
status_since: 2026-12-15
---

**Summary:** Two companion hook paths call codescout on every event, whatever the state of the repository. Measured in the `usage.db` of codescout and report-poc, 2026-12-05 21:00 to 2026-12-08 21:00 UTC (rows `call:doc` and `call:box`).

**Symptom:**
1. `codescout-companion/hooks/goal-stop-hook.mjs:67` runs `codescout doc find --kind tracker --tag goal --status active --limit 5 --json` on every Stop. Both repositories have 0 active goal trackers (the same command, run by hand on 2026-12-08, returns `"count": 0`), so every call finds nothing.
   - codescout: 731 calls, 312 s in total, 427 ms on average.
   - report-poc: 910 calls, 195 s in total, 215 ms on average.
2. Session-start box calls (rows whose input carries `"caller":"hook"`; the hook sends `box --project <root> scratch list --json` and `box --project <root> --json`, see `codescout-companion/hooks/session-start.test.sh:750`):
   - codescout: 654 calls (329 `list scratch`, 325 `open`), 143 s; 34% of all `call:box` rows.
   - report-poc: 756 calls (379 `list scratch`, 288 `open bugs`, 89 `open`), 77 s; 45% of all `call:box` rows.
   Not checked: which of these outputs reach the agent's context, and how many bytes.

**Why now (Box v2):** codescout is redesigning boxes (decision `codescout:4effa5104`, refined in `codescout:8460db11a`; design doc to come at `docs/superpowers/specs/2026-12-08-box-v2-types-and-roles-design.md` in codescout). Box v2 splits collections into typed ledgers and staging collections (scratch, inbox, sprint, session logs), and default retrieval reads ledgers only. The operator reports noise in what agents receive; these hooks are the automatic half of it. The search half stays in the codescout design.

**Expected:** a hook that finds nothing to deliver costs no codescout call on most events (for example, it learns once that no goal tracker exists, or it reads a cheap marker), and what it delivers follows the Box v2 roles (ledgers, not drafts, unless the operator chose otherwise). The exact fix is open; the operator will take it in another session.

**Reproduction:** `sqlite3 <repo>/.codescout/usage.db "select count(*), sum(latency_ms) from tool_calls where called_at >= '2026-12-05 21:00' and tool_name='call:doc' and input_json like '%\"goal\"%'"`; the same with `tool_name='call:box' and input_json like '%\"caller\":\"hook\"%'`.

**Evidence record:** codescout box entry `2026-12-08-box-v2-evidence-what-agents-did-with-boxes-in-the-last-3` (codescout `be0055d38`).

## Progress 2026-12-14: a no-spawn prefilter for goal-stop-hook was built and not shipped

A prefilter that skips `codescout doc find` when no file can carry the `goal` tag was built and tested. It is saved on branch `wip/goal-stop-prefilter` (commit `d80875f3`, +196 lines in `goal-stop-hook.mjs` and `goal-stop-hook.matrix.test.sh`). It is provably safe (differential run over 42 repositories, seven mutations each killed by a test) but it does not pay:

- The candidate set must follow git (`git ls-files --cached --others --exclude-standard`, about 20-35 ms), then each `*.md` frontmatter is read. Reading dominates the cost.
- End to end, 5 runs each: claude-plugins (930 md) 118-125 ms before, 88-94 ms after; report-poc (2156 md) 155-160 ms before, 113-120 ms after; the codescout repo (5649 md) 196-209 ms before, **306-326 ms after** (slower).
- The codescout repo falls through anyway: `docs/superpowers/plans/2026-03-01-show-the-data-impl.md` opens with `---` and holds `**Goal:**` body lines before a later `---`, so the prefilter cannot prove "no tags" and pays scan plus spawn. That repo has the most Stop calls (731).
- Warm `codescout doc find` alone measures 105 ms (claude-plugins) and 165-185 ms (codescout repo), below the logged 215-427 ms averages; the logged figures probably include machine load.

**Decision:** do not ship. About 30-40 ms per Stop in a clean repository does not justify 89 lines of frontmatter parsing in a hook (CLAUDE.md IRON LAW: simplicity, one method per job).

**Resume:** the fix belongs on the codescout side: a cheaper `doc find`, or a negative answer for `--tag goal --status active` cached in the derived index. The SessionStart half of this bug (box calls) is untouched.

## Now

Measured with the rebuilt binary (target/release/codescout, 2026-12-15 09:14, contains the .gc-stamp string; gc once a day, commit 87040ffe2). `codescout doc find x --limit 1` in claude-plugins, 6 runs: 65-82 ms (before the fix: 115-230 ms). `codescout --version` in the same shell: 45-67 ms (22-35 ms earlier in the day, so the machine was busier; the gap between the two is about 20 ms). The fix holds. The open part stays as before: the prefilter decision of 2026-12-14 not to ship it stands.

## Closed 2026-12-15

Measured, 5 runs each, claude-plugins: `doc find --tag goal --status active` 71-75 ms (Stop); root view `box --project . --json` 226-334 ms and `scratch list --json` 24-63 ms (SessionStart, once per start, both shared or single). The SessionStart hook already shares one root view between the hot view and the earlier-sessions line. The one avoidable call is the root view on resume and compact (about 250 ms), asked only for the earlier-sessions line; the operator ruled not to skip it, so that line keeps reaching a compacted session. Closed as fixed.
