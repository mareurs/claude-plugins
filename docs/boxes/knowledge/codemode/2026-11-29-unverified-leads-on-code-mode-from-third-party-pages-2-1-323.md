---
kind: entry
status: done
title: 'Unverified leads on Code Mode from third-party pages: 2.1.323, 2.1.327, an ask rule for REPL, hooks on REPL'
closed: 2026-12-24
created: 2026-11-29
entry_kind: question
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-12-24 open -> done codescout:c659121b-e67e-423d-8549-9ff0ae95ca91'
source: third-party pages via researcher report 2026-11-29
status_since: 2026-12-24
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

## Closed

Every claim is confirmed. The operator closed it on 2026-12-24 (the operator's decision log, entry 2026-12-24-code-mode-leads-from-third-party-pages-the-operator-closed).

Read on 2026-12-24: https://code.claude.com/docs/en/code-mode, https://code.claude.com/docs/en/hooks, and the claude-code CHANGELOG. "Tested" means two `claude -p` runs with Haiku on 2.1.358, Code Mode set in the `env` block of `--settings`.

- Code Mode was added in 2.1.323 (changelog).
- Code Mode with a mod that hooks tool calls needs 2.1.327 or later (docs, changelog). It is a limit on the pair, not on mods alone.
- `{"permissions": {"ask": ["REPL"]}}` asks before each script (docs). Tested: with nobody to answer, the script did not run, in `bypassPermissions` too.
- A `PreToolUse` hook that matches `REPL` reads `tool_input.code` (docs, tested).
- A `PostToolUse` hook that matches `REPL` receives the output in `tool_response` (docs, tested) and can change it with `updatedToolOutput` (docs, tested: [[2026-12-24-a-posttooluse-hook-on-repl-redacts-what-claude-reads-not-the]]).
- `PreSkillShellCommand` exists since 2.1.332 and can only block (docs, changelog).

The points listed as not found:

- **Opt-in:** needs Opus 5.5, Sonnet 5.5, Haiku 5.5, Fable 5.2 or later, and a restart after the variable is set. It does not start through a gateway or proxy (docs, seen in a run with `ANTHROPIC_BASE_URL` set).
- **Nested calls:** `deny` and `ask` rules and `PreToolUse` hooks apply to each call under the tool's usual name, MCP tools included. In auto mode the classifier reviews the code, not each call.
- **Sandbox:** covers the shell commands that code runs. The JavaScript and its file, web and MCP calls run outside it.
- **Known limits:** the section "Code Mode limitations" of the docs page.
