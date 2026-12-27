# Gotchas

## codescout-companion

- **`block_reads: false` opts out the main agent only.** The guard still refuses a subagent's native reads and edits (`core/pre-tool.mjs`; measured 2026-12-27). The key is in `.claude/codescout-companion.json`, or in `codescout-routing.json` when the first file is absent; the boolean and the string `"false"` both work.
- **A deny goes through the JSON, with exit 0.** Claude Code ignores stdout on exit 2, so the reason never reaches the model.
- **`.codescout/cc_session_id` and `.buddy/.current_session_id` name the last session that started (or, for buddy, sent a prompt) here**, not yours: several sessions share the checkout. Your own id is `$CLAUDE_CODE_SESSION_ID`.

## buddy

More: `memory(action="read", topic="gotchas", project_id="buddy")`.

- **A missing PyYAML is silent** (found in CI, 2026-09-05). `consolidate.py` imports `yaml` at module level, and `hook_dispatch.py` turns every exception into exit 0. The guard in `run_session_start` limits the loss to the consolidation nudges, so keep a new use of `consolidate` inside such a guard; CI installs PyYAML in each job that runs buddy.
- **A subagent's event can carry the parent's `session_id`** (its compaction does). A handler tells them apart by `agent_id`. The rule "`startup` + another session id + less than 600 s" in `handle_session_start` is only the fallback for a host that sends no `agent_id`.
- **`loaded_skills.json` is one prompt behind.** The transcript is scanned at UserPromptSubmit, so a skill loaded in this turn is not in the ledger, nor on the `cs:` and `skills:` lines, until the next prompt.

## Codex: AGENTS.override.md replaces AGENTS.md in the same directory

Codex loads at most one instruction file per directory: `AGENTS.override.md`, else `AGENTS.md`, else the fallback names. An override that holds only the lines you want to add silently drops every public rule. Build it as the whole `AGENTS.md` plus the additions: `scripts/gen-local-instructions.sh` does this from `.codescout/private-facts.md` and writes `CLAUDE.local.md` (facts only) beside it. Both outputs are gitignored.

Measured again on Codex 0.180.0 (2026-12-27). The probe makes no model call: in a temporary git repository with a `MARKER-` string in each file, `codex debug prompt-input | grep -oE 'MARKER-[A-Z]+'`.

## The repository is public: no employer or host security detail in a tracked file

Boxes, trackers and memories under `docs/` and `.codescout/memories/` are tracked files that a push publishes. Never write an operator's employer, account type (team, enterprise), or the security products of a work machine (EDR, proxy, antivirus names) into them, even when the operator says it in the conversation. Write the measurable effect only ("starting node takes 1-2 s"). The pre-commit check (`scripts/check-oss-boundary.py`) finds only the words listed in `.codescout/private-tokens.txt`, so it does not replace this rule.

Local `main` is hundreds of commits ahead of `origin/main` (1,761 on 2026-12-27), and a branch made from it carries them all. Before a push, read `git diff origin/main..<branch> --stat`. For one change alone, build the branch from `origin/main` and cherry-pick.

## A prompt an agent types into a Claude Code terminal is recorded as typed by a human (2026-12-26)

Claude Code writes `origin: {kind: "human"}` on a user row whose keys an agent sent to the terminal (`tmux send-keys`, a pty script). The transcript cannot tell such a start from the operator's own, so anything that mines "the operator's prompts" takes harness probes for real sessions: 33 of 496 mined sessions (6.7%) on 2026-12-26, and a labeller gave every one in the held-out set the same kind.

Screen before you count: for each session, look in every transcript (subagent files included) for a tool call that names `send-keys` or a pty script in the 90 s before the first prompt, and compare its text with the prompt. A script that types from inside its own file is not seen. Run a positive control on a start you know was typed. Headless `claude -p` runs were not measured.
