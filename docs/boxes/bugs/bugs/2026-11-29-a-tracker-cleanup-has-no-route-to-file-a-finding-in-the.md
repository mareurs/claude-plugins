---
kind: entry
status: open
title: A tracker cleanup has no route to file a finding in the repository that owns it; two such findings sat open in other repos' session logs
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: low
status_since: 2026-11-29
---

**What happens:** the 2026-11-29 session-log hygiene sweep (skills `tracker-hygiene` and `migrating-trackers` in spirit: classify, promote, archive) met findings whose owner is another repository. The operator's rule for that sweep was "promote only inside the log's own repo", and neither skill names a route for a cross-repo finding, so both were left as "open for the operator" in the archive reason, where nobody reads them.

**The two instances (state checked 2026-11-29):**
- `backend-kotlin` `docs/trackers/archive/issue-sweep-session-log.md` F-12 (2026-11-07, med): the codescout `tracker-conventions` guide listed `fixed` as a bug status, while backend-kotlin's gate (`scripts/check_issue_frontmatter.py`, `docs/issues/_TEMPLATE.md`) requires `closed`; a `status: fixed` reached `origin/master`. Today `~/work/claude/codescout/src/prompts/guides/tracker-conventions.md` contains no word `fixed`, so the guide side is probably fixed; not verified against the commit that changed it.
- `claude-plugins` `docs/trackers/archive/repo-hygiene-session-log.md` F-7 (2026-11-07, high, architectural): native stdio did not transport issued callback receipts (spec `2026-11-07-native-execution-provenance-design`). Owner: codescout. Its state today is not verified.

**Expected:** a cleanup that meets a finding owned by another repository either files it there (`codescout box --project <owner repo> <box> add …`, after a duplicate search) or stops and asks the operator in one line; and the skills that run cleanups say which. The archive reason is not a place a finding can wait.

**Origin:** operator, 2026-11-29: "create an issue in claude-plugins about it".
