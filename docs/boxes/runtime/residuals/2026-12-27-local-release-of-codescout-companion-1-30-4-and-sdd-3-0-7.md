---
kind: entry
status: open
title: 'After the release of codescout-companion 1.30.4: one Codex hook waits for approval, and its effect with a real model is not known'
created: 2026-12-27
entry_kind: residual
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:title codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

Design `docs/superpowers/specs/2026-12-27-codex-recordings-and-ways-out-design.md` is built and merged in local `main` (3014825e, bc93b390, and the merge of fix/codex-patch-paths), all suites green, not pushed, not released.

**Waits for the operator:** `NO_PUSH=1 ./scripts/release.sh codescout-companion`, then `sdd`. Codex reads a versioned copy, so none of the Codex fixes reach it before that, and Codex then asks for trust in the hooks again. After it: a live check that a Glob with an absolute pattern gives files in Claude Code, and one real Codex helper to see if the brief is readable (`message` is marked as encrypted for gpt-6.3-astra).
**Offered, not done:** CLAUDE.md § Where things live names `tests/fixtures/claude-code-payloads/` only; `tests/fixtures/codex-payloads/` is the same for Codex.

## Now

Released locally (codescout-companion 1.30.4 `7d9bd022`, sdd 3.0.7 `0918fc8c`, six profiles; companion in Codex too) and pushed to `experiments-micurs` at `0918fc8c` on the operator's word, 2026-12-27.

**Open:**
- The operator approves one hook in Codex (`/hooks`): `explore-inject`, `pre_tool_use:2:0`, its matcher changed. The other 18 stay trusted.
- One real Codex helper, to see if the brief is readable: the schema marks `message` as encrypted for gpt-6.3-astra.
- Glob with an absolute pattern in a live Claude Code session: the build of 2026-12-27 offers no Glob tool, so only the mod test covers it.
- Codex holds buddy 0.15.1 without the new test file `tests/test_real_payloads.py` content; no code differs. The next buddy release settles it.
- Offered, not done: CLAUDE.md § Where things live names `tests/fixtures/claude-code-payloads/` only; `tests/fixtures/codex-payloads/` is the same for Codex.
