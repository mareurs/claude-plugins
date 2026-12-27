---
kind: entry
status: done
title: 'Operator decides: the git remote desktop and the orphan sdd pins'
closed: 2026-12-27
created: 2026-12-25
entry_kind: residual
log:
- '2026-12-25 open created codescout:43a23936-25e7-4fd2-b484-f11544bf98da'
- '2026-12-27 edited:title codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
---

- The git remote `desktop` points at `/home/marius/restore-staging/work/claude/claude-plugins`, which does not exist on the laptop. The operator decides whether to repoint or remove it.
- `check-profile-parity.sh` lists 3 orphan `sdd` pins (one in `~/.claude-codemode`, two in `~/.claude-stef`); `scripts/prune-orphan-pins.sh sdd` shows them, `--apply` removes them.
- `knowledge/patterns/2026-11-24-a-result-too-large-for-the-context-becomes-a-pointer-and-a` is suspect: its anchor `subagent-guidance.mjs` changed. `tests/test-subagent-guidance.sh` passes (78 of 78, 2026-12-25); read the diff since 2026-12-20, then `reaffirm`.

**Promoted from:** scratch box of session f89fb351-d513-4860-a36f-08913d1233cd, entry 2026-12-25-claude-plugins-small-leftovers-of-the-sweep-2026-12-25-git (moved by the root view of session 43a23936-25e7-4fd2-b484-f11544bf98da)

## Now

2026-12-28: the suspect decision is reaffirmed. Open, both for the operator: the git remote `desktop` (repoint or remove) and the orphan `sdd` pins (`scripts/prune-orphan-pins.sh sdd`, then `--apply`).

## Closed

Operator, 2026-12-28: "da, scoate remote-ul desktop și șterge versiunile vechi de sdd". The remote `desktop` is removed. Seven of its branches held commits that no other branch has, and their source folder is gone, so they are kept in this clone as `refs/archive/desktop/*` (`git for-each-ref refs/archive`). `main` has no upstream now. The three orphan `sdd` pins are removed (one in `~/.claude-codemode`, two in `~/.claude-stef`; backups `installed_plugins.json.bak-orphan-20261228`); parity holds at sdd 3.0.8.
