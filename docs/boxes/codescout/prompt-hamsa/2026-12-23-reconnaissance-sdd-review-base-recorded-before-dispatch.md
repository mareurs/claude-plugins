---
kind: entry
status: open
title: 'reconnaissance: SDD review base recorded before dispatch takes in peers'' commits; added a per-dispatch base rule'
created: 2026-12-23
entry_kind: audit
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
status_since: 2026-12-23
---

**Symptom:** A review package built from a HEAD recorded before dispatch held other sessions' commits (codescout bugs F-47: 4 commits instead of 1; F-48: 20 files instead of 3).
**Prompt under audit:** `codescout-companion/skills/reconnaissance/SKILL.md`, beside `superpowers:subagent-driven-development` 7.1.0.
**Read-as-stranger gap:** the SDD skill says to record BASE before dispatch and states no shared-branch case, so a stranger follows it.
**Decoration to cut:** the Skill maintenance section (eval history), moved to references/maintenance.md.
**Contract missing:** none.
**Placement defects:** the rule sits in the recon skill, which is loaded before a dispatch; it must survive in context until the review.
**Eval status:** absent (claim is unverified).
**Recommended next move:** release, then watch the next SDD run on a shared checkout.
**Prediction:** a controller that loaded the recon skill passes `<first>^ <last>` to review-package, not a recorded HEAD.
**Confidence:** medium (two skills give different instructions; the new one says which it replaces).
**Outcome:**
