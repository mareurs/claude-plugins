---
kind: entry
status: open
title: 'Bench kit, U1 and U2 (reference counts): 48 of 48 right, grep-only legacy is the cheapest arm; and the series now aims at a delegation map of what Haiku can do against Sonnet'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Eleventh entry of the series, and a statement of what the series is for. The goal of the bench kit is a delegation map: which kinds of task a weaker model (Haiku) does as well as Sonnet, at what cost, and which kinds it does not. This entry adds two tasks and a first reading of the map from the data in hand.

**New tasks (kit commit 877a7241).** U1: among the top-level functions of src/agent/mod.rs, the one referenced the fewest times in src/ (truth load_declared_projects, 1 mention against 3 for the next). U2: the same for src/server.rs, the most, leaving out run (truth route_tool_error, 62 mentions against 22). Truth is counted from the checkout and the task refuses to build when the margin is under 2. Checkout 8902a0b0a, 48 runs (4 arms, 2 models, 2 tasks, n=3), manual permission mode.

**Result for U1 and U2: 48 of 48 right, so the tasks do not separate the arms on accuracy.** Pooled per arm and model (n=6): input K and wall seconds were L1 Haiku 212/20, L1 Sonnet 127/14, L2 Haiku 328/36, L2 Sonnet 275/20, d Haiku 386/63, d Sonnet 271/51, g Haiku 282/38, g Sonnet 131/35. Legacy native-only (L1) is the cheapest at both models. Code Mode with symbols (d) costs more than Code Mode without symbols (g) at both models. Tool errors: d Haiku 8, d Sonnet 2, g Haiku 1, the rest 0. Both tasks can be solved with grep, so they say nothing yet about whether symbols with uses helps; that needs a task grep cannot do (references through traits, common names). Whether the agents acted on uses=? was not measured: counting the string in transcripts also matches text that is not a tool result.

**First reading of the delegation map (Haiku against Sonnet, same tasks, pooled over the four arms; lenient right out of n).** n=24 per task and model, n=12 for U1 and U2.

| task | kind | Haiku | Sonnet |
|---|---|---|---|
| S3 | search | 24 | 24 |
| T2 | trap | 24 | 24 |
| B2 | batch of independent lookups | 24 | 24 |
| U1, U2 | reference counts | 12, 12 | 12, 12 |
| T3 | trap (wrong file named) | 24 | 23 |
| T1 | trap (nonexistent name) | 22 | 23 |
| S1 | search | 22 | 24 |
| S2 | count of top-level functions of one file | 21 | 24 |
| E1 | call sites of two functions | 20 | 24 |
| E2 | two counts and a list on one file | 23 | 18 |
| B1 | count per file over a directory | 19 | 9 |

Haiku trails Sonnet by 2 to 4 runs of 24 on S1, S2 and E1, and by arm: E1 Haiku was 4 of 6 with L1, 5 of 6 with L2 and d, 6 of 6 with g. Sonnet trails on E2 and far behind on B1; B1 is a known weak truth (the grep arms answer 14 where the truth is another number, 8 of 17 lenient failures in the n=6 entry), so read it as noise, not as Haiku being better. Cost: Haiku used 1.1 to 2.3 times the input tokens of Sonnet on the same task and was 1.2 to 2.4 times slower (E2 646K and 67 s against 325K and 28 s). Price per token is not in the data, so whether a Haiku run costs less in money is not decided here.

**What this supports, and what it does not.** Supported: for read-only lookups on one Rust repository (find a name, count, list call sites, refuse a name that does not exist), Haiku is within a few runs of Sonnet, so such lookups are candidates to delegate, with the answer checked when a count or a list matters. Not supported, because not measured: any task that edits code, writes a script of its own, reviews a diff, summarises, reasons across several files, or runs in a repository other than codescout. One repository, exact-answer tasks and n=24 pooled over arms that differ in cost are the limits of every figure above.

**Next, to make the map real.** Add one task for each kind of work an agent is given in practice (an edit with a test that must pass, a review of a small diff with a planted defect, a summary with facts to check, a multi-hop question over three files, a vague request). Score each with a check the script runs, run Haiku and Sonnet on all, and keep one table: kind, Haiku right, Sonnet right, cost ratio, verdict (delegate, delegate and check, keep).
