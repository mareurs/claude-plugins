---
kind: entry
status: done
title: 'Operator: approve three companion hooks in Codex /hooks, then check one real Codex helper'
closed: 2026-12-29
created: 2026-12-27
entry_kind: residual
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:title codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 edited:title codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-29 open -> done codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

Design `docs/superpowers/specs/2026-12-27-codex-recordings-and-ways-out-design.md` is built and merged in local `main` (3014825e, bc93b390, and the merge of fix/codex-patch-paths), all suites green, not pushed, not released.

**Waits for the operator:** `NO_PUSH=1 ./scripts/release.sh codescout-companion`, then `sdd`. Codex reads a versioned copy, so none of the Codex fixes reach it before that, and Codex then asks for trust in the hooks again. After it: a live check that a Glob with an absolute pattern gives files in Claude Code, and one real Codex helper to see if the brief is readable (`message` is marked as encrypted for gpt-6.3-astra).
**Offered, not done:** CLAUDE.md § Where things live names `tests/fixtures/claude-code-payloads/` only; `tests/fixtures/codex-payloads/` is the same for Codex.

## Now

**Done 2026-12-28** (operator-msg-122): the four Codex hooks are out (`aca4ac2f`), `codescout-companion` 1.30.5 and `sdd` 3.0.9 are released in six profiles, and both go to `experiments-micurs` with this commit.

**Only the operator can do**
- Open a new Codex thread and approve three hooks in `/hooks`: `post_tool_use:1:0` (`cs-activate-project`), `post_tool_use:2:0` (`cs-post-tool`), `stop:0:0` (`goal-stop-hook`). Codex runs none of them before that.
- Then one real Codex helper on a foreign repository, to see if its brief is readable: the schema marks `message` as encrypted for gpt-6.3-astra. If it is not readable, `explore-inject` does nothing for that model.

**No live check possible here:** Glob with an absolute pattern; the build of 2026-12-27 offers no Glob tool. The mod test covers it.

**Seen 2026-12-28, at the release of companion 1.30.6:** `sync-codex.py` reports 14 companion hooks trusted, 0 to review, so no approval of the companion is left. The real Codex helper is still not checked.

## Closed

Both points are answered. The hooks: `sync-codex.py` reported all companion hooks trusted at 1.30.6, none to review. The helper: read on 2026-12-29 in real rollouts of 2026-12-24 with gpt-6.3-astra, the `message` of `spawn_agent` is ciphertext for the parent and for the helper, so `explore-inject` finds no path and does nothing for that model. The fact is in memory `agent-dispatch-hooks`.
