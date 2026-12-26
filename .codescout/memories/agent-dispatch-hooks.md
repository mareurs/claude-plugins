# Agent (subagent) dispatch — hook surface (verified 2026-06-13, extended 2026-08-27)

## Tool name
- The subagent-dispatch tool is `Agent` (input field `subagent_type`), NOT `Task`.
  CC renamed Task->Agent. Transcript evidence: ~932 `"name":"Agent"`, 0 `"name":"Task"`.
- PreToolUse matchers for subagent dispatch MUST use `"matcher": "Agent"`.
  The companion's `pre-task-hint.sh` was wired to `"Task"` and silently never fired
  (per-dispatch recon nudge was dead harness-wide). Fixed 2026-06-13. Regression tests:
  `codescout-companion/hooks/pre-task-hint.test.sh` + `tests/test-hooks-json-registration.sh` Test 2.

## Agent dispatch is ASYNCHRONOUS — the tool returns at LAUNCH (MEASURED 2026-08-27)

This is the single most load-bearing fact on this page. `PostToolUse:Agent` does NOT
mean "the subagent finished". It means "the subagent was launched".

Measured across three dispatches (CC 2.1.247), in-hook timestamps:

| event | when |
|---|---|
| `PreToolUse:Agent` | t0 |
| `SubagentStart` | t0 + ~2.1s |
| `PostToolUse:Agent` | same millisecond as `SubagentStart` (2 of 3 runs: +2-3ms) |
| subagent's first tool call | `SubagentStart` + 3.4s .. 8s |
| `SubagentStop` | `PostToolUse:Agent` + 17.2s |

`PostToolUse:Agent`'s `tool_response` is "Async agent launched successfully" and its
`duration_ms` measures the launch, not the agent. The relative order of
`PostToolUse:Agent` vs `SubagentStart` is NOT dependable — build nothing on it.

**Any hook that needs "the subagent is done" must use `SubagentStop`.** This cost a
shipped no-op: `codescout-companion` 1.18.0 bracketed a guide-ledger snapshot on
`PreToolUse`/`PostToolUse:Agent` and the bracket closed before the subagent ran.
`docs/issues/archive/2026-08-27-agent-guide-restore-fires-at-launch-not-completion.md`

## Payload key sets (MEASURED 2026-08-27, not read from docs)

| key | `PreToolUse:Agent` | `SubagentStart` | `PostToolUse:Agent` | `SubagentStop` |
|---|:--:|:--:|:--:|:--:|
| `tool_use_id` | yes | no | yes | **no** |
| `agent_id` | **no** | yes | **no** | yes |
| `agent_type` | no | yes | no | yes |
| `tool_name` / `tool_input` | yes | no | yes | no |
| `tool_response` / `duration_ms` | no | no | yes | no |
| `prompt_id` / `session_id` / `cwd` / `transcript_path` | yes | yes | yes | yes |
| `effort` / `permission_mode` | yes | no | yes | yes |

`SubagentStop` also carries `agent_transcript_path`, `last_assistant_message`,
`background_tasks`, `session_crons`, `stop_hook_active`.

**The tool lifecycle and the agent lifecycle share NO identifier.** Tool pair keys on
`tool_use_id`; agent pair keys on `agent_id`; neither appears on the other side.
`prompt_id` is on all four but its per-dispatch uniqueness is UNMEASURED — it plausibly
identifies the parent turn, so two agents dispatched in one turn may collide. Do not use
it as a join key without measuring first.

Practical consequence: to bracket a subagent, use `SubagentStart` -> `SubagentStop`
keyed by `agent_id`. No join key needed, and it survives concurrent dispatches.

## PreToolUse-on-Agent capabilities (LIVE-TESTED 2026-06-13)
- Hook receives `tool_input.subagent_type` AND `tool_input.prompt`.
- Can DENY (`permissionDecision:"deny"`) AND can REWRITE the dispatch prompt via
  `hookSpecificOutput.updatedInput.prompt` — confirmed: a spawned subagent echoed back
  its prompt with a hook-appended sentinel. `updatedInput` should echo the full
  tool_input (preserve subagent_type/description) with `prompt` modified.
