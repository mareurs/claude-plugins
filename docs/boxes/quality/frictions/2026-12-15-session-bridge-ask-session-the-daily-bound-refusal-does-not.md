---
kind: entry
status: fixed-verified
title: 'session-bridge ask_session: the daily-bound refusal does not name the file that changes the bound, and agents retry it'
closed: 2026-12-15
created: 2026-12-15
entry_kind: friction
log:
- '2026-12-15 inbox created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 inbox -> fixed-verified codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
status_since: 2026-12-15
---

Mined from 3667 session transcripts (6 Claude profiles), 2026-12-15. `ask_session` refused 12 of 425 calls with `daily ask bound reached: 561.35 USD spent today, bound 2.00 USD` (63 characters, all on 2026-11-17). The refusal names the numbers and not the way out. The skill (coordinating-sessions, ask rules) names the profile file `session-bridge-ask-bound-usd`, but 183 of 254 sessions with bridge calls never loaded the skill, so the refusal is the only text they see.

What it cost: after the refusal the next bridge call was `ask_session` again in 8 of 12 cases, `post_notice` in 2, `list_sessions` in 2. Eight retries of a call that cannot succeed.

Not known: why 561.35 USD was recorded on that one day against a bound of 2.00 (no refusal on any other day in the transcripts); the spend figure may be a counting fault, which would be a bug and not a friction.

Where: session-bridge/mcp-server/src/error.rs line 9 (`#[error("daily ask bound reached: ...")]`). Fix shape: the message ends with the file name and `off`, and says that retrying today fails; IRON LAW 5 (a refusal names the fix).

## Closed

Fixed in the working tree of claude-plugins (commit follows this entry in the log): the refusal now ends with "a retry fails until the next UTC day. The user raises the bound with the profile file `session-bridge-ask-bound-usd` (a number of USD, or `off`)". Test: the_daily_bound_refusal_names_the_file_that_changes_it_and_says_a_retry_fails, red before the change; 43 test binaries of the crate pass. Not shipped: the MCP server binary is not rebuilt or released, so agents see the old text until the next release. Open question, not part of this fix: why one day (2026-11-17) recorded 561.35 USD against a bound of 2.00.
