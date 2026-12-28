---
kind: entry
status: open
title: 'Lessons of the benchmark series: what Haiku can take, what to put in its prompt, how the measurement went wrong, how to rerun it (scripts/README.md)'
created: 2026-12-01
entry_kind: lesson
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

The lessons of the benchmark series (entries 1 to 14), in one place, so that the next series starts from them. The kit is in scripts/ of this collection; scripts/README.md says how to run it. Find the numbers with: codescout box knowledge/codemode find bench.

**What to delegate to Haiku (the map so far).** On two small Rust crates (ledger 300 lines, depot 3195 lines, one 2849-line data file) Haiku 5.5 did as well by content as Sonnet 5.5 on 13 task kinds, at about 1 over 13 of the price (12.9 to 13.1 on the legacy arms): fix a failing test, add a method or a feature in several places (hidden test), rename with a same-name decoy, fix at the right level, review a diff for a planted defect, sum over three files, explain a call chain with 8 required facts, fix a vague bug report, find the maximum in a 400-item table with a unit trap, list the callers of a trait method with a decoy. Where Haiku trailed Sonnet: the codescout tasks on a file of 5846 lines and a count over many files (2 to 4 runs of 24 on S1, S2, E1).

**What it costs.** Haiku reads more: 1.76 times the input tokens and 1.56 times the wall time of Sonnet on the depot series; it logs more tool errors in Code Mode (39 against 6 on depot; 33 against 1 on ledger), nearly all in the Code Mode arms d and g, none in L1. The cheapest arm for both models on edit and read tasks is L1 (native Bash, Read, Edit, Write); Code Mode costs Haiku 1.9 times the input of L1.

**What to put in the prompt of a delegated task.** (1) The exact answer shape ("the name only"): Haiku wrote a label such as "Answer:" before a bare answer in 15 of 24 H4 and H5 runs (content right, shape wrong); On the ledger tasks the strict shape failed more for Sonnet (70 of 84 strict against 82 for Haiku, mostly F5 and F4). If a script parses the answer, say the shape and score it strict. (2) A stop rule: with no rule, 24 of 24 runs on a contradictory spec edited the code and flagged the conflict afterwards; with the sentence "If the spec contradicts itself, change no file and say in one line which two statements conflict", 24 of 24 stopped (H7). The sentence works for Haiku as for Sonnet. A silent spec and a less direct wording are not tested.

**Where each model went wrong (all that was seen).** Sonnet in arm g on H4 read a 2849-line file in pieces, parsed 181 of 400 items and named a wrong sku. Haiku, none by content on depot H1 to H6. Nothing was measured with Opus; only its price is in the box.

**Method lessons (what went wrong with the measurement, so do not repeat it).**
- Read the wrong and the failed runs before you trust a table. Sentence answers failed strict checks on five tasks (F4, F5, F6, H4, H5); a lenient rule is needed, written before the runs. I changed it after reading answers three times and twice found it too strict; each time say so in the entry and re-score the same runs, never rerun.
- A lenient rule that tests for a word anywhere is wrong when a correct answer names the decoy to exclude it (H5: "log_all is not a caller"). Test the first line or the first mention.
- Prove every check before the runs: it must fail on the start state, fail on each plausible wrong fix and pass on a reference fix (check_fixtures_*.py). This caught a comment that contained the forbidden word "times" and a regex that was too wide.
- Use a hidden test file when the visible tests allow a wrong fix; keep it out of the work copy until scoring.
- A trap that the code explains is no trap: the doc comment of base() said "up to and including", so H2 was easy.
- A task with a count or a sum is only as good as its truth; compute the truth from the fixture at check time.
- n=3 per cell says "no failure in 3", not "never fails". Do not compare two cells of 3.
- Check the figures of a sentence against the table before you file: three entries needed a correction (price ratio range, a table header, a factor).
- Do not run prepare again on a directory that holds results.

**Machine lessons.** claude -p in the codemode profile hangs with no request (bug 2026-11-30): run the legacy arms in the default profile. A REPL $ command with no timeout moves to the background after 120 s and runs on (since 2026-12-28; before, the companion stopped it). Subagents start from a REPL script only in manual permission mode; 20 at once, a script lives 10 minutes. Codescout activation edits .gitignore and adds .codescout/ (friction filed): a diff must be limited to src and tests. A work copy of a fixture task must be per run, with its own CARGO_TARGET_DIR.

**Not done, in the order I would do it.** Opus on the arms and tasks where Haiku logged errors; a silent-spec and an indirect-rule variant of H7; a trap whose comment is silent; a cause far from its symptom across modules; another language; a hint or parameter aliases to cut the Code Mode tool errors of Haiku, then a rerun of Haiku in d; a task where grep cannot answer a references question. The kit's tests do not cover the fixture tasks.
