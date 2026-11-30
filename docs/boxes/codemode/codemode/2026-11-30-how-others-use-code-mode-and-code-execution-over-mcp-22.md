---
kind: entry
status: open
title: 'How others use Code Mode and code execution over MCP: 22 findings, mostly third-party, that agree with our measurements'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: researcher subagent report 2026-11-30, saved in the session scratchpad (temporary); sources named in the body
status_since: 2026-11-30
topics:
- code-mode
- research
- mcp
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** a research pass (Sonnet subagent, researcher MCP plus fetched pages; no Reddit or X posts found; some items from search summaries only) found:
- Official docs https://code.claude.com/docs/en/code-mode: opt-in and experimental; each nested call still goes through deny/ask rules and PreToolUse hooks; the auto-mode classifier reviews the code, not each call.
- Third-party and anecdote (not primary): a REPL result over about 30,000 characters is cut to the first 18,000 and last 12,000 (claude-code issue 111373), so a paginated result looks complete; MCP tools marked `alwaysLoad` are not declared to the model in Code Mode and must be found with searchTools (issue 112925, unanswered); Claude Code shows the model only `structuredContent` when a result has both, and `outputSchema` changes nothing (a single-author guide at clawhub.ai/tenequm/skills/mcp-best-practices); MCP SEP-1624 says the two forms should be equivalent. Our probe confirms the structuredContent point (fact of 2026-11-30).
- Measured by others: Anthropic's post reports 150k to 2k tokens on one workflow; programmatic tool calling docs report 38% fewer input tokens on a 75-tool benchmark and about 8% more cost on one-or-two-call turns; Pydantic reports 5,276 runs with +16 points success and -58% cost on long tasks and +21 to 38% cost on small ones (benchmark code not public); a commenter on cloudflare/agents issue 2708 measured about 48% lower cost with typed outputs.
- Server advice (third-party): declare an outputSchema and stable named fields; paginate with a default limit, a cap, an opaque cursor, counts and a truncated flag; errors with code, retryable and allowed values; a failed list so an empty result is not read as none; idempotent writes (duplicate records after a failed snippet was rerun).

**Not found:** a measurement of a box CLI against an MCP tool in code mode; prompt injection specific to code mode.

**Why it matters:** the 18,000 + 12,000 cut is a limit our scripts can hit (a list tool's output near 30 KB); a truncation marker and a cursor at both ends of big outputs is the one piece of advice that costs the model nothing. Verify the 30,000-character rule on build 2.1.332 before relying on it.
