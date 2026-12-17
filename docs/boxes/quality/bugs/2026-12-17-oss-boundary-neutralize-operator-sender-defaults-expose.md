---
kind: entry
status: open
title: 'OSS boundary: neutralize operator sender defaults, expose notices --since-ms JSON, and scrub private consumer mentions'
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:anonymous'
severity: medium
status_since: 2026-12-17
---

**Summary:** `claude-plugins` (`session-bridge`, `codescout-companion`, `codescout-display`, and skill evals) is an open-source repository and must remain completely agnostic of private sibling consumer repositories in the maintainer's local umbrella (`overseer`). Today at `f639e680`, `session-bridge` hardcodes `"overseer (operator)"` and `"overseer-operator:0"` as default operator identities, lacks an all-repos `--since-ms` JSON CLI query over `notices.db` (forcing an external consumer to open `notices.db` directly via SQLite), depends on a live checkout of the private sibling repository in a `box-layout` eval fixture, and mentions the private sibling repository across ~29 source, test, eval and documentation files.

**Symptom:**
1. `session-bridge` operator CLI hardcodes private product names in help text, default sender label and ask caller identity:
   - `session-bridge/mcp-server/src/main.rs:76`: `/// Act as the local Overseer operator via an exact key and session id (JSON on stdin).`
   - `session-bridge/mcp-server/src/main.rs:127`: `"" => "overseer (operator)".to_owned(),`
   - `session-bridge/mcp-server/src/main.rs:177`: `tools::ask_target(target, "overseer-operator:0", &request, &roots, &state).await`
2. `session-bridge notices --json` (`session-bridge/mcp-server/src/main.rs:78-86,194-208`) requires `--repo <dir>` and `--after <seq>` and exits 0 silently on internal DB errors, so external multi-repo consumers open `notices.db` directly via SQLite (`SELECT seq, at_ms, repo, ... FROM notice WHERE at_ms >= ?`).
3. `codescout-companion/skills/box-layout/evals/overseer-non-default-boxes/` (`case.yaml`, `place-files.sh`, `graders/04-unplanned-changes-listed.md`) reads from a local checkout of the private sibling repository, and `codescout-display/tests/messages*.test.ts*`, `session-bridge/README.md:177`, `session-bridge/mcp-server/{src,tests}/`, and `docs/{boxes,superpowers}/` name the private consumer directly.

**Reproduction:**
At `HEAD` (`f639e680` on `main`):
```sh
git rev-parse HEAD
rg -l -i '\b(overseer|broca)\b' session-bridge/ codescout-companion/ codescout-display/ docs/
```

**Root cause:**
1. `session-bridge/mcp-server/src/main.rs:76,127,177` (read at `f639e680`, 2026-12-17) used the first local consumer's product name as the default operator identity instead of a generic `"operator"` / `"local-operator:0"` default (`7621d3c5` added optional `sender` JSON input but kept `"overseer (operator)"` when absent).
2. `session-bridge notices` (`session-bridge/mcp-server/src/main.rs:194-208`) was built for single-repo shell scripts rather than as a versioned multi-repo `--since-ms` JSON read contract.
3. Skill eval fixtures (`codescout-companion/skills/box-layout/evals/`) and comments/tests in `session-bridge` and `codescout-display` referenced the local private repository directly, with no pre-commit or CI leak-guard.

**Evidence:**
- `session-bridge/mcp-server/src/main.rs:126-129`:
  `match name.trim() { "" => "overseer (operator)".to_owned(), name => format!("{name} (via operator)"), }`
- `codescout-companion/skills/box-layout/evals/overseer-non-default-boxes/place-files.sh:3`:
  copies live files from the private sibling repository path when `OVERSEER_REPO` is unset.

**Fix:**
1. **Neutralize `session-bridge` operator defaults and extend `notices --json` (Contract 5):**
   - Change the default empty/absent `operator_sender` in `session-bridge/mcp-server/src/main.rs:127` to `"operator"`, the `OperatorAction::Ask` caller id at line 177 to `"local-operator:0"`, and line 76 help text to `"local operator"` (updating unit/integration tests at `src/main.rs:737,763,769` and `tests/agy_ask.rs:343`). External callers that want a named prefix already pass `sender` in JSON (`<sender> (via operator)`).
   - Extend `session-bridge notices` (`session-bridge/mcp-server/src/main.rs:78-86,194-208`) with `--all-repos` and `--since-ms <ms>` alongside `--json` (`{schema_version: 1, notices: [...]}`), returning `{schema_version: 1, notices: []}` when `notices.db` does not exist and a non-zero exit when the database exists but cannot be read.
2. **Scrub `HEAD` across `claude-plugins` (zero feature loss):**
   - Replace `overseer (probe)` / `overseer (probe-sender)` in `codescout-display/tests/messages.test.ts` and `messages-register.test.tsx` with `operator (probe)` / `operator (probe-sender)`.
   - Replace `codescout-companion/skills/box-layout/evals/overseer-non-default-boxes/` with a self-contained committed multi-box fixture directory (no external repo copy), and generalize `codescout-system-box/prompt.md:8`.
   - Generalize comments and prose in `session-bridge/README.md:177`, `session-bridge/mcp-server/src/{agy.rs:22,sessions.rs:79}`, `session-bridge/mcp-server/tests/{agy.rs:123,344,375,json_row.rs:16}`, and tracked `docs/{boxes,superpowers}/`.
3. **Regression gate & history rewrite integration:**
   - Add a pre-commit and CI leak-guard rejecting private sibling identifiers and verifying `LIBRARIAN_WORKSPACE="" codescout box check`.
   - Include the private-identifier replacement rules in `replace.txt` when the scheduled git history rewrite runs after `2026-12-27`.

**Tests added:**
None yet (tracking issue filed ahead of Contract 5 implementation and `HEAD` scrub, per operator ruling of 2026-12-17).

**Resume:**
Implement Contract 5 (`operator_sender` neutral default and `session-bridge notices --all-repos --since-ms --json`) with `cargo test` in `session-bridge/mcp-server`, coordinate the consumer switch, then execute the `HEAD` scrub + pre-commit/CI leak-guard across `claude-plugins`.
