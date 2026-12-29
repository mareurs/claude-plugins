---
kind: entry
status: open
title: 'Operator decides: transcripts-miner is not loaded (0 of 34 sessions that wrote such a script); retire it or reword its description'
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-25 edited:title codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-27 edited:title codescout:097928bc-cddd-4b86-94ea-4b1edcde9ae7'
- '2026-12-29 edited:title codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-25
---

codescout-companion 1.28.0 holds the skill: released locally on 2026-12-25 (626c73a2, NO_PUSH=1), installed in the six Claude Code profiles and in Codex. Colleagues get it with the push. On 2026-12-26 codescout-companion 1.29.0 (89a698d2), buddy 0.13.7 (36fd0b31), sdd 3.0.6 (6018ba46) and code-status 0.3.5 (df1bc899) were released locally the same way (all suites passed) and wait for the same push. Later that day codescout-companion 1.30.0 (85265fc7) and buddy 0.14.0 (00c5661a) followed, also local; in Codex the hook `pre_tool_use:2:0` (`explore-inject.mjs`) waits for the operator's approval in `/hooks`.

**Pushed 2026-12-27** on the operator's word: `experiments-micurs` is at `7abe3738`, which holds every version named above. What keeps this entry open is only the part under "Not measured". The operator decided against a rewrite of the history ([[runtime/residuals/2026-12-23-rewrite-local-history-before-pushing-main-so-a-private]]).

**Checked:** release.sh ran all suites on ca5ad4cd, the slow tier included, and they passed.

**Not measured:** whether the description loads the skill (the eval agents were told to read it), whether an existing box saves calls (about 0.6 USD), and macOS. The eval showed no gain on small clean data: 6 of 6 right with and without the skill, 11.8 against 8.7 calls. A few days after the merge, `codescout box codescout/transcripts skills` counts the real loads.

## Now

**Measured 2026-12-29, over seven profiles, sessions typed by a person since 2026-12-26:** 34 sessions ran a script of their own over `~/.claude*/projects/*.jsonl`, and none of them loaded the skill. One other session loaded it. So the description does not load it, also in this repository, whose scripts would have served. The eval had shown no gain either: 6 of 6 right with and without it, 11.8 calls against 8.7.

**Operator decides:** retire the skill and keep the scripts of the box `codescout/transcripts` (recommended: it costs its description in every session, has no measured gain and is not used), or reword the description and count again after a week.

Released and pushed; nothing else is open here. macOS was never tried.
