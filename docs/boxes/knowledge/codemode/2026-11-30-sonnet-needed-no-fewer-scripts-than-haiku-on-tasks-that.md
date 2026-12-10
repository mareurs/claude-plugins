---
kind: entry
status: open
title: 'Sonnet needed no fewer scripts than Haiku on tasks that compose symbols or references: 14 to 24 against 8 to 23, with more shape probing'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: '15 more subagents in this Code Mode session on 2026-11-30: Sonnet on tasks C, H, I and K, Haiku on the new task K; 3 runs each'
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- composition
- models
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** same tasks as the two facts of the same day, plus K (the top-level Function of register.ts that is used the most, by name, span and count; the agents' answer fmtCall 6 8 came from the references tool in all six runs; an rg word count gives other numbers because it counts comments and the word "guard", so the references tool is the reference). All 15 answers were right; Sonnet answers: C readViaShell 24 and sweepAlive 25, H the same plus counts 1, I register.ts, K fmtCall 6 8.

**Scripts per run (mean):** C Haiku 14, 6, 8 (9.3), Sonnet 6, 4, 8 (6.0). H Haiku 10, 8, 15 (11.0), Sonnet 18, 8, 16 (14.0). I Haiku 6, 6, 8 (6.7), Sonnet 6, 6, 4 (5.3). K Haiku 23, 14, 14 (17.0), Sonnet 23, 24, 14 (20.3). J (Haiku only, shell loop) 6, 4, 2.

**Where the scripts went:** K and H, the tasks that join a symbols result with a second lookup, cost the most for both models. Both probed the shape (typeof, Object.keys, summary, output_id), then parsed the prose of symbols, then fetched the second lookup one file range at a time with read_file on a buffered handle (13 to 16 read_file calls in two Sonnet K runs, 4 in Haiku K run 1) or called references per symbol (22 calls in Haiku K run 3). Nested result bytes against what the model saw (rough): K Sonnet 132/55 KB, 91/17, 44/12; K Haiku 54/41, 97/16, 28/20; H Sonnet 66/20, 19/13, 67/14. Errors: Sonnet H run 2 had 2, Sonnet K run 3 one, Haiku K run 1 one.

**What it means:** a stronger model did not remove the shape probing on symbols, and used more scripts on the two composing tasks (H and K: 14.0 and 20.3 against 11.0 and 17.0); on single list lookups (C, I) it used fewer (6.0 and 5.3 against 9.3 and 6.7). The cost sits in the result shape and the lack of a way to ask one question over a whole file (all functions with their reference counts), not in the model. Baseline for a flagged build: C, H, I, K at n=3 on two models.
