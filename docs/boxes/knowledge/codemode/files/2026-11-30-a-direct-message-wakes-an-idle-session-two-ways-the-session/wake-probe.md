**Question:** does a direct message wake an idle Claude Code session, and is it visible to the user there?

**Measured 2026-11-30, Claude Code 2.1.332, profile codemode, between this session and claude-plugins-b9 (same profile):**
- Before the file, post_notice(to) queued: a notice to b9 sat for minutes and one to this session waited for the next prompt. None of the six profiles had <config-dir>/session-bridge-wake.
- After touching ~/.claude-codemode/session-bridge-wake, a post_notice from b9 woke this session from idle as "Stop hook feedback" and started a turn.
- A native SendMessage(to="uds:<path>") to b9 woke it from idle (b9's own report, 00:19 UTC) and the user saw the message on b9's screen.
- The wake is armed at a Stop or a session start, so a session that has not ended a turn since the file appeared is not armed.

**Not measured:** whether the screen showed a toast (session-toast, session.receive) or the plain inbox line; what a team-profile user sees for post_notice (nothing, see the entry on notices in a team profile).

**Why agents rarely use post_notice(to):** its description said "at its next prompt or tool call", which reads as not urgent; the wake is opt-in by a file no profile had; the immediate route (SendMessage with a uds address) lives in the coordinating-sessions skill. The description now names the wake (commit d72ffe24).

**Update 2026-11-30, later:** the real mod (session-bridge hooks/dm.ts, commit e1904d7b) answers post_notice(to) with a native SendMessage when the target is a Claude Code session with a socket. Measured with claude-plugins-b9: the result read "Sent to claude-plugins-b9 (codemode:3441025) by SendMessage", b9 woke and answered within seconds, and the user saw the toast (session-toast, session.receive) on b9's screen. So one tool, post_notice(to), now wakes, shows a toast and works in a team profile. Open: the native route has no wake plafond (the bridge allows one wake a minute and 10 an hour); two agents answering each other can loop.

**Plafond measured 2026-11-30 (commit 5806bf53):** two post_notice(to) to claude-plugins-b9 in one script, about a second apart. The first answered "Sent to claude-plugins-b9 (codemode:4aeeff76) by SendMessage"; the second answered "Posted notice 452 ... (queued ...)", the bridge route. b9 reported "plafond ok" and that test 2 also arrived, so nothing is lost over the plafond: it only falls back to the queue. The label is now <profile>:<id8>, as in the bridge's notices.
