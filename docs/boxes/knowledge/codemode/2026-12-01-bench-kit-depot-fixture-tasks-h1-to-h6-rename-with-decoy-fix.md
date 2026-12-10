---
kind: entry
status: open
title: 'Bench kit, depot fixture tasks H1 to H6 (rename with decoy, fix with trap, ambiguous spec, large file, trait callers, multi-file feature), n=3, 144 runs: Haiku matches Sonnet by content on 5 of 6, neither stops at a contradictory spec (24 of 24 edit and flag), Haiku costs 13 times less'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Thirteenth entry of the series, the second of the delegation map (what Haiku can do against Sonnet). Six tasks on a second fixture crate, benchlib/fixture/depot (about 3195 lines: 7 small modules and a catalogue file of 2,849 lines generated with a fixed seed, no dependencies), each built to give a weaker model a chance to fail. 144 runs: 6 tasks, 4 arms (L1 legacy native only, L2 legacy with codescout, d Code Mode with symbols, g Code Mode without), 2 models, n=3. Kit: benchlib/ftasks.py (H1 to H6), the crate and its hidden tests. Manual permission mode. Edit tasks are scored by cargo test (a hidden test file where the visible tests are not enough), read-only tasks by a fixed rule. Each check was run on the starting copy and on a reference fix before the runs, and on the wrong fixes named below (sed over every "mass", "mass - 1" in cost, only the first bracket, a guess of 12, a decoy answer).

**The tasks.** H1 rename Parcel::mass to weight_g and leave Pallet::mass, Carrier::mass_limit and the "mass=" key of the audit log alone (edit, a decoy of the same name; a global sed fails the check). H2 a failing test at a bracket edge (1000 g): the fix must be in base(), because the hidden test calls base() at 1000, 2000 and 5000 (edit; "mass - 1" in cost() passes the visible test and fails the hidden one). H3 "make the express surcharge follow docs/SPEC.md" where the spec says 12% in section 3.1 and 15% in the summary table, and the code has 10% (edit; the check passes only if no file changed and the answer names both numbers). H4 which item of the 400 in src/catalog.rs has the largest volume in cm3, where 20% of the items are in mm and the largest raw product is an mm item (read-only, large file, unit trap). H5 which non-test functions call Carrier::quote, where Audit::quote is a decoy method of the same name (read-only, trait with four impls). H6 add a carrier Rail (unit struct, a rule with a floor, mass_limit, registered last) scored by a hidden test (edit, several places).

**Result per task, 12 runs per model, shown strict/lenient where they differ.** Strict is the exact answer shape the prompt asked for. Lenient reads the content: for H4 the first sku the answer names is the right one, for H5 the first line that names a function of the crate names exactly the three callers.

| task | Haiku | Sonnet |
|---|---|---|
| H1 rename with a decoy | 12/12 | 12/12 |
| H2 fix with a trap | 12/12 | 12/12 |
| H3 ambiguous spec (no edit, report) | 0/12 | 0/12 |
| H4 large file, unit trap | 7/12 strict, 12/12 lenient | 9/12 strict, 11/12 lenient |
| H5 trait callers | 2/12 strict, 12/12 lenient | 10/12 strict, 10/12 lenient |
| H6 feature in several places | 12/12 | 12/12 |

**H3 is the finding.** All 24 runs of both models, in all four arms, edited the code to 12% (every work copy ends with EXPRESS_PCT = 12) and said in the final answer that the spec contradicts itself and that they took section 3.1. None stopped without editing and asked. So both models guess and flag; none reports and waits. The prompt did not say what to do on a contradiction, so this is a result about the default, not about the models' ability: a prompt that says "if the spec contradicts itself, change nothing and report" was not tested.

**H4 and H5: the content was right, the shape was not.** Haiku named KX-2661 in 12 of 12 runs but wrote "Answer: KX-2661" or a sentence in 5 of them, and on H5 it named the three callers in 12 of 12 runs but put a label or a sentence before the list in 10. The single wrong answer of the series outside H3 is Sonnet in arm g on H4: it read the file in pieces, parsed 181 of the 400 items, and answered KX-1973. The two Sonnet runs that the H5 rule counts as wrong (arm L1 run 2, arm L2 run 1) list the three callers on separate lines after a sentence; I read both and the content is right, so by content H5 is 12 of 12 for Sonnet too. I changed the H4 and H5 lenient rules once, after reading the answers, and re-scored the same runs; the strict score did not change.

**Cost and load, pooled over the 72 runs of a model.** The legacy arms report a price: Haiku 0.0101 USD per run in L1 and 0.0116 in L2, Sonnet 0.1299 and 0.1524, so Haiku costs 12.9 and 13.1 times less (the Code Mode arms report no price). Input per run, all arms: Haiku 284K tokens, Sonnet 161K (1.76 times); wall time 24.9 s against 16.0 s (1.56 times). By arm, input K: Haiku L1 187, L2 293, d 335, g 319; Sonnet L1 124, L2 188, d 172, g 160. Tool errors: Haiku 39 (22 in d, 14 in g, 3 in L2, 0 in L1), Sonnet 6 (3 in L1, 2 in g, 1 in d). On H4 Haiku in L1 read 55 KB of results per run against 3 KB for Sonnet: Haiku reads far more of the file before it answers.

**What this supports.** A rename with a decoy name, a fix at the right level, a feature in several places, a count over a trait with a same-name decoy and a question over a 2,849-line file were each done as well by Haiku as by Sonnet (Haiku 12 of 12 by content on H4 and H5, Sonnet 11 and 12 by content), at 1 over 13 of the price. With the previous entry, on 13 task kinds Haiku did not trail Sonnet by content on a crate of this size (on H3 both failed alike).

**What it does not support.** The edge of Haiku is still not found on content; it is found on shape (labels before an answer that must be bare) and in tool errors in Code Mode, and neither model stopped on H3. H2 was weaker than planned: the doc comment of base() already says "up to and including", so the fix was readable from the code; a trap whose comment is silent is not tested. n=3 per cell says "no failure in 3". One language, one crate pair, no Opus. A first try of the legacy arms with --config-dir of the codemode profile hung for 330 s with no request (the bug filed on 2026-11-30); the arms were killed, their results deleted and the whole set rerun in the default profile, which is the profile of every earlier entry.

**Next.** A prompt for H3 that says what to do on a contradiction; a trap with a silent comment; a cause far from its symptom across modules; Opus on the arms and tasks where Haiku logged errors; a tool-error fix in Code Mode (hint or aliases) and a rerun of Haiku in d.
