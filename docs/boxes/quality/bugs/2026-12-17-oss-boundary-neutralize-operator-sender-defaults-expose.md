---
kind: entry
status: fixed
title: 'OSS boundary: neutralize operator sender defaults, expose notices --since-ms JSON, and scrub private consumer mentions'
closed: 2026-12-17
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:anonymous'
- '2026-12-17 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-12-17
---

**Summary:** `claude-plugins` (`session-bridge`, `codescout-companion`, `codescout-display`, and skill evals) is an open-source repository and must remain completely agnostic of private sibling consumer repositories in the maintainer's local umbrella. Today at `f639e680`, `session-bridge` hardcodes a private supervisor product name in its default operator sender and ask caller identities (`session-bridge/mcp-server/src/main.rs:76,127,177`), lacks an all-repos `--since-ms` JSON CLI query over `notices.db` (forcing an external consumer to open `notices.db` directly via SQLite), depends on a live checkout of that private sibling repository in a `box-layout` eval fixture, and names the private sibling consumer across ~29 source, test, eval and documentation files.

**Symptom:**
1. `session-bridge` operator CLI hardcodes a private sibling product name in help text (`session-bridge/mcp-server/src/main.rs:76`), default empty-`sender` label (`src/main.rs:127`), ask caller identity (`src/main.rs:177`), and assertions (`src/main.rs:737,763,769`, `tests/agy_ask.rs:343`).
2. `session-bridge notices --json` (`session-bridge/mcp-server/src/main.rs:78-86,194-208`) requires `--repo <dir>` and `--after <seq>` and exits 0 silently on internal DB errors, so external multi-repo consumers open `notices.db` directly via SQLite (`SELECT seq, at_ms, repo, ... FROM notice WHERE at_ms >= ?`).
3. A `codescout-companion` `box-layout` eval case (`codescout-companion/skills/box-layout/evals/*-non-default-boxes/{case.yaml,place-files.sh,graders/04-unplanned-changes-listed.md}`) reads from a local checkout of the private sibling repository, and `codescout-display/tests/messages*.test.ts*`, `session-bridge/README.md:177`, `session-bridge/mcp-server/{src,tests}/`, `codescout-companion/skills/box-layout/evals/codescout-system-box/prompt.md:8`, and `docs/{boxes,superpowers}/` name the private consumer directly.

**Reproduction:**
At `HEAD` (`f639e680` on `main`):
```sh
git rev-parse HEAD
sed -n '75,77p;126,129p;176,178p' session-bridge/mcp-server/src/main.rs
LIBRARIAN_WORKSPACE="" codescout box check
```

**Root cause:**
1. `session-bridge/mcp-server/src/main.rs:76,127,177` (read at `f639e680`, 2026-12-17) used the first local consumer's product name as the default operator identity instead of a generic `"operator"` / `"local-operator:0"` default (`7621d3c5` added optional `sender` JSON input rendered as `<sender> (via operator)`, but kept the private default when `sender` is absent).
2. `session-bridge notices` (`session-bridge/mcp-server/src/main.rs:194-208`) was built for single-repo shell scripts rather than as a versioned multi-repo `--since-ms` JSON read contract.
3. Skill eval fixtures (`codescout-companion/skills/box-layout/evals/`) and comments/tests in `session-bridge` and `codescout-display` referenced the local private repository directly, with no pre-commit or CI leak-guard.

**Evidence:**
- `session-bridge/mcp-server/src/main.rs:126-129`: empty `name.trim()` falls back to `<private-product> (operator)` instead of `"operator"`.
- `codescout-companion/skills/box-layout/evals/*-non-default-boxes/place-files.sh:3`: copies live files from `$HOME/work/claude/<private-repo>` when its env override is unset.

**Fix:**
1. **Neutralize `session-bridge` operator defaults and extend `notices --json` (Contract 5):**
   - Change the default empty/absent `operator_sender` in `session-bridge/mcp-server/src/main.rs:127` to `"operator"`, the `OperatorAction::Ask` caller id at line 177 to `"local-operator:0"`, and line 76 help text to `"local operator"` (updating unit/integration tests at `src/main.rs:737,763,769` and `tests/agy_ask.rs:343`). External callers that want a named prefix already pass `sender` in JSON (`<sender> (via operator)`).
   - Extend `session-bridge notices` (`session-bridge/mcp-server/src/main.rs:78-86,194-208`) with `--all-repos` and `--since-ms <ms>` alongside `--json` (`{schema_version: 1, notices: [...]}`), returning `{schema_version: 1, notices: []}` when `notices.db` does not exist and a non-zero exit when the database exists but cannot be read.
2. **Scrub `HEAD` across `claude-plugins` (zero feature loss):**
   - Replace the private sender fixture prefix in `codescout-display/tests/messages.test.ts:17,82` and `messages-register.test.tsx:8,50,79` with `operator (probe)` / `operator (probe-sender)`.
   - Replace the external-checkout `box-layout` eval case under `codescout-companion/skills/box-layout/evals/` with a self-contained committed multi-box fixture directory (no external repo copy, neutral directory/case name), and generalize `codescout-system-box/prompt.md:8`.
   - Generalize comments and prose in `session-bridge/README.md:177`, `session-bridge/mcp-server/src/{agy.rs:22,sessions.rs:79}`, `session-bridge/mcp-server/tests/{agy.rs:123,344,375,json_row.rs:16}`, and tracked `docs/{boxes,superpowers}/`.
3. **Regression gate & OSS-only history-rewrite integration:**
   - Add a pre-commit and CI leak-guard rejecting private sibling identifiers across both tracked file contents and `git ls-files` paths, and verifying `LIBRARIAN_WORKSPACE="" codescout box check`.
   - Include the private-identifier replacement and `--filename-callback` rules in an OSS-only `replace-oss.txt` overlay (applied to `claude-plugins` and `codescout`, not to the private repository itself) when the scheduled git history rewrite runs after `2026-12-27`.

**Tests added:**
- `session-bridge/mcp-server/src/main.rs` and `session-bridge/mcp-server/tests/{agy_ask.rs,notices_cli.rs}` (Contract 5 neutral operator sender defaults and `notices --all-repos --since-ms --json`, landed in `3234b9f1`).
- `tests/test-oss-boundary.sh` covering `scripts/check-oss-boundary.py` (content scan, path scan, `--staged` pre-commit mode, linked-worktree `.codescout/private-tokens.txt` inheritance, and umbrella-free `codescout box check --json`).

## Fix provenance

- **SHA:** 3234b9f1f7c58ef60fd398a9f36ba7fa159ae8a1 (main)
- **patch-id:** 4ecd9db375ec48458e5a68faac08e42e40e4b75e

## Closed

Contract 5 (`session-bridge` neutral operator defaults and `notices --all-repos --since-ms --json`) landed in `3234b9f1`. The remaining `HEAD` scrub across `codescout-display` tests, `session-bridge` comments/tests/README, `codescout-companion/skills/box-layout/evals/non-default-boxes` (self-contained neutral fixture replacing the external-checkout eval), and `docs/{boxes,superpowers}/`, together with `scripts/check-oss-boundary.py`, `scripts/pre-commit-guard.sh`, `scripts/install-hooks.sh`, `.github/workflows/cross-platform-hooks.yml`, and `tests/test-oss-boundary.sh`, lands with this commit.
