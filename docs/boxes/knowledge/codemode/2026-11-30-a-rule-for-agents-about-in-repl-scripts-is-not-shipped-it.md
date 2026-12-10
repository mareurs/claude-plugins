---
kind: entry
status: open
title: 'A rule for agents about $ in REPL scripts is not shipped: it only helped because of a limitation the redirect itself created'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: Haiku subagent experiments, n=6 per arm, 2026-11-29/30, fixture with a failing check.sh, invalid JSON and a 5000-line log
status_since: 2026-11-30
topics:
- code-mode
- repl
- agent-rules
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** We measured a short rule for agents about `$` in REPL scripts (use `.nothrow()`, read the exit code, query the buffer handle) against the same task with no rule. The rule helped while a failed `$` returned `exitCode: 1` and empty stdout, a limitation our own redirect created. After the redirect returned the native `Exit code N\n<output>` shape, a control with no rule was correct 6/6 (errors 3.00, equal to the number of failing commands; scripts 6.67; total 26.0). Decision: the rule is not shipped.

**Checked by:** Haiku subagents, n=6 per arm, an easy task and a harder one (fixture: a `check.sh` that exits 3, an invalid `data.json`, a 5000-line log with 792 ERROR lines, a notes file with seven `1.4.2` and one `1.4.20`), an automatic scorer, transcripts parsed for tool_use and is_error. The fixture and scorer sit in a session scratchpad and are not kept.

**Why it matters:** the fix belongs in the tool's behaviour, not in agent text (IRON LAW: replace, never add a second way). Before writing a rule for a tool, measure a control on the repaired tool.
