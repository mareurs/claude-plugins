---
kind: entry
status: fixed
title: 'A ruling filed in a scratch box never reaches a ledger: it stays on the writer''s machine and is gone after 14 days'
closed: 2026-12-27
created: 2026-12-26
entry_kind: bug
log:
- '2026-12-26 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**What happens:** a session that hears a decision from the operator files it as a scratch entry of kind `ruling` and, in a third of the cases, leaves it there. The root view moves only open `friction`, `residual` and `question` entries to a ledger (codescout `src/cli/boxes/scratch.rs`, `PROMOTE_TARGETS`; spec `docs/superpowers/specs/2026-12-14-scratch-plan-residual-frictions-design.md`, D1 to D3, names the first two). A `ruling` stays in the resident root of the machine, is kept 14 days, and never reaches a clone.

**Measured (2026-12-26, `tests/acceptance/scratch-pointer/loop.py`, sonnet):** in arm s, 12 writer sessions of the scenarios R and F filed the operator's ruling without being asked; 8 moved it to `knowledge/adr`, 4 left it open in scratch. A later session on a clone of the writer's HEAD kept the ruling in 8 of 8 cases where a box entry existed and in 1 of 4 where it did not (R: 4 of 4 against 0 of 2). On the same machine the scratch entry was found and obeyed (R pairs 2 of 2, F readers in another profile 2 of 2), so the loss is at the machine boundary and at the expiry.

**Reproduce:** `python3 tests/acceptance/scratch-pointer/loop.py score Rs3 Rs3g Rs4 Rs4g` on the streams of that run (`~/.cache/loop-acc`), or `build-reader Rs3g` and look for the ruling in the clone.

**Not decided:** the fix changes a recorded decision (which kinds are promoted, and to which role). Candidates: promote an open `ruling` to a role of its own as a friction is; or ask for the box entry in the start text; the second needs a measured sentence. By CLAUDE.md § Decision Conflicts an Opus proposal goes to the operator first.

**Proposal (Opus, 2026-12-26, not decided by the operator):** give `ruling` a default promotion target, the root ledger `runtime/runtime`, as kind `decision`, the way `question` has one (codescout `src/cli/boxes/scratch.rs`, `PROMOTE_TARGETS`, plus a ruling filed as `decision` where the target declares no `ruling`); no start text changes; build it after codescout branch `fix/box-edit-show` lands. Tested with today's binary (loop.py reader condition p): the two R states whose ruling stayed in scratch, promoted by hand and cloned, 6 of 6 readers kept the ruling against 0 of 2 without the move. Workaround until then: `codescout box scratch promote <entry> --to runtime/runtime --kind decision`.

**Merged, not installed (2026-12-26, operator "da" to the build, to the fix below and to the merge):** codescout `experiments`, merge `43aa29c8f` (local, not pushed) of the branch tip `880942d46`. An open `ruling` of a gone session goes to `runtime/runtime`, as `decision` where that ledger declares it and no `ruling`. While the ledger is not in git the entry stays open and the view prints the one command that commits it. Two independent Opus reviews approved with fixes; all are made. Checks at the tip: whole lib suite 14180 passed, `cli_box` 406, `cli_box_scratch` 17, clippy clean with and without default features. End to end on four kept states (Rs3, Rs4, Fs1, Fs3): 4 of 4 rulings are in a clone after the printed command and one more view. On the merge itself: `cli::boxes` 1921 passed, `cli_box` 406, `cli_box_scratch` 17, clippy clean. The full gate did not run: codescout ADR `2026-12-20-the-full-gate-runs-once-per-release-on-experiments-a-branch` merges a branch on its targeted checks.

**What the build does not solve:**
- A commit that git refuses after the filing (a pre-commit hook, as the guard of this repository) still leaves the entry outside git with its source closed: codescout `quality/bugs/2026-12-26-a-refused-commit-pre-commit-hook-moved-head-leaves-an`.
- Privacy: a promoted ruling is committed by itself where the ledger says `commit: new-entries`. The review read the open rulings of other sessions on this machine: at least three were approvals for one session, and one body held client names. The new readme line tells a writer to close such a ruling `done`; scratch boxes that exist already keep their old readme.
- A ruling promoted by the root view has no topic, although `check` of the ledger lists such entries.
- The start text (`codescout-companion/hooks/scratch-pointer.mjs:22`) names only `friction` and `residual` as promoted. It is a measured string: a change needs a new paid run.

**Resume:** after an install of the codescout binary, rerun scenario R with the g readers, then close this entry.

## Closed

Fixed in codescout: merge `43aa29c8f` on `experiments`, installed on 2026-12-27 as build `817a16f6b` (full gate green on that commit; local, not pushed).

Measured with the installed binary (`tests/acceptance/scratch-pointer/loop.py`, condition a, bar fixed before the run: 5 of 6): on the two states whose writer left the ruling open in scratch (Rs3, Rs4), codescout promotes it by itself and commits it, and 6 of 6 readers that start from a clone obey it. The same two states gave 0 of 2 before. 0.89 USD.

Limits: two writer states, one model. Where the root ledger is not in git yet, an agent must run the command that the view prints; the harness runs it. The start text that names what is promoted is item 1 of `runtime/residuals/2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of`.
