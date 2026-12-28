
// SubagentStart hook — tell a coding subagent what codescout is, how to load it,
// how to enter the project, and which tool fits which kind of work.
// Port of subagent-guidance.sh, reshaped 2026-11-23.
//
// WHY A POINTER, NOT A DUMP. Codescout's server_instructions reach a subagent only
// after its first tool call, so this hook is the only channel that reaches them BEFORE
// their first tool call. It used to push the project system-prompt verbatim plus the
// full memory-name list: 12.2 KB on the codescout repo. Claude Code replaces a hook
// payload of about 10 KB or more with a ~2 KB preview and a file path. Measured
// 2026-11-23 over 1,959 SubagentStart payloads from the last 10 days: 536 (27%) were
// replaced that way, and the preview ended inside the memory-name list, so the routing
// rules after it never arrived. The subagent then opened with a native Read, was
// denied six times, and lost its work.
//
// So: the payload is short and ordered by what a subagent needs FIRST (load the tools,
// enter the project, pick a tool by intent). Long, project-specific text is named by
// path, and the subagent reads it on demand. Output size must not depend on any file
// the user edits. tests/test-subagent-guidance.sh pins this.
import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInput, detectFor, git, emit, resolveCodescoutBinary, hasBugsBox, findMemoriesCollections, isCodexHost, stateHome } from './lib.mjs';
import { scratchOpenCount, scratchSubagentLine } from './scratch-pointer.mjs';
import { isMinerAgent } from './core/lib-core.mjs';

const input = readInput();
if (!input) process.exit(0);

const agentType = input.agent_type || '';
if (agentType === 'Bash' || agentType === 'statusline-setup' || agentType === 'claude-code-guide') {
  process.exit(0);
}

const cwd = input.cwd || '';
const d = detectFor(cwd);
if (d.HAS_CODESCOUT === 'false') process.exit(0);

// Project root for the bootstrap directive. Raw cwd is NOT sufficient: a cwd
// inside a worktree SUBDIRECTORY would not match .cs-worktree-pending's
// location (worktree-write-guard puts it at --show-toplevel; cs-activate-project
// deletes it via a literal join on tool_input.path), so the injected activate
// would be obeyed and still leave writes blocked.
const root = (cwd && git(cwd, ['rev-parse', '--show-toplevel'])) || cwd;

// Where the open bugs are. A project that keeps its bugs in a bugs box has them as catalog kind `entry`,
// so `doc find kind="bug"` returns nothing for it (measured 2026-11-24, claude-plugins after its bug
// migration: 0 items for 3 live bugs, and a subagent was told that no bug was open). Every other project
// keeps bug files with kind bug. Both texts are the same size: the payload must not grow with a project.
// Whether a bugs box exists is for codescout to say: the hook builds no path under docs/trackers/ or
// docs/boxes/. Without a binary, or before `codescout box migrate`, the answer is no and the old query stays.
const binary = resolveCodescoutBinary(cwd);
const bugsBox = hasBugsBox(root, binary);
const bugLine = bugsBox
  ? `run_command(command="codescout box bugs list") lists the live bugs. "taken" (a live session holds it), "investigating" (no live owner) and "zombie" (a recurrence check, not a task) are open too.`
  : `run_command("codescout call doc '{\\"action\\":\\"find\\",\\"kind\\":\\"bug\\",\\"filter\\":{\\"status\\":{\\"in\\":[\\"open\\",\\"taken\\",\\"investigating\\",\\"zombie\\"]}}}'") — status="open" alone hides "taken" (a live session holds it), "investigating" (no live owner) and "zombie" (a recurrence check, not a task).`;

// Where the project memories live. Repositories with live `docs/boxes/memories/*` collections
// (codescout ADR 2026-12-21) read them through `codescout box memories`; others use `.codescout/memories/`.
// Topic names are never inlined: a project with 40 memories spent 2 KB on them, and the subagent
// still reads only the ones it needs.
// CS_MEMORY_NAMES is space-separated with a trailing space — trim it. Guard on the
// TRIMMED value: a memory file named " .md" (leading space) makes detect.mjs report
// HAS_CS_MEMORIES='true' with a whitespace-only name. detect.mjs is parity-locked
// against scripts/detect.py and can't be touched, so the guard belongs here.
const memoryCollections = findMemoriesCollections(root);
const memoryNames = (d.CS_MEMORY_NAMES || '').trim();
const allTopics = d.HAS_CS_MEMORIES === 'true' && memoryNames ? memoryNames.split(/\s+/) : [];
const memoryCount = allTopics.length;
const extraTopicCount = allTopics.filter((n) => n && n !== 'onboarding').length;
const extraTopicNote = extraTopicCount > 0
  ? ` (+ ${extraTopicCount} topic${extraTopicCount === 1 ? '' : 's'} via memory(action="list"))`
  : '';
