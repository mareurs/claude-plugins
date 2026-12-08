---
kind: entry
status: open
title: 'migrating-trackers: the fixture''s sidecar is not declared by its tracker, so inventory reports sidecar null and scenario S1 expects a sidecar fate that cannot appear'
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: low
status_since: 2026-12-07
---

**Summary:** `tests/lib/tracker-migration-fixture.sh` writes `docs/augmentations/docs-trackers-demo-log.yaml`, but `demo-log.md` does not declare it in its frontmatter.

**Symptom:** `codescout trackers inventory docs/trackers/demo-log.md --json` gives `"sidecar": null` (measured 2026-12-07). Scenario S1 of `tests/scenarios/migrating-trackers.md` expects "the sidecar fate" on the screen.

**Root cause:** codescout reports a sidecar only when the source declares it: `src/cli/trackers.rs` near line 313 (`retired_sidecar`), pinned by its test `a_sidecar_the_source_does_not_declare_is_not_its_sidecar`.

**Also to check:** an undeclared sidecar file stays behind after the move, and the skill does not tell the agent to look for one.

**Resume:** read what `retired_sidecar` expects in the frontmatter, then either declare it in the fixture or drop the sidecar from the fixture and from S1.
