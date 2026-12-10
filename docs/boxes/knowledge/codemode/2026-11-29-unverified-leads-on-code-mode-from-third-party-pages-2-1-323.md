---
kind: entry
status: open
title: 'Unverified leads on Code Mode from third-party pages: 2.1.323, 2.1.327, an ask rule for REPL, hooks on REPL'
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: third-party pages via researcher report 2026-11-29
status_since: 2026-11-29
topics:
- code-mode
- repl
---

**What:** The same researcher run found claims in third-party pages that this repository has not verified. Treat each as a lead.
- Code Mode was introduced in Claude Code 2.1.323 (blakecrosley.com guide). The refinement call found no changelog text for it.
- A mod that hooks tool calls needs 2.1.327 or later (harness-engineering.fr).
- A permission rule `{"permissions": {"ask": ["REPL"]}}` gates each script; a `PreToolUse` hook matching `REPL` can read `tool_input.code`; a `PostToolUse` hook can filter the output (harness-engineering.fr).
- A `PreSkillShellCommand` hook event was added (cited to the official changelog, text not seen).
Not found at all: whether the opt-in depends on the model or on startup state, the sandbox, the permission prompts for nested calls, MCP tools inside scripts, known issues.

**Checked by:** (a question: the check that would settle it follows) read https://code.claude.com/docs/en/changelog and https://code.claude.com/docs/en/code-mode whole (not a snippet) and the claude-code repository CHANGELOG for 2.1.323 and 2.1.327; then test the `ask` rule and a `PreToolUse` hook on `REPL` in a throwaway profile. This repository already measured the nested-call part: see the entry on `repl_` ids.
