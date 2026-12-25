# Gotchas

## Cross-Project

- **Release rosters are checkout-local.** The root `.env` controls which profiles the release scripts check and update. Buddy shares global state through `${BUDDY_HOME:-~/.buddy}` across Claude Code profiles. Its one-time migration discovers legacy per-profile Buddy directories at runtime.
- **installPath profile drift.** `installPath` in installed_plugins.json must start with the owning profile root. Cross-profile paths cause hooks to load from the wrong cache dir.
- **A directory-source marketplace loads in place; every other install loads a versioned copy.** On a machine whose marketplace is this checkout, Claude Code reads hooks and skills from the working tree (measured with 2.1.357), so an edit is live without a release: a hook at the next call or reload, a skill in a session that starts afterwards. A git-source install and Codex read the versioned copy, so a change reaches them only through `release.sh`. Do not tell a user of the published plugin that an edit is live. Table and measurements: memory `plugin-load-channels`.

## codescout-companion Specific

- **`block_reads` accepts BOTH boolean `false` and string `"false"`.** Measured 2026-08-27 through `detectFor()` — the entry point `pre-tool-guard.mjs:30` calls: either form yields `BLOCK_READS=false`, an absent key yields `true`. `detect.mjs:157` and `detect.py:204` both test the two forms. This bullet previously claimed the boolean was silently ignored by a jq `// empty`; that code was never shipped — it exists only in `docs/plans/2026-02-26-plugin-refactor-plan.md:78`, and `detect-tools.sh` is a thin shim over `detect.py` that parses no config at all. See `guard-hardening-session-log:F-2`.
- **`marketplace.json` must have NO version fields.** Claude Code reads version from `plugin.json` at install time; duplicating in marketplace causes silent drift.
- **Always exit 0 in codescout-companion hooks.** Exit 2 ignores stdout — `permissionDecisionReason` never reaches Claude. Use `permissionDecision: "deny"` in JSON output instead.

## buddy Specific

- **`set -e` + command-substitution in buddy hooks.** buddy hook scripts run under `set -e`. A bare `VAR=$(python3 -c "…" 2>/dev/null)` aborts the whole hook if the python exits non-zero (the `2>/dev/null` hides the trace but not the exit code). Append `|| true` to every such advisory assignment so a nudge-path hiccup can't take down the critical session-reset/persona-reload block. (Fixed in `session-start.sh` 2026-06-14; the migrate + final state-handler calls were already guarded.)
- **Subagent detection in SessionStart.** buddy distinguishes subagents from real sessions via `source=="startup"` + session_id diff + 600s window. Real sessions get full signal reset; subagents get only their own codescout tool log cleared.
- **Repo name drift.** Old docs/configs reference `sdd-misc-plugins` (previous GitHub repo name); current name is `claude-plugins` (`mareurs/claude-plugins`).
- **`loaded_skills.json` is eventually-consistent (scan-lag).** The statusline skill ledger (`.buddy/<sid>/loaded_skills.json`) is written ONLY by buddy hooks calling `scan_transcript` (`buddy/scripts/skill_ledger.py`), which reads transcript bytes past the saved `transcript_offset`. A `Skill` `tool_use` line written *after* the last scan won't register until the next hook fires — so a mid-turn read of the ledger can show stale/empty `"skills": {}` even though the load is already in the transcript. (Verified 2026-06-16: Skill line began at byte 460387, ledger `transcript_offset` was 457319 → ledger looked empty; NOT a detection bug.) Before concluding a skill "didn't register," compare the Skill-line byte offset (`grep -b '"name":"Skill"'`) against the ledger's `transcript_offset`, or force a `scan_transcript` pass — don't trust the snapshot. Same applies to the `cs:`/`skills:` statusline lines, which read from this ledger.

## Tool Routing (codescout MCP)

- **Markdown ops were the #1 Iron-Law slip in this repo.** A month of `.codescout/usage.db` (5961 calls) shows 135 server rejections for wrong-tool routing; 68 are markdown — `read_file`→`read_markdown` (39, IL4) and `edit_file`→`edit_markdown` (29, IL5). **That measurement predates the 2026-09-02 tool collapse**, which retired `read_markdown`/`edit_markdown` and IL-4 itself; markdown now routes through `read_file` (heading-addressed) and `edit_file` (heading+action), or `doc` for a librarian-managed tracker. The repo is still docs-dense (`docs/trackers/`, `docs/superpowers/specs/`, `*/SKILL.md`, `CLAUDE.md`), so reach for the heading-addressed form on any `.md` *first*, before the server bounces you. Source slips trail behind: `read_file` on source→`symbols(include_body=true)` (45, IL1), `edit_file` with `def`→`edit_code` (22, IL2). Full evidence: `docs/trackers/archive/codescout-usage-audit-session-log.md` (U-1..U-4).

