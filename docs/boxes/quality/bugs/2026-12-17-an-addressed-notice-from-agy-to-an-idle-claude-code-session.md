---
kind: entry
status: open
title: An addressed notice from agy to an idle Claude Code session stalls until the receiver's next prompt, and the result does not say so
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:ea917d3d-8f7c-4625-b8b4-cc837616ca48'
severity: medium
status_since: 2026-12-17
---

**Observed (2026-12-17, overseer):** the agy coordinator session `2723b13a` sent jobs by `post_notice(to=...)` to two idle Claude Code helpers in profile `stef` (`ea917d3d`, notice 829; `6f8626b7`, notice 831). Neither woke. The operator had to type a prompt in each helper tab before the notice showed. The coordinator recorded it as lesson L4 in its scratch (`~/.gemini/antigravity-cli/brain/2723b13a-.../scratch/coordination-lessons.md`).

**Why:**
- Wake is opt-in per profile: `wake.rs` (`MARKER = "session-bridge-wake"`) needs `<config-dir>/session-bridge-wake`. `~/.claude-stef` had no such file (checked with `test -e` before it was created at 10:04 UTC).
- agy has no native `SendMessage(to="uds:<path>")`. The receiver's `list_sessions` row did show a socket (`uds=/run/user/1000/cc-socks/278089.sock`), so a direct path existed but only a Claude Code mod sender uses it.
- `addressed_result` (`session-bridge/mcp-server/src/server.rs:215`) says only "queued ... Its hooks last looked Ns ago." With no watcher armed it gives no warning that an idle receiver will not wake. The sender cannot tell a stall from a slow worker.

**Expected:** a coordinator in any harness can hand a job to an idle helper without the operator, or at least learns at once that the helper will not wake.

**Fix options (to choose in the fix session):**
1. When no wake watcher is armed and the target has a uds socket, deliver by the socket from any harness (agy, Codex), as the Claude mod path does.
2. In `addressed_result`, when the target is idle and no watcher is armed, say so and name the file to arm (`<config-dir>/session-bridge-wake`) and its cost (each wake is a paid turn).
3. Make wake default-on for addressed notices, with an opt-out file.

**Workaround in place:** `~/.claude-stef/session-bridge-wake` created 2026-12-17 10:04 UTC by the operator's decision (`~/.claude-codemode` already had it). Other profiles are not armed.

**Related:** lesson stub `knowledge/codemode` 2026-11-30-a-direct-message-wakes-an-idle-session-two-ways-the-session (template text only, no body).
