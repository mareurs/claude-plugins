---
kind: entry
status: open
title: 'Bench kit, fixture tasks F1 to F7 (fix, feature, rename, review, multi-hop, explain, vague bug), n=3, 168 runs: Haiku and Sonnet both 84 of 84 right, Haiku follows the answer shape better (82 against 70 strict) and costs 13 times less; no edge of Haiku found yet'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Twelfth entry of the series, the first of the delegation map (what Haiku can do against Sonnet). Seven tasks on a small fixture crate (benchlib/fixture/ledger, about 300 lines, 6 modules, no dependencies) that each run edits in its own copy. 168 runs: 7 tasks, 4 arms (L1 legacy native only, L2 legacy with codescout, d Code Mode with symbols, g Code Mode without), 2 models, n=3. Kit commits 14987eb4, c7ecdcdb, 72554860. Manual permission mode. Every score is a cargo test result or a fixed pattern, never a judgement.

**The tasks.** F1 fix a failing test without changing it (edit). F2 add a method, scored by a hidden test file (edit). F3 rename a method in 3 places (edit, refactor). F4 review an uncommitted diff of three changes and name the function with the planted defect, which the visible tests do not catch (read-only). F5 sum the waits of a retry schedule from defaults in two other files (multi-hop). F6 explain in at most eight lines how Order::total reaches the rounding of the tax, with 8 required facts (explain). F7 a vague report, "the discount is one cent short", fix it, scored by a hidden test (edit, vague). Each check was run on the starting copy (it must fail) and on a reference fix (it must pass) before the runs.

**Result: every kind of task was done right by both models.** Lenient score (the answer or the code is right): Haiku 84 of 84, Sonnet 84 of 84, in every arm. The strict score (the answer in the exact shape the prompt asked for, such as the name only or the number only): Haiku 82 of 84, Sonnet 70 of 84. Sonnet missed the strict shape mostly on F5 (3 of 12: it wrote the working and then the number, the prompt said the number only), on F4 (8 of 12) and once on F6 (more than 10 lines). So on this fixture Haiku followed the output-shape instruction better than Sonnet; if a script parses the answer, that matters.

| per task (12 runs per model) | Haiku strict/lenient | Sonnet strict/lenient |
|---|---|---|
| F1 fix a failing test | 12/12 | 12/12 |
| F2 add a method (hidden test) | 12/12 | 12/12 |
| F3 rename in 3 places | 12/12 | 12/12 |
| F4 review, planted defect | 10/12 | 8/12 |
| F5 multi-hop sum | 12/12 | 3/12 |
| F6 explain with 8 facts | 12/12 | 11/12 |
| F7 vague fix (hidden test) | 12/12 | 12/12 |

(Sonnet scores 12 of 12 lenient on F4, F5 and F6; the table shows strict then lenient only where they differ.)

**Cost, per run, pooled over the 7 tasks (n=84 per model).** Haiku: 5.1 requests, 223K input tokens, 1224 output tokens, 19 s, about 0.0069 USD. Sonnet: 3.3 requests, 133K input tokens, 428 output tokens, 12 s, about 0.0908 USD. So Haiku costs 13 times less in money (list prices of entry haiku-vs-sonnet-vs-opus), reads 1.7 times more tokens and takes 1.6 times longer. Per task the money ratio is between 11 and 15 (F7 0.0085 against 0.1019, the dearest for both). Haiku logged 33 tool errors (21 in d, 11 in g, 1 in L1), Sonnet 1.

**By arm, pooled (n=21 per cell), input K / USD / wall seconds.** Haiku: L1 152/0.0050/13, L2 216/0.0062/16, d 288/0.0085/25, g 237/0.0078/21. Sonnet: L1 115/0.0780/11, L2 157/0.0888/13, d 132/0.0988/13, g 129/0.0976/12. Legacy with native tools only (L1) is the cheapest arm for both models on these edit and read tasks; Code Mode costs Haiku 1.9 times the input of L1 and Sonnet 1.15 times.

**What this supports.** On a small crate, a Haiku run did a fix, a feature with a hidden test, a rename, a review with a planted defect, a three-file trace, an explanation and a vague bug report as well as a Sonnet run did, at 1 over 13 of the price, with the arm of least overhead (L1) the cheapest. These are candidates to delegate to Haiku, with the answer shape stated in the prompt.

**What it does not support, and the limit of this entry.** The tasks are too easy to find the edge: nothing failed, so the boundary of Haiku is not found. The fixture has 300 lines and one idea per task; the codescout tasks of the earlier entries (a file of 5846 lines, a count over many files) are where Haiku trailed Sonnet by 2 to 4 runs of 24. Not measured: more than one file changed at once with a trap, a spec with two readings, a bug whose cause is far from its symptom, a task over a large file, a language other than Rust, and Opus. The n=3 per cell says "no failure in 3", not "never fails".

**Next.** Harder fixtures that can make Haiku fail: a second, larger crate; a rename that has a decoy with the same name; a fix whose test passes for a wrong reason; an ambiguous spec that must be reported, not guessed. Keep the checks as tests so the score stays mechanical.
