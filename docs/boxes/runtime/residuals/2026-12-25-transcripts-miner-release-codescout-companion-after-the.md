---
kind: entry
status: open
title: 'transcripts-miner: release the new description, then count again from 2027-01-05 on'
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

**Ruling of the operator, 2026-12-29:** the skill is not retired. It is not used because it is not promoted.

**Measured the same day** (run entry of 2026-12-29 in `codescout/transcripts`): 35 sessions wrote 224 scripts of their own. The one session that loaded the skill had it named in its brief. Counts over two weeks or more gain from the skill, because copies made 5 of 18 numbers 17 to 20% too high. The largest class (96 scripts: what did session X say or do) gains nothing yet, because `session` prints no text of the agent and has no time window.

**Done on 2026-12-29** (74f58b61, released in codescout-companion 1.32.0 and pushed to `experiments-micurs` the same day): `session.py` prints the agent's text in a window of time; `grep.py`, `calls.py` and `records.py` answer the other classes; the scripts run from the skill with no box. Of 68 comparable scripts `session` covers 21 by default and 47 with every flag, 14 before.

**Promoted on 2026-12-29, by the description alone:** 120 headless runs (16.83 USD). For a question about one earlier session the old description loaded the skill in 2 of 8 sessions, the new one in 8 of 8; for the same in other words 6 and 8 of 8. For two counting questions both loaded it in 16 of 16, and for a question about code in 0 of 8. A line in the SessionStart text did no better than the new description, so none was added. All answers were right with and without the skill. The second bar was written after the first result. Harness and limits: `tests/acceptance/session-start/transcripts.py`.

**Left:**
1. Release the new description (2269ba99, not in 1.32.0), on the operator's word. Claude Code on this machine reads the checkout, so new sessions have it already.
2. Count from 2027-01-05 on, with the method of the run entry: how many sessions write a transcript parser (35 in 4 days before), how many load the skill (1 before). The runs had 31 skills in the list and one request each; a real session has more of both.

macOS was never tried.
