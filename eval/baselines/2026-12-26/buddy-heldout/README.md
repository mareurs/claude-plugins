# Buddy held-out cases, 2026-12-26

26 cases (2 a suite) that their author wrote from the skill's description line, without the skill. Arms: `without`; `legacy`, the text before the rewrite (30baca67^, prompt-hamsa: fd4dc305^); `with`, the shipped text. Models `sonnet-5.6` and `hydrogen`, 3 repetitions, 12 answers an arm and suite, 468 in all, 18.25 USD. The reading rule was committed before the first run (483381e6).

**Result: no suite is flagged, and no suite shows that its skill helps on unseen work.** The models answer these cases without a skill: 0.97 without, 0.99 with the legacy text, 0.99 with the shipped text. Ten of 13 suites are at 1.00 without a skill, so they can show harm but no gain. architecture-snow-lion comes nearest (+0.19, both texts alike; the bar is +0.25).

**What it does not say.** Not that the skills are useless: cases at the ceiling cannot show a gain, and the runs have no tools and one turn. Not that the value scores of `eval/baselines/2026-12-23` are wrong: those cases aim at the habits that a skill's own rules correct, and the shipped texts quote some of them. It says that those gains are not shown to reach other work of the same craft.

| Suite | without | legacy | with | with − without | with − legacy |
|---|---:|---:|---:|---:|---:|
| `architecture-snow-lion` | 0.79 | 0.98 | 0.98 | +0.19 | +0.00 |
| `codescout-pika` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `data-leakage-snow-pheasant-classic` | 1.00 | 0.96 | 1.00 | +0.00 | +0.04 |
| `data-leakage-snow-pheasant-llm` | 0.98 | 1.00 | 1.00 | +0.02 | +0.00 |
| `debugging-yeti` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `docs-lotus-frog` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `ml-training-takin` | 1.00 | 1.00 | 0.98 | -0.02 | -0.02 |
| `performance-lammergeier` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `planning-crane` | 0.85 | 0.92 | 0.88 | +0.02 | -0.04 |
| `prompt-hamsa` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `refactoring-yak` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `security-ibex` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |
| `testing-snow-leopard` | 1.00 | 1.00 | 1.00 | +0.00 | +0.00 |

## architecture-snow-lion on Opus 5.6 (rule set before the run)

The mean over two models hides a difference: on `sonnet-5.6` alone, architecture-snow-lion goes from 0.58 without the skill to 0.96 with it, and it gains in both cases (+0.42 and +0.33); `hydrogen` is at 1.00 without it. No other suite gains on Sonnet. Most real loads of this skill are on Opus (623 of 678 in the local transcripts of 2026-11 and 2026-12, 609 of them on Opus 5.5), and these cases never ran there.

So: the same two cases on `opus-5.6`, arms `without` and `with`, 5 repetitions, 20 answers. Reading rule: `with - without >= 0.25` means it helps on Opus; `without >= 0.90` with a smaller difference means Opus does not need it for such work; anything else is "not shown". Two cases carry no more than that.
