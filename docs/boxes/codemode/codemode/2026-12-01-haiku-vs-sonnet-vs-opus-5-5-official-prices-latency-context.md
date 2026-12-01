---
kind: entry
status: open
title: 'Haiku vs Sonnet vs Opus 5.5: official prices, latency, context and intended use, and what a bench run cost (Haiku 0.007 USD, Sonnet 0.083 USD per run, ratio 12)'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Reference entry. Search words: Haiku vs Sonnet vs Opus, model comparison, model price, model pricing, price per million tokens, claude-haiku-5-5, claude-sonnet-5-5, claude-opus-5-5, which model to delegate to, subagent model choice, cost per run.

Fetched 2026-12-01 from the official pages by a web-fetch subagent (figures as printed there; read them again before a decision that depends on one): https://platform.claude.com/docs/en/about-claude/models/overview, https://platform.claude.com/docs/en/models/sonnet-5-5/overview, https://platform.claude.com/docs/en/models/opus-5-5/overview, https://platform.claude.com/docs/en/about-claude/pricing. The Haiku 5.5 model page itself was not fetched; its figures come from the overview and pricing pages.

**The three models, official figures**

| | Haiku 5.5 | Sonnet 5.5 | Opus 5.5 |
|---|---|---|---|
| API id | claude-haiku-5-5 | claude-sonnet-5-5 | claude-opus-5-5 |
| input, USD per million tokens | 0.10 up to 100,000 prompt tokens, 0.50 above | 2 | 4 |
| output, USD per million tokens | 0.50 up to 100,000, 2.50 above | 10 | 20 |
| cache read, USD per million | 0.01 (0.05 above 100,000) | 0.10 | 0.20 |
| cache write 5 min, USD per million | 0.125 (0.625 above) | 2.50 | 5 |
| batch input / output | 0.05 / 0.25 (0.25 / 1.25 above) | 1 / 5 | 2 / 10 |
| context window, max output | 1M, 128K | 1M, 128K | 1M, 128K |
| latency label | Fastest | Fast | Moderate |
| thinking | adaptive | adaptive (lowest setting between_tools) | adaptive, always on, cannot be turned off |
| default effort | medium | high | medium |
| knowledge cutoff | Jun 2026 | Jun 2026 | Jun 2026 |
| official one-line use | high-volume, latency-sensitive tasks such as classification, extraction and routing | the best combination of speed and intelligence; everyday coding, agents, enterprise workloads | long-running agentic coding and knowledge work; multihour autonomous agents, large refactors, computer use |

Fable 5.2 (claude-fable-5-2) is the fourth current model: 8 and 40 USD per million tokens, latency Moderate, for demanding reasoning and long-horizon agentic work. The Batch API gives 50 percent off on every model. Haiku 5.5 is the only current model with a long-prompt tier: the prompt length counts every input token, cache reads and writes included, and each request is priced on its own. The pricing page says: choose Haiku for simple tasks, Sonnet for most production workloads, Opus for the most complex reasoning. The overview says: when unsure, start with Opus 5.5.

Third-party claims, not confirmed by an official page: an intelligence index of 57.6 (Opus), 56 (Sonnet) and 43.4 (Haiku); Sonnet ahead of Opus on terminal coding and a few points behind it elsewhere; Haiku 2 to 3 times faster than Sonnet in tokens per second. Practitioner guides agree on one rule: route to the cheap model when the cost of a wrong answer is to run it again, keep the stronger model when the cost is an hour of debugging; one of them says its Haiku results were not validated against a Sonnet baseline.

**What it cost in our bench (this repository's runs, list prices above)**

I priced the 528 runs of the bench kit (264 per model, ten codescout tasks at n=6 per cell plus U1 and U2 at n=3) from each run's fresh input, cache write, cache read and output tokens. Result: **a Haiku run cost about 0.007 USD and a Sonnet run about 0.083 USD, a ratio of 12; Haiku was right (lenient) in 247 of 264 runs and Sonnet in 241 of 264.** The ratio holds per task (between 7.6 and 17.7: S3 0.0041 against 0.0726, E2 0.0137 against 0.1035, U1 0.0087 against 0.1102) and per arm (L1 0.0044 against 0.0699, d 0.0090 against 0.0878, g 0.0083 against 0.0962). So Haiku's extra tokens (1.1 to 2.3 times those of Sonnet, see entry bench-kit-u1-and-u2) cost far less than the price gap saves. This closes the open point of that entry, which said the price per token was not in the data.

Checks on this figure: for the 264 claude -p runs, the cost_usd that the CLI reports is 1.57 times my estimate (Haiku 0.0082 against 0.0052, Sonnet 0.1158 against 0.0737), but the Sonnet to Haiku ratio is the same (14.1 against 14.2), so read the ratio, not the dollar value. The estimate uses the base Haiku price; a request with a prompt over 100,000 tokens costs 5 times more per token, and the mean request of a run reached 76,000 tokens, so some single requests passed the line and the Haiku cost is a little higher than shown. Thinking tokens are not counted separately. The Code Mode runs have no reported cost to compare. Opus was not run in the bench, so no Opus cost per task is measured; at list price it is twice Sonnet.
