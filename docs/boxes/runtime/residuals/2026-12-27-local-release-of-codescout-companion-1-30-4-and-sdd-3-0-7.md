---
kind: entry
status: open
title: 'With the next change of codescout-companion: drop four Codex hooks, release companion and sdd, push (operator approved); then one Codex approval'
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

**Decided** (operator, 2026-12-28, operator-msg-122: "da, la următoarea schimbare din codescout-companion, cu push"). The trigger is the next change of shipped code or text in `codescout-companion/` after `821f4d05`; a change of tests only (`a5f3c7f5`) is none. Then, in this order:
1. Take the four hooks that can do nothing out of `codex-hooks.json` (`quality/bugs/2026-12-27-codex-hooks-json-registers-four-hooks-that-can-do-nothing-in`), and close that bug.
2. `NO_PUSH=1 ./scripts/release.sh codescout-companion` and the same for `sdd`. Not released yet: `70abff56` (sdd), `f25314b7` and `821f4d05` (companion).
3. `git push origin <sha>:refs/heads/experiments-micurs`; read `git log origin/experiments-micurs..HEAD` first, because other sessions commit here too.

**Then only the operator can do**
- Approve the changed hooks in Codex (`/hooks`), `explore-inject` among them. Codex keys its saved state by position, so the groups after the removed ones ask again.
- After that, one real Codex helper on a foreign repository, to see if its brief is readable: the schema marks `message` as encrypted for gpt-6.3-astra. If it is not readable, the hook does nothing for that model.

**No live check possible here:** Glob with an absolute pattern; the build of 2026-12-27 offers no Glob tool. The mod test covers it.