## buddy CI: a missing PyYAML makes SessionStart a silent no-op (measured 2026-09-05)

Measured 2026-09-05: this is why `.github/workflows/cross-platform-hooks.yml` failed on every push since 2026-07-09 — its bare `actions/setup-python@v5` never installed PyYAML, so SessionStart's side effect (writing `.buddy/.current_session_id`) never happened on CI, while it passed locally on any machine whose system `python3` happens to have PyYAML already. Reproduced by forcing `import yaml` to fail via `PYTHONPATH` shadowing: pointer unwritten, no error surfaced. The fix is two-sided — guard the import in `run_session_start` (matching every other block there) AND install PyYAML in CI (the workflow now has an `Install PyYAML` step in each job); neither alone closes the gap. Why it stays silent: `consolidate.py` imports `yaml` at module level, `hook_entry.run_session_start` imports from that module, and `hook_dispatch.main()` catches the ImportError and returns 0.

## Codex: AGENTS.override.md replaces AGENTS.md in the same directory

Codex loads at most one instruction file per directory, in the order `AGENTS.override.md`, `AGENTS.md`, then the fallback names. An override therefore replaces `AGENTS.md` at that level; it does not extend it. Measured on Codex 0.167.1 (2026-11-13) and again on 0.171.0 (2026-11-25): a root with both files and a nested `sub/AGENTS.md` loads the override at the root, and from `sub/` loads the override and then the nested file. The base file is ignored. The official page says the same ("Codex includes at most one file per directory"; files from the root down are joined with blank lines; total cap `project_doc_max_bytes`, 32 KiB). An override that holds only the lines you want to add silently drops every public rule. Build the override as the whole text of `AGENTS.md` plus the additions: `scripts/gen-local-instructions.sh` does this from `.codescout/private-facts.md` and writes `CLAUDE.local.md` (facts only) beside it; `tests/test-gen-local-instructions.sh` pins it. Both outputs are gitignored. Probe method: a temp git repo with `MARKER-` strings in each file, then `codex exec --ephemeral -s read-only` asking which markers appear in its instructions.

## The repository is public: no employer or host security detail in a tracked file

`mareurs/claude-plugins` is a PUBLIC GitHub repository, and boxes, trackers and memories under `docs/` and `.codescout/memories/` are tracked files that a push publishes. Never write an operator's employer, account type (team, enterprise), or the security products of a work machine (EDR, proxy, antivirus names) into them, even when the operator says it in the conversation. Write the measurable effect only ("starting node takes 1-2 s").

Before any push of a branch made from local `main`, run `git diff origin/main..<branch> --stat` and read what goes out: local `main` can be hundreds of commits ahead of `origin/main`, and a branch made from `HEAD` carries them all. For a branch that only needs one change, build it from `origin/main` and cherry-pick that commit.

Incident 2026-11-28: a runtime entry naming such products reached a public branch; the branch was deleted, the commit was dropped from local `main` with `commit-tree` + `update-ref`, and the branch was rebuilt from `origin/main` with one commit.

## A prompt an agent types into a Claude Code terminal is recorded as typed by a human (2026-12-26)

Claude Code writes `origin: {kind: "human"}` on a user row whose keys an agent sent to the terminal (`tmux send-keys`, a pty script such as a `send.py`). A transcript cannot tell such a start from the operator's own. Anything that mines "the operator's prompts" (session kinds, the transcripts miner, usage counts by first prompt) takes harness probes for real sessions.

Measured 2026-12-26 on 496 mined sessions of the six profiles: 33 first prompts (6.7%) had a typing tool call in another transcript in the 90 s before them, 32 of these with the prompt text in the command; 17 came from one harness session. A labeller gave every such start in the held-out set the kind `errand`, so they inflated that kind and its agreement.

Screen before you count: for each session, look in every transcript (subagent files included) for a tool call that names `send-keys` or a pty script shortly before the first prompt, and compare its text with the prompt. Limit: a script that types from inside its own file is not seen. Run a positive control on a start you know was typed. Headless `claude -p` runs are a separate case and were not measured here.
