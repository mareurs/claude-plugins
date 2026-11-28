---
kind: entry
status: fixed
title: prompt-hamsa records its audits as augmentation params, which codescout will refuse; it must write to a box
closed: 2026-11-28
created: 2026-11-25
entry_kind: bug
log:
- '2026-11-25 open created codescout:71d13fb6-69a1-4c81-a031-75bc3b531573'
- '2026-11-28 open -> fixed codescout:anonymous'
status_since: 2026-11-28
---

**Summary:** The `buddy:prompt-hamsa` skill records each audit as a row of `params.audits` of the `prompt-hamsa-audit-log` tracker (an augmentation params ledger). codescout is removing params as a store: after its plan E7b-2 lands, every write of params is refused (`append_entry` with params on an `entry_collection` document, `update_entry`, and `doc(augment)` setting `params`). From that release the skill can no longer record an audit or fill an `outcome`, in any repository. Design: codescout `docs/superpowers/specs/2026-11-25-typed-state-file-homes-design.md` (§ E7b-2), decisions D11 and B (operator, 2026-11-25).

**Symptom:** None yet. Expected after the codescout release that carries E7b-2 step 3: the write the skill prescribes is refused with a line that names the document and says params ledgers move into boxes with `codescout trackers`.

**Reproduction:** Not reproducible before that release. Read `buddy/skills/prompt-hamsa/SKILL.md:52` ("Every audit … appends one row to the `prompt-hamsa-audit-log` tracker … fill `outcome` when evidence lands") and `docs/augmentations/docs-trackers-prompt-hamsa-audit-log.yaml:3` (`entry_collection: audits`; its prompt says append by reading `audits`, adding the row and writing the full array back). claude-plugins HEAD at filing: `cb3e098`.

**Root cause:** The skill depends on the augmentation params store. codescout D11: the derived index of committed files is the only store; params have no file home and are not given one (operator decision B: params ledgers end and become boxes).

**Evidence:** codescout catalog audit shard `.codescout/audit/ripper-65e654-202611.jsonl`: `artifact_augmentation` updates on codescout's `docs/trackers/prompt-hamsa-audit-log.md` through 2026-11-20, so the skill is in live use.

**Fix (what this repository must do; the work belongs here, not in codescout):**
1. Migrate this repository's `docs/trackers/prompt-hamsa-audit-log.md` into a box with the `codescout-companion:migrating-trackers` skill: `codescout cutover export` scoped to the tracker and its sidecar (moves the catalog params into the file), commit, then `codescout trackers inventory`, the mapping file, `trackers apply`, `trackers check`. Pick a box key that every repository can use (for example `prompt-hamsa`); codescout migrates its own copy with the same key in E7b-2 step 1.
2. Change `SKILL.md:52` (and any other line that names the tracker or `params.audits`) so that:
   - a new audit is `codescout box <key> add` with gap, move and prediction as fields or body;
   - an `outcome` is filled with `codescout box <key> edit` on that entry, not a params patch;
   - the text stays repo-neutral, and says what to do when the project has no such box (create it with `codescout box new`, or record in claude-plugins' box). Decide which.
3. Release this change no later than the codescout release that refuses params (codescout decision D10: skills that assume catalog behaviour change in the same release). codescout's E7b-2 step 3 waits on this entry.

**Tests added:** none yet.

## Now

**Done 2026-11-25:**
- The 24 audits are entries of the box `prompt-hamsa` (`04052ab`), made from the template `buddy/skills/prompt-hamsa/box` (`f2f6772`). Each entry holds its row fields verbatim, and A-1 to A-6 hold their record section verbatim; a body-compare script found no loss.
- The flat tracker is moved to `docs/research/2026-11-25-prompt-hamsa-audit-history.md` and holds only its History section; the augmentation sidecar is removed; citations are re-pointed (`aebb689`).
- The first live audit (after buddy 0.12.3) found that the prescribed line `add --title "<gap>"` exits 2 (`body is missing or empty`). Fixed in `40c87e1` (`--text body -`, the fields on stdin); the audit itself is filed (`2026-11-25-the-always-loaded-core-carried-the-measuring-how-to-and`). The cause sits in codescout's `issues` template (codescout bug `2026-11-25-the-issues-template-tells-an-agent-to-leave-the-body-empty`).
- buddy 0.12.4 (`3a02239`) is released with that fix and recorded in all four profiles; verification `6b6d0be`, 39 rows green. **Not pushed.**

**Local verification, 2026-11-27:**
- Fresh Claude Code invocations in all four profiles report Buddy 0.12.5 enabled from their own cache. The installed skill, box template and eval reference match the repository files.
- With Codescout 0.15.0 and an isolated catalog, the installed recipe created a box and added an audit from a linked worktree with `--project <main>`. The audit was committed in the fixture's main checkout. Closing it as `held` recorded the outcome under `## Closed`, and the state persisted in Git.
- Codescout moved its audits to `docs/boxes/quality/prompt-hamsa/` and the protocol to `docs/research/2026-11-25-prompt-hamsa-protocol.md` in `b69998317`. Both references here point to the migrated protocol after `1c86aa0`.

**Local verification, 2026-11-28:**
- Fresh `claude plugin list --json` calls reported Buddy 0.12.7 enabled in all five configured Claude Code profiles. All four checked-in `prompt-hamsa` files matched each profile's versioned cache byte for byte.
- In an isolated Git repository using the installed 0.12.7 box template, the recipe created the box, auto-committed an audit with `box add`, and persisted a `held` outcome with `box close` and a commit.
- The recent audit commits examined in the Codescout box carry Codex session trailers. A cold Claude Code skill invocation that files an ordinary audit remains to be observed.

**Cold Claude Code verification, 2026-11-28:**
- A fresh session with Buddy 0.12.7 and CodeScout MCP was asked to use the installed skill to audit a synthetic receipt prompt and file it. The request supplied no filing commands.
- The session invoked `buddy:prompt-hamsa`, created the box and committed the audit via `codescout box prompt-hamsa add`. Commit `ac75ba3` in the disposable repository contains all 11 critique fields. The audit stays open with its prediction unobserved, and the fixture prompt is unchanged.
- The prior installed-template test verifies that an observed outcome can be closed and committed. This run establishes local acceptance for the installed recipe.

**Remaining rollout:** Publication and restarts across the profiles are release operations. The old catalog lookup `e34f27e925bf516b` was previously reported with `entry_collection: audits` after the move. That catalog cleanup belongs to Codescout E7b-2.

## Fix provenance

- **SHA:** `f2f6772020adda9da0e4c5dc5c53728a4b12ef9c` (`main`)
- **patch-id:** `c9383bed30023c7fb97ac80c71699150ae3c8ae9`
- **SHA:** `1c86aa09c38f211f7ef0a1bde896e8691c41a922` (`main`)
- **patch-id:** `9390b2b471410d8d9cd58f8b1e8c3fd03a03bf02`

## Closed

Verified locally through a cold Claude Code session with Buddy 0.12.7. The installed prompt-hamsa skill created its box and the audit was committed by CodeScout. The earlier isolated recipe check also verified closing an outcome in Git.
