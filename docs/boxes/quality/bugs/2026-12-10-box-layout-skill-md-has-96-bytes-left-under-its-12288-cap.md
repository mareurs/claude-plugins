---
kind: entry
status: fixed
title: 'box-layout SKILL.md has 96 bytes left under its 12288 cap: raise the cap or refactor the skill'
closed: 2026-12-11
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
- '2026-12-11 open -> fixed codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
severity: medium
status_since: 2026-12-11
---

**What happens:** `codescout-companion/skills/box-layout/SKILL.md` is 12192 bytes. The cap is 12288, checked only by `box-layout.test.sh:56` (`[ "$SIZE" -lt 12288 ]`), so 96 bytes are free. The cap came with the skill's first brief (`task-2-brief.md` of the tracker-skills-split run: "`SKILL.md` < 12288 bytes"). The file has grown from 10114 to 11121 bytes (that run's `final-fixes-report.md`) and to 12192 now. The parent spec of the default-layout work counted 1184 bytes left; that work and its review wave used about 1000 of them.

**Why it costs:** every change to the skill must first move other text into `references/execute.md` and repoint its phrase tests from `has`/`hasline` to `hasref`/`hasrefline`. The default-layout work did this twice (the `not_a_box` paragraph moved in the final-review wave). The next plan, `docs/superpowers/plans/2026-12-10-box-layout-record-timing-and-rejected-notes.md`, must move the § 7 field-list paragraph before it can add one rule. `tracker-hygiene/SKILL.md` has the same pressure: 15176 of 15360 bytes, 184 free (see the recon entry about its 124-byte cap).

**Two ways out, not decided:**
- Raise the cap in `box-layout.test.sh` (and the specs that quote it). Cheap. The skill text is read in full at load, so a larger cap costs every session that loads it (IRON LAW 4, token economy).
- Refactor: keep in `SKILL.md` only the steps an agent needs before it reads a reference, and move the rule tables (target grammar, record field list, close rule) to `references/`. Costs one more file read per run and a round of test repointing; it removes the cap as a recurring constraint.

**Decide before:** the next feature that adds a rule to `box-layout`. Measure first how many bytes `SKILL.md` needs for the steps alone.

## Closed

Fixed by refactor, the cap stays 12288 (merge 58ca484a, 2026-12-11): the four per-finding paragraphs of section 2 moved word for word to references/findings.md, with a pointer that names its four triggers. SKILL.md is 11903 bytes, 385 free. The size-cap test is now at box-layout.test.sh:65. Note for the next feature: 385 bytes are free; the section 1 measurement text took 655 bytes. Plan: docs/superpowers/plans/2026-12-11-box-layout-skill-diet-and-survey-order.md.
