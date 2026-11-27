---
kind: entry
status: open
title: Buddy skill ledger omits skills injected natively by Codex
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
severity: medium
status_since: 2026-11-27
---

## Summary

The Buddy 0.12.6 skill ledger omits companion skills that Codex has loaded natively. Consumers of the ledger receive no entry for the skill.

## Reproduction

In a new Codex CLI 0.172.0 session with Buddy 0.12.6 and Codescout Companion 1.23.12 enabled, invoke `$codescout-companion:reconnaissance` and make a tool call. In a live local replay, the first model request contained the full skill body, and the Codex rollout stored it as a `response_item` message with a skill name and path. The live ledger contained no entry. Rebuilding a fresh ledger with the installed Buddy scanner advanced the offset to the end of the completed rollout and still recorded no skills.

## Root cause

`buddy/scripts/skill_ledger.py::_skill_ids_in_line` recognizes the Claude transcript's `Skill` tool use and command markers. In a positive control, the same scanner recorded the equivalent skill ID from a legacy-shaped tool event.

## Resume

Recognize native Codex skill activation in the ledger while retaining its existing filtering and replay semantics. The current replay establishes the missing ledger entry.
