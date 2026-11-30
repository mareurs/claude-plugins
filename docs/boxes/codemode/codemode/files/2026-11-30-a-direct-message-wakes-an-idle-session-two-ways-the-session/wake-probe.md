**Question:** does a direct message wake an idle Claude Code session, and is it visible to the user there?

**Measured 2026-11-30, Claude Code 2.1.332, profile codemode, between this session and claude-plugins-b9 (same profile):**
- Before the file, post_notice(to) queued: a notice to b9 sat for minutes and one to this session waited for the next prompt. None of the six profiles had <config-dir>/session-bridge-wake.
- After touching ~/.claude-codemode/session-bridge-wake, a post_notice from b9 woke this session from idle as "Stop hook feedback" and started a turn.
- A native SendMessage(to="uds:<path>") to b9 woke it from idle (b9's own report, 00:19 UTC) and the user saw the message on b9's screen.
- The wake is armed at a Stop or a session start, so a session that has not ended a turn since the file appeared is not armed.

**Not measured:** whether the screen showed a toast (session-toast, session.receive) or the plain inbox line; what a team-profile user sees for post_notice (nothing, see the entry on notices in a team profile).

**Why agents rarely use post_notice(to):** its description said "at its next prompt or tool call", which reads as not urgent; the wake is opt-in by a file no profile had; the immediate route (SendMessage with a uds address) lives in the coordinating-sessions skill. The description now names the wake (commit d72ffe24).
