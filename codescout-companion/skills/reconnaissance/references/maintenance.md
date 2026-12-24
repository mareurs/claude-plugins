# Skill maintenance

**Before you change `SKILL.md` or `seam-classes.md`,** run the two suites of the plugin repository on the current text and on yours, and compare the arms: `eval/fixtures/cc-reconnaissance` (the method and the box commands) and `eval/fixtures/cc-reconnaissance-seams` (the traps). Commands: `eval/README.md`. Frozen result: `eval/baselines/2026-12-24/reconnaissance/`.

**Before you add a trap,** write its case first and run the arm without the skill. A trap that the models avoid on their own does not go in. Take the case from a domain that the trap's text does not name; a case that repeats the example passes for the wrong reason.

**The suite holds cases for laws that have no trap in the text** (reuse of a helper, a window that spans a switch, a control arm behind a registry, real data, the identity of a probe): the models avoided those on their own, however often the boxes record them. Read the arm without the skill again when a new model ships.

**Before you change the description,** score the trigger strings again: `<codescout-repo>/docs/evals/reconnaissance-trigger.md` and `eval/routing/suite.yaml`.

**What the suites cannot see:** each case is one short question. They do not show whether an agent opens `seam-classes.md` in the middle of a long task. The recon boxes show that: look for entries that say a rule existed and did not fire.
