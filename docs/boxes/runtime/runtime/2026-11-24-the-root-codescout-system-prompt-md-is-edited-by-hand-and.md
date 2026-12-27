---
kind: entry
status: open
title: The root .codescout/system-prompt.md is edited by hand and refresh_prompt is never run on it
anchors:
- '.codescout/system-prompt.md sha256:38f8703837ed6122552ce2313ab8320e2080cd711182443b7bba8394d95e313d'
created: 2026-11-24
entry_kind: decision
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-27 open confirmed codescout:8be1f019-5144-4ade-800f-60c84abd9d46'
- '2026-12-12 open confirmed codescout:6a1812b9-9030-4cc7-b643-d3635ab5af6c'
- '2026-12-20 open confirmed codescout:1c3ea741-8189-4fcc-a66e-2d73829848bf'
- '2026-12-27 open confirmed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-27
topics:
- system-prompt
---

**What:** the file is curated; `onboarding(action="refresh_prompt")` regenerates from templates and may flatten it (`RM-26`, unsettled).

**Why it matters:** the subagent bootstrap tells every subagent to read this file by path.

**Next step:** settle `RM-26` by running a refresh against a copy and diffing.

## Reaffirmed

2026-11-27: 2026-11-27: checked against 981ff9d. The commit edited the file by hand (two lines: the marketplace key and the release profile rule); the decision holds. [[repo-remediation-backlog:RM-26]] stays unsettled: no refresh has been run against a copy.

2026-12-12: 2026-12-12: checked the diff 8d7105f..223b2f2e. The file was edited by hand (hook entry points now name register.ts and codex-hooks.json, the marketplace-key line, and the release-profile rule now points to .env); no refresh_prompt output appears in it. The decision holds; RM-26 stays unsettled.

2026-12-20: checked 223b2f2e..HEAD of .codescout/system-prompt.md (commits 9900773a, 3957f5ff, 75e66879, all 2026-12-14). The file was edited by hand again: semantic_search became search_by_description, the call_graph steps were folded into references plus grep, and the buddy line now says "codescout-companion and buddy hooks always exit 0". No refresh_prompt output appears in it and no commit since 2026-12-12 mentions a refresh. The decision holds. RM-26 stays unsettled (docs/trackers/repo-remediation-backlog.md: mitigated 2026-10-27, the flattening question not settled, no refresh run against a copy).

2026-12-27: 2026-12-27: the file was rewritten by hand against the code (4.1 to 2.3 KB). The rule is unchanged.
