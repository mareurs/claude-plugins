---
kind: entry
status: open
title: 'session-bridge ask_session: the daily spend counter read 561.35 USD against a bound of 2.00 on 2026-11-17'
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
severity: low
status_since: 2026-12-15
---

Mined from the session transcripts of the six Claude profiles, 2026-12-15. On 2026-11-17, 12 `ask_session` calls were refused with `daily ask bound reached: 561.35 USD spent today, bound 2.00 USD`. No refusal on any other day. A successful ask on the same day reports `cost_usd` of about 0.015, so 561 USD in one day would be about 37,000 asks. The figure is not credible as real spend.

Not established: whether the counter summed the wrong field (for example cache tokens as USD), double-counted failed asks (`failed_asks_count_toward_the_bound` is a test of this crate), or read a log line of another day. Not reproduced.

Resume: read the ask log of that day (`session-bridge/mcp-server/src/ask.rs`, the spend sum near line 487, and the log path it reads) and sum it by hand; compare with 561.35. If the sum is wrong, write the test first.
