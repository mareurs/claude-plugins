---
kind: entry
status: open
title: subagent-driven-development deletes its plan workspace at the end, and with it the only copy of the rulings, briefs and reports
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:d81e4594-6bf9-4133-a41a-9db16f08af9f'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: high
status_since: 2026-11-29
---

**Summary:** the superpowers `subagent-driven-development` skill (7.0.2) ends with "Final review clean: delete this plan's workspace". The workspace `.superpowers/sdd/<plan>/` is git-ignored and holds the controller's ledger (every ruling, each task's verdict and fix rounds, the deferred Minor items), the implementer briefs and the reports. Deleting it loses the design reasoning behind the code. Affects every repository where a session runs SDD; the operator: "nu trebuie sa pierdem documentele de design".

**Symptom:** at the end of the overseer piece 1 execution (2026-11-29), the controller `kat:4c12986d` (`overseer-4f`) reported: "Spațiul de lucru `.superpowers/sdd/` nu l-am șters încă. Conține ledgerul cu toate rulings R1–R48 și raportul fiecărui task, iar skill-ul cere ștergerea". It held back only because it judged the content worth keeping; a controller that follows the skill to the letter deletes it.

**Reproduction:** run `superpowers:subagent-driven-development` on any plan to the end. Before the last step, `git check-ignore .superpowers/sdd/<plan>/progress.md` prints the path (ignored by the workspace's own `.gitignore`), and nothing outside the workspace holds the rulings. claude-plugins HEAD at filing: `8e597200`.

**Root cause:** `~/.claude-*/plugins/cache/superpowers-marketplace/superpowers/7.0.2/skills/subagent-driven-development/SKILL.md:80` and `:96-97` (the flow's last box, "Final review clean: delete this plan's workspace", before `finishing-a-development-branch`). The skill treats the workspace as scratch, but by the end it is the only record of why the code looks as it does. Upstream skill, not in this repository.

**Evidence:** overseer repository: the piece 1 workspace was 1.5 MB, of which 208 KB was `progress.md`, `task-N-brief.md` and `task-N-report.md` (the rest are `review-*.diff`, which `git diff` rebuilds). The watcher archived those files by hand in `overseer:docs/sdd/2026-11-29-plan-piece-1-the-core/` (commit after `161aa0c`) before any deletion.

**Fix:** in this repository, since the skill is upstream. Options, to choose: (a) a `codescout-companion` `PreToolUse` guard that refuses `rm` of `.superpowers/sdd/<plan>` while `progress.md` there has no committed copy, and names the archive step; (b) a short companion skill or hook text that runs at the SDD finish: copy `progress.md`, `task-*-brief.md` and `task-*-report.md` to `docs/sdd/<plan>/` (or the project's design box) and commit, then delete; (c) report it upstream to superpowers as well. (a) plus (b) keeps it working whatever the upstream does.

**Tests added:** none yet.

**Decision (2026-11-29, operator):** do (a) and (b). (c) is not chosen.

**Resume:** build (a) and (b) together. Write the guard's test first, in `codescout-companion/hooks/pre-tool-guard.test.sh` style: an `rm` of `.superpowers/sdd/<plan>` is refused while `progress.md` there has no committed copy, and allowed once the archive is committed. Then add (b), the archive step at the SDD finish. The archive layout is the one the overseer used: `docs/sdd/<plan>/` with `progress.md`, `task-N-brief.md` and `task-N-report.md`, and no `review-*.diff`.