const memoryLine =
  memoryCollections.length > 0
    ? `run_command(command="codescout box memories list") lists the project memories (\`codescout box memories show <entry> --full\` reads one)${extraTopicNote}.`
    : memoryCount > 0
      ? `${memoryCount} project memories exist: memory(action="list"), then memory(action="read", topic="…") for the ones that match your task.`
      : `memory(action="list"), then read the topics matching your task.`;

// A linked worktree has git-common-dir != git-dir (the same test the
// worktree-write-guard uses). Compare RESOLVED paths: from a subdirectory of the
// main checkout git prints --git-dir absolute but --git-common-dir relative
// ("../../.git"), so a string compare would call that a worktree.
//
// In Claude Code the mod names the agent of each codescout call, so a subagent's
// activate moves only that subagent, when the server reads those names: such a server
// creates <state home>/codescout/agent_calls/ at start. Without it, and in Codex,
// worktree subagents PIN instead, and worktree-write-guard accepts a write pinned to
// its own worktree.
const gitPath = (arg) => {
  const p = cwd ? git(cwd, ['rev-parse', arg]) : null;
  if (!p) return null;
  try {
    return realpathSync(resolve(cwd, p));
  } catch {
    return null;
  }
};
const gitCommon = gitPath('--git-common-dir');
const gitDir = gitPath('--git-dir');
const inLinkedWorktree = gitCommon !== null && gitDir !== null && gitCommon !== gitDir;

const home = process.env.HOME || process.env.USERPROFILE || homedir();
const isolated = !isCodexHost() && existsSync(join(stateHome(home), 'codescout', 'agent_calls'));
const pinned = inLinkedWorktree && !isolated;
// Pin argument for the system-prompt pointer: a pinning subagent never activates, so
// every call it makes carries workspace=.
const pin = root && pinned ? `, workspace="${root}"` : '';

// The context miner keeps STEP 1 and STEP 2 (reduced to what a reader needs) and replaces the generic routing with
// its guide and its lessons (miner-guidance.mjs, loaded here so a missing or broken file cannot stop the hook). It
// fails open: a miner part that cannot be built leaves the generic payload, whole. `<main>` is the first worktree of
// `git worktree list`; in a linked worktree the miner box lives there.
let minerPart = null;
if (isMinerAgent(agentType)) {
  try {
    const { minerGuide, minerLessons } = await import('./miner-guidance.mjs');
    const listed = (cwd && git(cwd, ['worktree', 'list', '--porcelain'])) || '';
    const first = listed.split('\n').find((l) => l.startsWith('worktree '));
    const mainPath = first ? first.slice('worktree '.length) : '';
    const linked = inLinkedWorktree && mainPath !== '';
    const templateDir = fileURLToPath(new URL('../box-templates/miner-box', import.meta.url));
    const rules =
      d.HAS_CS_SYSTEM_PROMPT === 'true'
        ? `\n\nRules of this project: read_file(path=".codescout/system-prompt.md"${pin}).`
        : '';
    minerPart = `\n\nSTEP 3 — your job:\n${minerGuide(binary).trimEnd()}\n\nKnown bugs (cite under Known:): ${bugLine}${rules}\n\n${minerLessons(linked ? mainPath : root, binary, templateDir, linked)}`;
  } catch {
    minerPart = null;
  }
}
const miner = minerPart !== null;

let msg = `codescout is available in this project: an MCP server for code intelligence. Use it for source code and markdown instead of native Read, Grep, Glob or Bash. Native calls on source may be blocked in this project, and your profile may deny native Write, Edit and Bash as well.

${isCodexHost()
  ? `STEP 1 — the tools. Use the mcp__codescout__* tools in your tool list: symbols, references, read_file, grep, search_by_description, run_command, memory, workspace, get_guide${miner ? '.' : `; edit_code, edit_file and create_file to write; run_command("codescout call doc '<json>'") for bugs, specs and trackers.`} If none is in your list, the server is not connected: say so in your report and do not fall back to native calls.`
  : `STEP 1 — load the tools. If a codescout tool that you need is not in your tool list, it is deferred. Load them with ONE ToolSearch call: select:mcp__codescout__symbols,mcp__codescout__references,mcp__codescout__read_file,mcp__codescout__grep,mcp__codescout__search_by_description,mcp__codescout__run_command,mcp__codescout__memory,mcp__codescout__workspace,mcp__codescout__get_guide
${miner
    ? 'Do this even when the prompt you were sent names only Read and Write.'
    : `Add mcp__codescout__edit_code,mcp__codescout__edit_file,mcp__codescout__create_file if you must write. For bugs, specs and trackers, use run_command("codescout call doc '<json>'"). Do this even when your brief names only Read and Write.`}`}

STEP 2 — enter the project. `;

