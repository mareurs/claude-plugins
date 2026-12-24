---
kind: entry
status: done
title: 'box-layout-spec: the 124-byte cap of tracker-hygiene/SKILL.md cannot hold D15 without cutting old text'
closed: 2026-12-24
created: 2026-12-10
entry_kind: friction
log:
- '2026-12-10 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
- '2026-12-24 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**What happened:** The spec `docs/superpowers/specs/2026-12-10-box-layout-skill-default-layout-design.md` (§ tracker-hygiene) says the cap of `codescout-companion/skills/tracker-hygiene/SKILL.md` stays 15360 bytes, with 124 left, and that D15 needs "one table row". Measured: the file is 15236 bytes (cap test `tracker-hygiene.test.sh:284`). The D14 row (`SKILL.md:117`) is 145 bytes alone. A D15 row of the same shape is 126 bytes, the Phase 2 line that runs the top-level `box check --json` is about 111 bytes, and `D11, D13 and D14` in `SKILL.md:124` grows by 5. The sum is about 242 bytes against 124 free. The row alone already exceeds the cap. Also, `box-layout/` has no `references/` folder, and its cap test (`box-layout.test.sh:47`) is `-lt 12288`, so the real margin is 1183 bytes, not 1184.

**What I did:** Nothing in the repository changed. I told the operator that the builder must cut or move about 120 bytes of existing `SKILL.md` text into `references/`, which the spec does not say, and that `box-layout/references/` must be made.

**Worth keeping:** A spec that keeps a byte cap must state the bytes it frees. Measure the new text before you promise that a cap stays.

## Closed

The work it describes has ended. The D15 row is in the skill and the file is under its cap.

Evidence: codescout-companion/skills/tracker-hygiene/SKILL.md:111
