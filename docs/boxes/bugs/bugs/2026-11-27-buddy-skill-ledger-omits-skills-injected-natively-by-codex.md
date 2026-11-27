---
kind: entry
status: fixed
title: Buddy skill ledger omits skills injected natively by Codex
closed: 2026-11-27
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
- '2026-11-27 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-11-27
---

## Summary

The Buddy 0.12.6 skill ledger omits companion skills that Codex has loaded natively. Consumers of the ledger receive no entry for the skill.

## Reproduction

In a new Codex CLI 0.172.0 session with Buddy 0.12.6 and Codescout Companion 1.23.12 enabled, invoke `$codescout-companion:reconnaissance` and make a tool call. In a live local replay, the first model request contained the full skill body, and the Codex rollout stored it as a `response_item` message with a skill name and path. The live ledger contained no entry. Rebuilding a fresh ledger with the installed Buddy scanner advanced the offset to the end of the completed rollout and still recorded no skills.

## Root cause

`buddy/scripts/skill_ledger.py::_skill_ids_in_line` recognizes the Claude transcript's `Skill` tool use and command markers. In a positive control, the same scanner recorded the equivalent skill ID from a legacy-shaped tool event.

## Fix and verification

Count only the Codex content block marked `skills.selected_skill_instructions` with `skills` provenance on that same block. The native parser checks the skill envelope and keeps the Buddy command exclusion. The scanner retains its existing offset and treats only top-level response items as new activations.

Both regression cases failed before implementation. All 592 Buddy tests passed with the patch. Removing either metadata guard in a scratch mutation caused the corresponding regression to fail. With stock Codex CLI 0.172.0, the same cold-resume flow recorded no skills before the patch and one `codescout-companion:reconnaissance` activation afterward. The probe used a temporary copy of the Buddy package and renewed its trust in that profile only.

## Fix provenance

- **SHA:** 6a9f43b5d022b4a54965c67bb76deb12db27f953 (main)
- **patch-id:** 238668cb7c95ac6ddf9887546c71fc96cfebd8c4

## Closed

Buddy's source parser now recognizes the native Codex record shape and preserves ledger offsets across resumes. The live cold-resume probe with the candidate package recorded the selected skill once. The fix awaits a Buddy release.
