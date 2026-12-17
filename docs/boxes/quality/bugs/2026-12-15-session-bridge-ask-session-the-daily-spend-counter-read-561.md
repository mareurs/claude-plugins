---
kind: entry
status: fixed
title: 'session-bridge ask_session: the daily spend counter read 561.35 USD against a bound of 2.00 on 2026-11-17'
closed: 2026-12-17
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-17 open -> fixed codescout:20871b4a-2d99-4824-9cc9-df21314702e7'
severity: low
status_since: 2026-12-17
---

Mined from the session transcripts of the six Claude profiles, 2026-12-15. On 2026-11-17, 12 `ask_session` calls were refused with `daily ask bound reached: 561.35 USD spent today, bound 2.00 USD`. No refusal on any other day. A successful ask on the same day reports `cost_usd` of about 0.015, so 561 USD in one day would be about 37,000 asks. The figure is not credible as real spend.

Not established: whether the counter summed the wrong field (for example cache tokens as USD), double-counted failed asks (`failed_asks_count_toward_the_bound` is a test of this crate), or read a log line of another day. Not reproduced.

Resume: read the ask log of that day (`session-bridge/mcp-server/src/ask.rs`, the spend sum near line 487, and the log path it reads) and sum it by hand; compare with 561.35. If the sum is wrong, write the test first.

## Closed

Cause found 2026-12-17 in ~/.local/state/session-bridge/asks.jsonl. Five asks of main:4007836 on 2026-11-17 sum to 561.346 USD; one of them (10:14:09Z, 239728 cache-write tokens) is logged at 560.74 USD. A line of the same class for stef:575289 on 2026-11-16 reads 560.68 USD. Both are the fork's total_cost_usd with the restored cost of the forked session not subtracted (old server binary). The log holds a correction line of this class (2026-11-18, corrected_from_usd 197.46, now 0.1). Current code subtracts the restored cost (ask.rs restored_cost, used in ask_with_bound), and tests cover it (tests/ask.rs: the_restored_cost_is_not_charged_to_the_ask, a_total_below_the_restored_cost_is_counted_whole_not_free). No code change. The two historic lines stay uncorrected in the log; they affect only their own days.
