---
kind: entry
status: fixed
title: 'session-bridge notice filter: 21 notices of the main profile on 2026-12-13 and 2026-12-14 were unfiltered with ''filter failed''; cause not found'
closed: 2026-12-27
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 edited:title codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

Mined 2026-12-15 from the transcripts of the six Claude profiles: 841 notices received in 190 sessions; 226 (27%) arrived as `(not filtered: filter failed)`. 128 of them are the albert profile (80% of its notices), fixed in 5e3c4569: that profile keeps its OAuth token only in the launch environment, and the filter passed an empty one.

The rest is not explained. Other profiles: .claude 34 of 291 (12%), .claude-stef 35 of 180 (19%), .claude-kat 24 of 194 (12%). On 2026-12-13 and 2026-12-14 alone, 21 of the failures are in the main profile (.claude) and 1 each in kat and stef, against 30 for albert on the same two days. A fixed albert does not change these 23.

Candidates, none checked: an expired OAuth session in the profile (ask_session shows the same cause in 3 refusals: "Failed to authenticate: OAuth session expired and could not be refreshed", and 11 "Not logged in"); a spawn limit or a timeout of the model call on a loaded machine (load average reached 54 on 2026-12-15); the empty `filter-cwd` directory. The receipt carries only "filter failed" because `call_model` returns the same reason for a spawn error, a non-zero exit and a missing pipe.

Resume: make `call_model` keep the first 200 characters of the child's stderr (and the exit status) and put them in the reason, so the next transcript says which of the causes it is. Test first: the fake-filter fixture with `fake-exit1` already prints `boom` on stderr; assert that `boom` reaches the verdict reason. Then re-mine in two weeks.

Side finding of the same mining, no action: of 609 notices judged relevant, the reply text after the receipt mentions the notice in 78 (13%); most replies are tool calls without text, so the transcript cannot show whether the agent acted on the notice.

## Now

2026-12-17, commit f0b21d94: call_model now puts the exit status and the first 200 characters of the child's stderr in the reason ("filter failed: exit 1: boom"; a spawn error gives "filter failed: spawn: <error>"). Test: tests/filter.rs non_zero_exit_is_filter_failed. Still open: the cause of the 23 unexplained failures. Re-mine the transcripts of the six profiles about 2026-12-31 and read the new reasons; the code part of the Resume is done.

## Fix provenance

- **SHA:** 5e3c4569 (main)
- **patch-id:** fa0bcf4201b52298950ea5c484e9da32be035df9
- **SHA:** c4c0b1eb (main)
- **patch-id:** 7d4daf2684a361c93bcad5b38df82127f6aa2c2c

## Closed

Cause found 2026-12-27: they are the albert bug, fixed in 5e3c4569. All 8 sessions that hold a `filter failed` receipt before that fix, in any profile, have a transcript in the albert profile too. The 40 receipts of the main profile on 2026-12-13 to 15 are one session (`5096a360`), which ran in albert until 2026-12-15 04:14 UTC; its transcript was copied to the main profile later. The mining counted the copies under the wrong profile.

Since 2026-12-19 `verdicts.jsonl` holds 678 verdicts: 4 `filter failed` in one call (2026-12-20 16:57 UTC, the hour in which that profile's login expired) and 1 timeout; the 93 others without a filter are agy receivers, by design. The 4 had an empty reason: `claude -p --output-format json` reports a failed login on stdout, not stderr. c4c0b1eb reads it there (test `a_failure_reported_on_stdout_names_its_cause`), released locally in session-bridge 0.10.2.
