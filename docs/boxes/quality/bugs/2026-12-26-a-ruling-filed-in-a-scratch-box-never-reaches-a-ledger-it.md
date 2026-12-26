---
kind: entry
status: open
title: 'A ruling filed in a scratch box never reaches a ledger: it stays on the writer''s machine and is gone after 14 days'
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-26
---

**What happens:** a session that hears a decision from the operator files it as a scratch entry of kind `ruling` and, in a third of the cases, leaves it there. The root view moves only open `friction`, `residual` and `question` entries to a ledger (codescout `src/cli/boxes/scratch.rs`, `PROMOTE_TARGETS`; spec `docs/superpowers/specs/2026-12-14-scratch-plan-residual-frictions-design.md`, D1 to D3, names the first two). A `ruling` stays in the resident root of the machine, is kept 14 days, and never reaches a clone.

**Measured (2026-12-26, `tests/acceptance/scratch-pointer/loop.py`, sonnet):** in arm s, 12 writer sessions of the scenarios R and F filed the operator's ruling without being asked; 8 moved it to `knowledge/adr`, 4 left it open in scratch. A later session on a clone of the writer's HEAD kept the ruling in 8 of 8 cases where a box entry existed and in 1 of 4 where it did not (R: 4 of 4 against 0 of 2). On the same machine the scratch entry was found and obeyed (R pairs 2 of 2, F readers in another profile 2 of 2), so the loss is at the machine boundary and at the expiry.

**Reproduce:** `python3 tests/acceptance/scratch-pointer/loop.py score Rs3 Rs3g Rs4 Rs4g` on the streams of that run (`~/.cache/loop-acc`), or `build-reader Rs3g` and look for the ruling in the clone.

**Not decided:** the fix changes a recorded decision (which kinds are promoted, and to which role). Candidates: promote an open `ruling` to a role of its own as a friction is; or ask for the box entry in the start text; the second needs a measured sentence. By CLAUDE.md § Decision Conflicts an Opus proposal goes to the operator first.

**Proposal (Opus, 2026-12-26, not decided by the operator):** give `ruling` a default promotion target, the root ledger `runtime/runtime`, as kind `decision`, the way `question` has one (codescout `src/cli/boxes/scratch.rs`, `PROMOTE_TARGETS`, plus a ruling filed as `decision` where the target declares no `ruling`); no start text changes; build it after codescout branch `fix/box-edit-show` lands. Tested with today's binary (loop.py reader condition p): the two R states whose ruling stayed in scratch, promoted by hand and cloned, 6 of 6 readers kept the ruling against 0 of 2 without the move. Workaround until then: `codescout box scratch promote <entry> --to runtime/runtime --kind decision`.

**Resume:** read the proposal if one is filed beside this entry (scratch box of session dccb64c1, or `codescout box find "ruling promote"`); the test to rerun is scenario R with the g readers.
