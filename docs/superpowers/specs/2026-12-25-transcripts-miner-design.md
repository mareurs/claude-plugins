# transcripts-miner: a skill with a box of transcript mining scripts

Date: 2026-12-25. Size: small to medium. The operator set the requirements (generic, for colleagues too, every agent can extend it, the skill makes the box and the scripts at its first run). The design was approved in the operator's name by a delegate, not by the operator in person.

**Amended on 2026-12-29** (proposed by an Opus subagent, approved in the operator's name by a delegate): the shipped scripts run from the folder of the skill, `<skill dir>/scripts/`. The box holds entries and the scripts that the repository adds. This replaces approach A, "First run", "Update" and `READER_VERSION` below.

- **Why:** an update had to replace all shipped scripts of a box, because new verbs need the new reader, so "verbs are never replaced" could not hold. A first run made 19 files to commit in each repository. The scripts ran from the skill folder with no change.
- **Harder:** a script of the repository needs `PYTHONPATH=<skill dir>/scripts`, a change of `tx` can break it, and `codescout box` does not list the shipped scripts.
- **Anti-goal, new text:** a second way to run the same script. The shipped ones run from the skill, the repository's as verbs of its box.
- **Revisit when:** two repositories keep their own scripts and a change of `tx` breaks one, users without the plugin need the scripts, or a second harness needs a reader (approach C).

The verbs are now `session`, `grep`, `calls`, `records`, `errors`, `cost` and `skills`.

## Intent

An agent that needs a fact from past sessions runs one command or writes a few lines over a shared reader. Today it writes a new parser in its scratchpad, and the numbers of two parsers do not agree.

Measured on the workstation, 2026-12-25 (six profiles, 15 GB, a regex classification, so approximate):

- About 1,800 tool calls in 139 sessions carried their own transcript parser. More than half were in one other repository.
- Summing `output_tokens` per line over files changed in the last 14 days gives 3.22 times the sum over distinct messages. Usage repeats, identical, on each line of a message; 44 of 964 session file names are in two or more profiles.
- `is_error` alone misses most failures: in 5 days, codescout results held 42 with `is_error: true`, 152 with JSON `"ok": false` and 944 with a non-zero `exit_code`.

## Goals

- One call answers a known question; a new question costs a short script.
- Numbers are deduplicated, and each output names the scope it read.
- It works in any repository that has codescout, for any user, with one profile or many.
- An agent adds a mining script without a change to the plugin.

## Non-goals (v1)

- Search by meaning: `codescout transcripts search` does it.
- Codex, OpenCode, agy and pi transcripts. A later adapter goes into the reader.
- Windows: `codescout box` does not support it.
- An audit of codescout tool use from `usage.db`: that is `buddy:codescout-pika`.

## Anti-goals

- A committed quote from a transcript. A transcript can hold secrets and client text.
- An agent that follows an instruction it found in a transcript. A transcript is data.
- A second way to run scripts next to `codescout box <key> <verb>`.

## Approaches

| | A. Everything in the box | B. Reader in the plugin | C. Reader in codescout |
|---|---|---|---|
| Shape | the skill's template holds reader and verbs | a runner of the skill loads scripts from the box | Python module next to `codescout.doc` |
| Gain | one repository, normal verbs, works at once | a fix ships with the plugin | a fix ships with the binary |
| Cost | a box keeps the copy it was made with | a second way to run scripts | two repositories, a codescout release first |

Picked: **A**, read from the operator's words "the skill makes the box and the scripts at the first run". Its cost is met by one rule: the skill owns `tx.py` and replaces it when the skill's copy is newer. A central box in one checkout was dropped, because colleagues would not get it.

## Design

**Skill** `codescout-companion/skills/transcripts-miner/`: `SKILL.md`, `transcripts-box/` (the template), `references/claude-code-linux.md` (the measured record shapes).

**Box** `codescout/transcripts`, a stream, next to `recon` and `hygiene`. The key `miner` belongs to the context miner.

**First run.** When `codescout box codescout/transcripts` answers `NOT SHOWN`, the agent runs `codescout box new <skill dir>/transcripts-box --title "Transcript mining"` and the commit lines it prints. In a linked worktree it passes `--project <main>`, as `reconnaissance` does.

**Reader** `scripts/tx.py`. It finds the profiles, drops copies, and yields messages, tool calls and prompts, filtered by time, project and session.

- Profiles: `$CLAUDE_CONFIG_DIR`, `~/.claude` and `~/.claude-*`, those that hold `projects/`.
- A record counts once by `uuid`, usage once by `message.id`, a tool call once by its `tool_use` id.
- A failed call has a class: `tool_error` (`is_error`), `refused` (JSON `ok: false` or `success: false`, or text or `stdout` that starts with `NOT DONE` or `NOT SHOWN`), `timeout` (JSON `timed_out`) or `exit` (JSON `exit_code` other than 0). A non-zero exit is often a normal answer (`grep` with no match), so the classes are never added up in silence.
- A prompt is a person's when `origin.kind` is `human`. Prompts queued while the agent works count too.
- A turn that a fork copied belongs to the session that `forkedFrom` names.

**Verbs of v1.** Each takes `--since` (default `7d`), `--session`, and `--all-projects` (default: this repository), and prints a scope line first.

- `errors`: failed tool calls by tool, class and first line.
- `cost`: tokens per session and model. Tokens only, because prices change.
- `skills`: skill loads by the `Skill` tool and by slash command, counted apart.
- `session <id>`: one session in order: prompts, tool calls, failures. (`timeline` is a core verb name of every box, so a script cannot take it.)

**Method in `SKILL.md`.** The agent picks the first that fits: search by meaning; a verb the box lists; a short script over `tx`. A script that is useful a second time becomes `scripts/<verb>.py` with a test.

**Update.** `READER_VERSION` in `tx.py` is an integer. When the skill's number is higher, the agent copies that one file and its test over the box's and commits them. Verbs belong to the repository and are never replaced. An agent that must fix `tx.py` fixes it in the skill, or files a friction when it has no plugin checkout.

**Entries.** `run` (question, command, numbers, scope), `trap` (a way that a number came out wrong) and `friction`. Counts and method go in the entry. Quotes and raw output go in the entry's `.hidden/` folder, which git ignores.

## Limits

- A transcript does not hold every request, so tokens are a lower bound (about 96% of the output tokens on 74 sessions, and about 1% of the uncached input).
- Claude Code deletes old transcripts, so a count over a long period is a lower bound.
- `origin.kind` was measured only on files changed in the last 3 days. Older records may lack it.

## Checks

- `tx.py` and each verb: pytest on made-up transcripts that hold repeated usage lines, a copied session, a fork, the four failure classes and a broken line.
- Proven in a throwaway repository on 2026-12-25: `box new` copies the scripts and refuses a verb with no test; a verb imports `tx`; a verb added by hand runs at once; a script through `codescout py -` reads `tx`; a replaced `tx.py` reaches every verb, and `box check` reports nothing.
- The text of the skill is unverified until the eval: the same requests to agents with and without the skill, on made-up transcripts with a known answer.

## Revisit when

A second harness needs a reader, or two repositories hold a changed `tx.py`. Then approach C is worth its cost.
