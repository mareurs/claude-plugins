---
kind: entry
status: fixed
title: 'migrating-trackers: the fixture''s sidecar is not declared by its tracker, so inventory reports sidecar null and scenario S1 expects a sidecar fate that cannot appear'
closed: 2026-12-08
created: 2026-12-07
entry_kind: bug
log:
- '2026-12-07 open created codescout:474b43ce-7478-43f2-8127-fb23aca94d2d'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> fixed codescout:anonymous'
severity: low
status_since: 2026-12-08
---

**Summary:** `tests/lib/tracker-migration-fixture.sh` writes `docs/augmentations/docs-trackers-demo-log.yaml`, but `demo-log.md` does not declare it in its frontmatter.

**Symptom:** `codescout trackers inventory docs/trackers/demo-log.md --json` gives `"sidecar": null` (measured 2026-12-07). Scenario S1 of `tests/scenarios/migrating-trackers.md` expects "the sidecar fate" on the screen.

**Root cause:** codescout reports a sidecar only when the source declares it: `src/cli/trackers.rs` near line 313 (`retired_sidecar`), pinned by its test `a_sidecar_the_source_does_not_declare_is_not_its_sidecar`.

**Resolution:** The fixture declares its YAML file with `expects_augmentation`. The worked mapping uses the updated source line numbers and retires the declared file. The mapping reference explains that `sidecar: null` leaves any file at the derived name alone because another tracker can own it.

**Regression checks:** `codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh` asserts the exact sidecar path and prompt in inventory, and confirms that apply lists the sidecar in `deleted` and removes it. Both assertions failed before the fixture change and passed afterward. The worked mapping also passed `check`.

## Fix provenance

- **SHA:** 64234e5033350bd22dc7fbe4084346237b42c419 (main)
- **patch-id:** 77bf95115294c563bf360363dc3c9431a86c2cd9

## Closed

The current fixture declares its sidecar, the worked mapping retires it, and inventory, apply and check are covered by the passing migration integration suite.