// Soft-conditional on purpose: SubagentStart cannot see the dispatch prompt, so
// a foreign-targeted subagent (explore-inject prepended its own root directive
// to the prompt) must be able to override this. Do NOT "simplify" to an
// unconditional activate — that reintroduces the conflict.
if (root && pinned) {
  msg += `PROJECT BOOTSTRAP: you are in a linked git worktree at ${root}. Do NOT call
workspace(action="activate") — activation is shared by every session of the codescout
server, so parallel subagents that each activate their own worktree overwrite one
another. Instead pin EVERY codescout call with workspace="${root}"${miner ? '.' : ` — reads and the
write tools (edit_code, edit_file, create_file) alike.`} A pinned call needs no activation
and is not blocked by the worktree write guard. Pass paths relative to ${root}, and check
that they exist in this worktree's commit: a path the parent saw in the main checkout may
be absent here.${miner ? '' : ` Exception: if your task names a different project root, follow that
directive instead and pin every call with workspace="<that root>".`}`;
} else if (root && !isolated) {
  msg += `PROJECT BOOTSTRAP: workspace(action="activate", path="${root}") is your FIRST
codescout call. It prewarms LSP and registers dependencies.
${miner ? '' : `Exception: if your task names a different project root,
follow that directive instead and pin every call with workspace="<that root>".
`}Unless the activate response says \`moved: this subagent\`, activate the original root again before you finish.`;
} else if (root && !inLinkedWorktree) {
  // The server gives this subagent the project its parent is on, at its first call, and keeps it.
  msg += `Nothing to call: your first codescout call puts you on your parent's project
(normally ${root}), and you stay there when the parent moves.${miner ? '' : `
Exception: if your task names a different project root, or a linked worktree
to work in, call workspace(action="activate", path="<that root>") first. It moves only you, not your
parent. Unless the response says \`moved: this subagent\`, activate the original root again before you finish.`}`;
} else if (root) {
  // The server may still be on the main checkout, so this subagent must name its worktree.
  const where = `You are in a linked git worktree at ${root}. A path the parent saw in the main
checkout may be absent here. `;
  msg += `PROJECT BOOTSTRAP: workspace(action="activate", path="${root}") is your FIRST
codescout call. It prewarms LSP and registers dependencies.
It is safe: it moves only your own project, not your
parent's.${miner ? ` ${where.trimEnd()}` : ` ${where}Exception: if your task names a different project root, or a linked worktree
to work in, activate that path instead.`}
Unless the activate response says \`moved: this subagent\`, activate the original root again before you finish.`;
} else {
  msg += 'Call workspace(action="activate", path="<project root>") first.';
}

if (miner) {
  msg += minerPart;
} else {
  msg += `

STEP 3 — pick the tool by what you do:
• Find or understand code: symbols(path=…) outline of a file; symbols(name=…, include_body=true) one body; search_by_description(query) by concept; grep(pattern) exact text; references(symbol, path) who calls X.
• Read: read_file on markdown returns a heading map; add heading="## Section" for one section. For source, use symbols first and read_file only with start_line and end_line.
• Write: edit_code (symbol-level, LSP-aware), edit_file (text, imports, markdown by heading), create_file (a new file). They work when native Write and Edit are denied.
• Run: run_command. Output lands in an @cmd_* buffer: query it with grep or read_file, never pipe unbounded output. No wake message reaches you, so run a long command in the foreground with timeout_secs. Do not start it with run_in_background and then poll.
• Know the project: ${memoryLine} For bug or regression work: ${bugLine} Do not re-report a filed bug: mark it KNOWN with its ledger path.

STEP 4 — read what the project already wrote, on demand:`;

  if (d.HAS_CS_SYSTEM_PROMPT === 'true') {
    msg += `
• Rules of this project: read_file(path=".codescout/system-prompt.md"${pin}).`;
  }
  msg += `
• Tracking work (bugs, decisions, notes): run \`codescout box\` for the boxes of this project and \`codescout box find "<words>"\` before you file.`;
}

// The parent's scratch box, only when it holds something for a subagent: a subagent shares its parent's session id. The line
// goes first (STEP 0): a subagent runs the numbered steps in order, and a line in STEP 4 was not read.
// Spec: docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md
// The miner writes nothing, so its payload has no scratch line (and no call that reads the box).
const scratchLine = miner
  ? ''
  : scratchSubagentLine(scratchOpenCount({ root, binary, sessionId: input.session_id || '', codex: isCodexHost(), forSubagent: true }));
if (scratchLine) msg = `STEP 0 — ${scratchLine}

` + msg;

if (!miner) msg += `

Verify at the bytes: a finding needs lines you read, not a grep hit alone. For a claim about how a tool behaves, run the call once and read the real output. Cite file:line for every finding. For bug hunts, end your report with "Ledger checked: <bug ids seen | none>".`;

// Let Node drain stdout before exiting: an immediate process.exit() can cut
// a piped payload mid-JSON when the consumer applies backpressure.
emit({ hookSpecificOutput: { hookEventName: 'SubagentStart', additionalContext: msg } });