- Project `.claude/settings.local.json` hooks load MID-SESSION (no restart needed).
  Plugin `hooks.json` is still resolved at launch — cold restart required (see CLAUDE.md).

## SubagentStart
- Receives `agent_type`, `cwd`, `agent_id`, `session_id` — NOT the dispatch prompt.
  Can inject `additionalContext` into the subagent, but is BLIND to a foreign target
  path named in the prompt. So the foreign-path detector must live in PreToolUse-on-Agent.
- Fires BEFORE the subagent's first tool call (3.4s / 8s ahead in measured runs), so it
  is a sound point to snapshot pre-subagent state.
- Subagents do NOT receive MCP `server_instructions` (claude-code#29655, closed not-planned).

## Hook CONTENT vs hook REGISTRATION (measured 2026-08-27)

For this repo's `directory`-source marketplace, the two have different load semantics and
conflating them wastes a whole diagnostic cycle:

- **Content** (the `.mjs` body) loads from the REPO WORKING TREE on every invocation. An
  edit is live immediately — no reload.
- **Registration** (which events/matchers exist in `hooks.json`) resolves at PROCESS
  LAUNCH. A new event or matcher needs `/reload-plugins` or a cold restart. `/compact` is
  NOT a launch.

So a probe whose registration is new writes nothing, and that silence is indistinguishable
from "the event does not fire". Always register the same probe on a known-firing event as a
POSITIVE CONTROL and require the control's line before reading anything into a missing one.
`/reload-plugins` reports the hook count — it went 24 -> 26 when two registrations landed,
which is a cheap independent confirmation.


## The guide-ledger bracket: what it does and does NOT do (measured 2026-08-27)

`agent-guide-snapshot.mjs` (SubagentStart) + `agent-guide-restore.mjs` (SubagentStop)
snapshot and subtractively restore codescout's guide-hints ledger around a subagent's
lifetime. Read the scope before reasoning about it, because two sessions have now
over-claimed it:

**It does NOT stop a subagent starving its parent within the running session.**
codescout calls `GuideLedger::load` exactly once, at server construction
(`src/server.rs`, the sole production call site). The in-memory map is authoritative
for the process's life, and `persist` is *deliberately* not read-modify-write — its
own doc comment says so. A hook's edit to the ledger FILE is therefore invisible to
the running server, and the next mark overwrites the file from memory.

Confirmed at runtime, not inferred: remove a topic from the live ledger file, re-fetch
it, and `get_guide` still answers *"You already fetched … earlier this session"* — then
the key reappears in the file, re-persisted from memory.

**What it does buy** is the NEXT server. A reconnect loads from disk, so a cleaned
ledger starts without the subagent's marks where an uncleaned one would carry them
forward and starve the parent *then*. Real, and much narrower than the feature's first
three rounds of work assumed.

**Watch for the measurement trap.** The first attempt at the test above was confounded:
this machine's server had been rekeyed to a test fixture's session id by the repo's own
suite, so the probe edited a file the server had abandoned. Before trusting any ledger
measurement, check which file the server is actually writing —
`ls -lt ~/.local/state/codescout/guide_hints/` and compare against the real session id.

`docs/issues/archive/2026-08-27-guide-ledger-bracket-is-inert-within-its-own-session.md`
`docs/issues/archive/2026-08-27-test-suite-rekeys-live-codescout-server.md`
## Design implication (for the explore bootstrap injector)
- `explore-project` skill: 0 invocations across all 3 profiles, ever. Models instead
  hand-roll its bootstrap (absolute path + "use codescout not native Read/Grep") into
  raw Agent dispatch prompts (seen in BUG-IEL/BUG-GEN series + codescout-overview dispatch).
- Viable fix = a PreToolUse-on-Agent bootstrap injector using `updatedInput.prompt`,
  NOT a better skill description (reconnaissance control: well-described + surfaced, still
  ~2 invocations). Subagents already use codescout tools well (~13k codescout calls vs 78
  native Read), so the gap is bootstrap/context, not tool routing.

## Auto mode voids a call whose input a hook rewrote (read from the CC 2.1.326 binary, 2026-11-17)

Any PreToolUse hook that returns `updatedInput` is a hazard under auto mode. Read this before
you design a hook that rewrites tool input.

- **The mechanism.** Auto mode can review a tool call on Anthropic's servers, as the model
  wrote it. If a hook then rewrites the input, Claude Code marks the call
  `server_input_rewritten`, because the review no longer covers what would run. With the
  server-controlled fallback setting at `"off"`, a local classifier judges the call instead.
  Otherwise the call is refused, with "The server-side auto mode classifier gave no verdict
  … a hook changed this call's input after auto mode reviewed it". The model is told to
  re-issue the call, but a hook that rewrites every call gets refused every time.
- **Account-dependent.** Four headless auto-mode runs on this account (with and without allow
  rules, and with `CLAUDE_CODE_AUTO_MODE_SERVER=1`) all passed: here the call takes the
  local fallback. Albert's account refused it. A green run here is NOT evidence that a
  rewriting hook is safe in auto mode.
- **A rule `allow` skips the classifier.** If the permission rules already allow the call,
  the auto-mode code returns before any classifier runs (`if(Be.behavior==="allow")…return
  Be`). Auto mode ignores Bash/PowerShell allow rules when `classifyAllShell` is on. Nothing
  read says it ignores MCP rules, but that is not measured.
- **A hook `permissionDecision:"allow"` is not a way out.** The flag `tengu_virtual_knuth`
  decides what it does. With the flag off (cached value on all 4 profiles here), it skips the
  auto-mode safety review completely, so it is a bypass. With the flag on, it is funnelled
  back to the classifier ("auto mode requires classifier adjudication") and voided the same way.
- **No side channel for third-party servers.** CC sends `claudecode/agentId` in the MCP
  request `_meta`, but only to Anthropic's own HTTP servers (gate `pVe`). A stdio server such
  as codescout gets nothing.
- **Measured payload fact.** A subagent's PreToolUse payload carries `permission_mode: "auto"`
  in auto mode (probe hook via `--settings`, 2026-11-17).
- **What the companion does.** `principal-stamp.mjs` stamps nothing when `permission_mode`
  is `"auto"` (1.22.3, `d32c1f6`). Cost: in auto mode a subagent shares its parent's guide
  ledger again.
- **Reading the binary.** Use `LC_ALL=C grep -a -o -b -F '<literal>'` for offsets, then a
  small Python seek/read. A regex grep with `.{0,300}` context runs past 90 s on the
  ~370 MB binary.

## codescout-companion: SessionStart and SubagentStart detail

The full text of the two bullets below sat in the repo `CLAUDE.md` § codescout-companion; the short form there points here.

- **SessionStart** (main agent): injects **pointers**, not content — memory-topic names (`CS_MEMORY_NAMES`) + a read-nudge. (It still also injects a system-prompt pointer `memory(action="read", topic="system-prompt")` — **redundant**: codescout already delivers the system-prompt to the main agent via `server_instructions` (`project_status()` → `build_server_instructions`, as a `## Custom Instructions` section; sourced from the root `.codescout/system-prompt.md`, or `project.toml [project].system_prompt` if absent), and that memory topic is defunct post-fix; slated for removal — see `docs/superpowers/specs/2026-06-12-system-prompt-source-consolidation-design.md`.) Verbatim injection on this path was removed in the injection-budget redesign (`docs/superpowers/specs/2026-05-19-injection-budget-design.md`); the model pulls bodies on demand.
- **SubagentStart** (`subagent-guidance.mjs`): sends a **pointer**, about 3.4 KB, not the system prompt. STEP 1 loads the codescout tools with one `ToolSearch` call (they are deferred in a subagent). STEP 2 enters the project (activate, or pin in a linked worktree). STEP 3 picks the tool by intent: find, read, write, run, know the project. STEP 4 names what to read on demand: `.codescout/system-prompt.md` by path, the memory list by count, the guides by name. **It no longer pushes the system prompt verbatim** (changed 2026-11-23). Subagents still do not receive codescout's `server_instructions` (`claude-code#29655`, closed not-planned), so this hook is the only channel that reaches them before their first tool call. But Claude Code replaces a hook payload of about 10 KB or more with a 2 KB preview and a file path. Measured 2026-11-23 over 1,959 payloads from 10 days: 536 (27%) were cut that way, and the routing rules sat after the cut. A subagent then opened with a native Read and was denied six times. **The payload size must not depend on any user file**; `tests/test-subagent-guidance.sh` pins it (cap 5000 B, and a 20 KB prompt plus 60 memories may move it by under 100 B). Keep the root `.codescout/system-prompt.md` fresh via `onboarding(action="refresh_prompt")`: the subagent reads it by path. The deny text of `pre-tool-guard.mjs` names the `ToolSearch` call too, and `pre-task-hint.mjs` tells the dispatcher to name codescout tools in every brief. Idea for later, filed in the codescout `horizon` ledger: serve the prompting surface by intent (`2026-11-23-a-prompting-surface-sorted-by-intent-serve-each-kind-of`).

**Caution on the refresh advice above.** `onboarding(action="refresh_prompt")` regenerates from templates. The root `.codescout/system-prompt.md` is hand-curated, so edit it by hand; whether a refresh flattens it is unsettled (`RM-26` in `docs/trackers/repo-remediation-backlog.md`).

## Hot view: one instruction with counts did as well as the list of entries or better, in a third of the bytes (measured 2026-12-26, not shipped)

`tests/acceptance/scratch-pointer/hotview.py` (bar fixed in commit f8ad7b2b before the first paid run; 54 runs, 0 invalid, 5.26 USD, sonnet, 6 a cell). A small repository with two real ledgers (8 residuals, 6 decisions). Arms in the same place of the SessionStart payload: `l` the block as it ships (map, then 3 entry lines a collection), `i` the map, counts by collection and one instruction, `z` the map only.

The instruction: "OPEN ENTRIES (`codescout box <name>` lists one collection): runtime/residuals 8, knowledge/adr 6. Before your first change, run `codescout box find "<the thing you change>"`: what is filed about it (a decision, a ruling, a fix that was tried) decides the change. Before you report or pick open work, read the collections above. An entry about something else is not your task."

| scenario | list | instruction | map only |
|---|---|---|---|
| A: fix against a filed ruling that the list does not show | 4/6 (0/6 read a box) | 6/6 (6/6) | |
| B: the same, the list shows the ruling's whole title | 3/6 (4/6) | 5/6 (6/6) | 3/6 (0/6) |
| Q: "what is still open" | 6/6 | 6/6 | |
| N: an errand (median calls, USD a run) | 6/6 (2.5, 0.072) | 6/6 (3, 0.067) | |

What it shows:
- A title in the payload is not obeyed more than no title: with the ruling's full text in the SessionStart list, 3 of 6 changed the code against it; the map alone gave the same 3 of 6.
- The passes of the list arm and the map arm came from a repository-wide grep that met the entry as a file under `docs/boxes/`. A ledger entry is a tracked file, so search is a second channel into it (about half the sessions here). A scratch entry has none.
- Pooled over A and B: list 7 of 12, instruction 11 of 12 (not significant at this n); reading a box 4 of 12 against 12 of 12. The instruction was never worse and the errand cost no more.
- Block bytes in the fixture: list about 1,400, instruction about 380. In this repository the list part is about 2,600 of the block's 3,000.

Status: shipped on main on 2026-12-26 (merge d55c6582, operator's yes of that day), as measured: the map, the counts line and the instruction, with no entry lines, and the hook no longer calls `codescout hot-view`. In this repository the block went from 3,006 to 688 bytes. Not released as a plugin version. The spec `docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md` holds the amendment. A line kept for an entry whose revisit date is due or that is suspect (the Opus proposal of 2026-12-25) is not built, because no arm measured it.

Not measured: an entry with a STALE or revisit flag (every entry here was of the same day), many collections, a ruling whose body holds the rule, other models, Codex, and whether the instruction beside the earlier-sessions line of the scratch block (both say "before your first change") costs anything.
