# Task 5 report: tracker-hygiene D15 and hygiene-box

Status: DONE_WITH_CONCERNS. Commit dc9d0a12.

## What I made
- SKILL.md: D15 row after D14; Phase 2 `Layout` bullet; `D11, D13, D14 and D15 run every sweep.`; line 63 now `codescout box new <skill dir>/hygiene-box --title "Tracker hygiene sweeps"`.
- references/layout-notes.md (new, 810 B): input (three note shapes), evidence pair, fix `codescout-companion:box-layout`, sweep writes no move and no record, empty array is no finding.
- hygiene-box/readme.md: frontmatter gains `box: codescout`, `collection: hygiene` (summary unchanged).
- test_check.py: `BOX = "codescout/hygiene"`, path `docs/boxes/codescout/hygiene/{key}.md`.
- tracker-hygiene.test.sh: D15 row checks, layout-notes in the reference loop, layout-notes content checks, Phase 2 bullet, D15 sentence, Citation graph pointer, two moved-block needles, the `box new` grep without the address, and a real `box new <hygiene-box> --title X` stanza (asserts docs/boxes/codescout/hygiene/readme.md; SKIP without codescout).
- tests/lib/skill_call_legality.py (outside the brief's file list, REQUIRED): the extraction prefix of the tracker-hygiene `box new` line matched the old text (test failed "got 0, 1, 1"); changed it and 2 labels to `hygiene-box --title`. That case really runs the skill's line and now passes.

## Moved text
The `Citation graph` bullet (365 B) moved to a new last section `### Phase 2 citation graph` of references/catalog-repair.md. SKILL.md keeps `- **Citation graph:** \`references/catalog-repair.md\`, last section.` One deviation from verbatim: the moved text said "(`references/catalog-repair.md`, last section)", which would now point to itself; it reads `(section "Comparing \`counts.dangling\` across sweeps" above)`. Two needle tests (`A derived-index checkout has no`, the new heading) pin the move.

## Size
SKILL.md 15236 -> 15163 bytes (cap 15360).

## TDD Evidence
RED (before edits): `bash codescout-companion/skills/tracker-hygiene/tracker-hygiene.test.sh` -> `Passed: 107  Failed: 18` (layout-notes.md missing, D15 row absent, Citation block still in SKILL.md, box new grep none, box new stanza failed: "the template hygiene-box needs a key").
GREEN: same command -> `Passed: 126  Failed: 0`.
Other: hygiene pytest 11 passed (before and after); `bash codescout-companion/hooks/session-start.test.sh` -> Total 85 Pass 85 Fail 0, hook untouched; test-skill-call-legality 72/0 (was 64/1 after the SKILL edit, fixed as above); test-skill-positional-tokens 9/0; test-skill-frontmatter-yaml 40/0.
Verified with real binary in scratch git repo: `box new <hygiene-box> --title X` makes docs/boxes/codescout/hygiene/ (readme.md, scripts/). An explicit `codescout/hygiene` address still works too.

## Concerns
- references/migration.md:10 and references/tracker-hygiene-log-template.md:7 still show `box new <skill dir>/hygiene-box codescout/hygiene --title ...`; it still works, so I left them (outside the brief).
- The catalog-repair "last section" pointer wording is a small deviation from verbatim (above).
