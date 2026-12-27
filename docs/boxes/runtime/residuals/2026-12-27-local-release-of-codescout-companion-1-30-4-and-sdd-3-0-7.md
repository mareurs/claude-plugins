---
kind: entry
status: open
title: 'Operator: after the releases of 2026-12-27 (companion 1.30.4, sdd 3.0.8): one Codex approval, one live check, three questions'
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

Released locally and pushed on the operator's word, 2026-12-27: codescout-companion 1.30.4, sdd 3.0.8 (`experiments-micurs` at `8cc5d17a`).

**Only the operator can do**
- Approve one hook in Codex (`/hooks`): `explore-inject`, `pre_tool_use:2:0`. The other 18 stay trusted.
- After that, one real Codex helper on a foreign repository, to see if its brief is readable: the schema marks `message` as encrypted for gpt-6.3-astra. If it is not readable, the hook does nothing for that model.

**Questions**
1. Release sdd 3.0.9 and companion 1.30.5 locally, and push? They hold `70abff56` (`git push origin 2>&1` on the base branch passed review-guard) and `f25314b7` (rules on `src/**`). Recommended: yes for the push now; the release can wait for the next change of the companion, since Codex may ask for trust again. A yes starts `NO_PUSH=1 ./scripts/release.sh` for each, then the push.
2. One more path in CLAUDE.md § Where things live, row "write or test a hook": `tests/fixtures/codex-payloads/` for Codex. Recommended: yes; without it a session that writes a Codex hook starts from Claude Code payloads.
3. Take the four hooks out of `codex-hooks.json` that can do nothing in Codex (`quality/bugs/2026-12-27-codex-hooks-json-registers-four-hooks-that-can-do-nothing-in`)? Gain: one Node start less for each `run_command` call. Cost: Codex keys its saved state by position, so the groups after them need approval again. Recommended: together with the next change that asks for approval anyway.

**No live check possible here:** Glob with an absolute pattern; the build of 2026-12-27 offers no Glob tool. The mod test covers it.
