---
kind: entry
status: open
title: A constitution rule with a glob that starts at the repository root (src/**) does not match a native Edit
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen (run, codescout constitution-check and a rule with `paths: ['solver/**']`):** with the path as a native call gives it, absolute, no rule comes back. The hook of a Codex `apply_patch` therefore says nothing; with `**/solver/**` it refuses the patch with the rule.

**Cause:** `constitutionDenyReason` (`codescout-companion/hooks/core/edit-guards.mjs`) hands the path to `codescout constitution-check --path` as it stands, and the binary matches the glob against that text (`find_matching_rules` in codescout `src/librarian/tools/constitution_check.rs`). `file_path` of Edit and Write is absolute; `path` of a codescout edit is mostly relative, so the same rule holds there.

**Fix, not started:** make the path relative to `--project` when it lies in it, in the binary (one place for every caller) or in the hook.
