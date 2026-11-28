// PreToolUse hook — enforcer for codescout tool routing. Port of pre-tool-guard.sh.
// Blocks native Bash/Grep/Glob/Read/Edit/Write in favour of codescout tools via
// permissionDecision:deny + a guidance reason. Exemptions: binary images/PDF,
// skill payloads, harness tool-results, and CC config dirs (read-side only).
import { statSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { createHash } from 'node:crypto';
import {
  readInput,
  detectFor,
  denyPreToolUse,
  contextPreToolUse,
  breakerFile,
  normalizedToolName,
  inputPath,
  isCodexHost,
} from './lib.mjs';
import { SOURCE_EXT_PATTERN } from './detect.mjs';
import { norm, exemptReason, isSandboxEscalation } from './guard-rules.mjs';

const SOURCE_RE = new RegExp(SOURCE_EXT_PATTERN, 'i');

const input = readInput();
if (!input) process.exit(0);

// The two Bash-only guards run in this process. Each hook entry costs one process start (on Windows
// a shell plus node), so one entry answers all three questions of a Bash call. They run before the
// codescout detection below because both apply with or without codescout. Their refusal names the
// real hazard, so it goes out instead of this guard's generic redirect. They are imported only for
// Bash, so no other tool pays to load them. Fail open: a guard that cannot load or run is skipped.
if (input.tool_name === 'Bash') {
  try {
    const [{ worktreeDenyReason }, { doorDenyReason }] = await Promise.all([
      import('./git-worktree-guard.mjs'),
      import('./door-shell-guard.mjs'),
    ]);
    const reasons = [worktreeDenyReason(input), doorDenyReason(input)].filter(Boolean);
    if (reasons.length) {
      denyPreToolUse(reasons.join('\n\n'));
      process.exit(0);
    }
  } catch {
    // fall through to the routing guard
  }
}

// `norm` (guard-rules.mjs) turns Windows backslash paths into forward slashes so the exemption
// checks and cwd-relative logic below (all written with `/`) match on Windows too.

const toolName = normalizedToolName(input);
const cwd = norm(input.cwd || '');

const d = detectFor(cwd);
if (d.HAS_CODESCOUT === 'false') process.exit(0);
// `block_reads: false` opts the MAIN agent out of this guard, not a subagent. A subagent call carries
// `agent_id` in the PreToolUse payload (measured 2026-11-02 with a real `claude -p` run: Read and Grep
// from a subagent have it, the main thread's calls do not). Measured over 6,038 transcripts: in the one
// checkout that sets block_reads=false, 97% of the native source reads that succeeded (2,098 of 2,159
// since 2026-09-23) were a subagent's, each a call this guard refuses in every other directory.
// Every other exemption below (images, skill payloads, tool-results, config dirs) still applies to both.
if (d.BLOCK_READS === 'false' && !input.agent_id) process.exit(0);

// --- Exemptions ---
// Which calls the guard lets through is decided by exemptReason() in guard-rules.mjs, a pure module
// that takes the environment as an argument. The rules read nothing from the process.
const env = {
  home: norm(process.env.HOME || process.env.USERPROFILE || homedir()),
  configDir: process.env.CLAUDE_CONFIG_DIR || '',
};

// Relative path when under CWD; absolute (cross-repo) otherwise.
const rel = (p) => (cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p);

const sessionId = input.session_id || '';

// After this many consecutive denies with no REACHABLE redirect target answering in
// between, the redirect is demonstrably going nowhere and the guard stands down.
// See breakerFile() in lib.mjs for the state, and cs-liveness.mjs for what clears it.
const BREAKER_THRESHOLD = 3;

// One sentence, on every deny: the redirect above is only good advice while the
// codescout tools it names actually exist, and the caller is the one who can see
// whether they do. Deliberately does NOT point at .claude/codescout-companion.json —
// measured 2026-08-26, this guard denies Write and Edit on that file too, so the
// documented block_reads escape is unreachable by whoever is being blocked.
//
// It must NOT assert a single cause. Two states look identical from here and need
// different remedies: the server is gone (every codescout tool missing; /mcp
// helps), or it is up and this session exposes only a SUBSET of its tools —
// observed 2026-09-07 in three sessions, where read_file/edit_file/create_file/
// edit_code were absent while run_command, grep and symbols answered. Naming only
// disconnection sent readers to repair a healthy connection. `run_command` with
// acknowledge_risk reaches the file in the second state; the user's "! <command>"
// covers the first.
// docs/issues/2026-09-07-the-source-redirect-names-tools-a-partial-tool-set-does-not-have.md (codescout)
// The opening words of this footer are a CONTRACT: harnesses/opencode/plugins/codescout-companion.js
// (CC_FOOTER_MARK) cuts the reason at '\n\nIf a tool named above is not in your tool list' and swaps
// the rest for OpenCode advice. Everything Claude-only (ToolSearch, /mcp) must sit AFTER that marker,
// or it leaks to OpenCode users. Reworded 2026-11-23 without this, it failed
// harnesses/opencode/tests/test-codescout-companion.mjs ("the reason must be re-hosted").
const ESCAPE_FOOTER_COMMON =
  '\n\nIf a tool named above is not in your tool list, it may be DEFERRED, not missing: ' +
  'load it with ONE ToolSearch call (query "select:mcp__codescout__<tool>", several names ' +
  'comma-separated) before anything else. ' +
  'If it is still absent, do not assume the MCP ' +
  'server is down: this session may expose only a subset of codescout\'s tools. ' +
  'Call one that IS present to find out — if `run_command` answers, it reaches ' +
  'the same file with `acknowledge_risk: true`, but only for a tool that is missing. ' +
  'If the tool named above IS in your tool list, call it: do not reach the file ' +
  'through `run_command` with `acknowledge_risk` instead. ';
// The last sentence depends on who is reading. The main agent can ask the user. A subagent cannot, and the
// only way out it has is the breaker, so it is told on every strike (not only at strike 3) that a retry
// releases the guard. docs/boxes/bugs/bugs/2026-11-24-the-bash-guard-tells-a-subagent-with-no-codescout-tool-to.md
const ESCAPE_FOOTER_MAIN =
  ESCAPE_FOOTER_COMMON +
  'If no codescout tool is present ' +
  'at all, the server has disconnected: ask the user to run /mcp, or to run the ' +
  'command for you by typing "! <command>" at the prompt.';
const ESCAPE_FOOTER_SUBAGENT =
  ESCAPE_FOOTER_COMMON +
  'If no codescout tool is present at all, you cannot reach the user from here: retry the call. ' +
  `This guard stands down after ${BREAKER_THRESHOLD} unanswered redirects, so retrying releases it.`;
// Codex has neither ToolSearch nor /mcp nor a "! <command>" prompt (measured 2026-11-26, Codex
// 0.171.0). The opening words stay the same contract as above.
const CODEX = isCodexHost();
const ESCAPE_FOOTER_CODEX_COMMON =
  '\n\nIf a tool named above is not in your tool list, it is not loaded in this session. ' +
  'Call a codescout tool that IS present to find out: ' +
  'if `run_command` answers, it reaches the same file with `acknowledge_risk: true`, ' +
  'but only for a tool that is missing. ' +
  'If the tool named above IS in your tool list, call it: do not reach the file ' +
  'through `run_command` with `acknowledge_risk` instead. ';
const ESCAPE_FOOTER_CODEX = input.agent_id
  ? ESCAPE_FOOTER_CODEX_COMMON +
    'If no codescout tool is present at all, you cannot reach the user from here: retry the call. ' +
    `This guard stands down after ${BREAKER_THRESHOLD} unanswered redirects, so retrying releases it.`
  : ESCAPE_FOOTER_CODEX_COMMON +
    'If no codescout tool is present at all, the MCP server is not connected: tell the user and stop.';
const ESCAPE_FOOTER = CODEX ? ESCAPE_FOOTER_CODEX : input.agent_id ? ESCAPE_FOOTER_SUBAGENT : ESCAPE_FOOTER_MAIN;

// The codescout tool that replaces a native call whose enforce() passes no probes.
const REDIRECT_TOOL = { Bash: ['run_command'], Grep: ['grep'], Glob: ['tree'] };


// Count one strike. Returns 0 when the breaker is disabled (no session id) or
// when its state is unreadable — both fail SAFE, i.e. toward the guard staying
// armed and behaving exactly as it did before this was added.
//
// The file holds `<strikes>` or `<strikes>\t<probe,probe>`. `probes` names the
// tools whose answer would prove THIS redirect reachable; cs-liveness.mjs clears
// the counter only when one of them answers. A deny whose redirect names no tool
// a partial exposure drops passes `[]` and keeps the original contract: any
// codescout answer clears it. `parseInt` reads the leading digits, so an old
// bare-number file still parses.
function bumpBreaker(probes) {
  const f = breakerFile(sessionId);
  if (!f) return 0;
  try {
    let n = 0;
    try {
      n = parseInt(readFileSync(f, 'utf8'), 10) || 0;
    } catch {
      n = 0; // absent marker = no strikes yet
    }
    n += 1;
    writeFileSync(f, probes.length > 0 ? `${n}\t${probes.join(',')}` : String(n));
    return n;
  } catch {
    return 0;
  }
}


// --- Hard block with reason. First block in a 3s window per (tool,cwd) gets the
// full reason; parallel/repeat calls within the window get a short pointer.
// Window tracked by a temp-file mtime (cross-platform; no backgrounded cleanup).
// --- Hard block with reason. A 3 s window is tracked by a temp-file mtime (cross-platform; no
// backgrounded cleanup), and TWO questions use it, so TWO markers:
//
//   * Who gets the FULL reason? One marker per CALLER: (tool, cwd, session, agent). A caller's repeat or
//     parallel call inside the window gets a short pointer to the message it already holds. A DIFFERENT
//     caller gets its own full reason: measured 2026-11-02 over 6,038 transcripts, 855 of 2,225 subagent
//     blocks (38%) were only the pointer "BLOCKED (see previous message)", because the marker was keyed by
//     (tool, cwd) and a subagent's first block fell inside another caller's window, pointing it at a message
//     that sits in a different context.
//   * Who counts a STRIKE for the circuit breaker? One marker per (tool, cwd), as before: a burst of parallel
//     calls, whatever their callers, is ONE turn and scores a single strike. Keyed per caller, five parallel
//     subagents would reach the stand-down threshold while codescout is reachable.
function claimWindow(file) {
  try {
    // Atomic create-if-absent (O_EXCL): in a burst of parallel hook processes, exactly one wins the
    // create. Fixes the check-then-write race that let every parallel call print the full block.
    writeFileSync(file, '', { flag: 'wx' });
    return true;
  } catch {
    // Marker exists (or the write failed). If the 3 s window has elapsed, refresh it and treat this as a
    // fresh first block, so a later unrelated block re-explains rather than staying terse forever.
    try {
      if (Date.now() - statSync(file).mtimeMs >= 3000) {
        writeFileSync(file, '');
        return true;
      }
    } catch {
      /* best-effort: treat as not-first */
    }
    return false;
  }
}

// The strikes already counted, WITHOUT counting another: for a caller that gets its own full reason inside a
// burst whose strike was counted by an earlier caller. 0 when the breaker is disabled or unreadable.
function readBreaker() {
  const f = breakerFile(sessionId);
  if (!f) return 0;
  try {
    return parseInt(readFileSync(f, 'utf8'), 10) || 0;
  } catch {
    return 0;
  }
}

function enforce(reason, probes = []) {
  // `probes`: the tools whose answer proves this redirect reachable — see bumpBreaker.
  const marker = (s) => join(tmpdir(), `cs-block-${createHash('sha256').update(s).digest('hex').slice(0, 8)}`);
  const firstForCaller = claimWindow(marker(`${toolName}\t${cwd}\t${sessionId}\t${input.agent_id || ''}`));
  if (!firstForCaller) {
    // A repeat inside the 3 s window. Say WHICH call passes, not only that the first message
    // exists: a subagent retries within 1-2 s, and "see previous message" alone told it nothing
    // (2026-11-23: three of its six denies were this bare pointer). The Claude-only ToolSearch
    // sentence opens with the footer marker, so the OpenCode adapter cuts it (see
    // ESCAPE_FOOTER_COMMON); the tool names stay before it, where every host can read them.
    const named = probes.length > 0 ? probes : REDIRECT_TOOL[toolName] || [];
    const pass =
      named.length > 0
        ? ` Use codescout ${named.join(' or ')}.` +
          (CODEX
            ? ''
            : `\n\nIf a tool named above is not in your tool list, load it: ` +
              `ToolSearch select:${named.map((t) => `mcp__codescout__${t}`).join(',')}`)
        : '';
    denyPreToolUse(`BLOCKED (see previous message).${pass}`);
    process.exit(0);
  }

  // Only the first call of a burst counts a strike, so a burst of parallel calls issued in ONE turn scores
  // a single strike rather than tripping the breaker on its own.
  const firstForStrike = claimWindow(marker(`${toolName}\t${cwd}`));
  const strikes = firstForStrike ? bumpBreaker(probes) : readBreaker();

  if (strikes > BREAKER_THRESHOLD) {
    // Stand down: let the call through normal permissions (this is advisory
    // context, NOT an auto-approval — the user's own Bash/Edit prompt still
    // applies) and say why, so neither the model nor the user has to guess.
    contextPreToolUse(
      `codescout-companion stood its guard down for this call.\n\n` +
        `${strikes} consecutive redirects went unanswered — none of the tools they ` +
        `name has responded in between. Either the MCP server has disconnected (which ` +
        `strips every codescout tool while leaving this hook armed), or this session ` +
        `exposes only a subset of codescout's tools and the redirect names ones you ` +
        `cannot call.\n\n` +
        `If a codescout tool such as run_command is present, the server is up: use it ` +
        `(with acknowledge_risk: true for a source file). If none is, ${CODEX ? 'tell the user' : 'run /mcp'}. The ` +
        `guard re-arms by itself the moment a tool its redirect names answers again — ` +
        `nothing needs resetting by hand.`
    );
    process.exit(0);
  }

  let full = reason + ESCAPE_FOOTER;
  if (strikes === BREAKER_THRESHOLD) {
    full +=
      `\n\n[!] ${strikes} redirects in a row and none of the tools they name has ` +
      `answered. If they are unavailable, this guard stands down on the next call ` +
      `rather than leaving you with no way to run anything.`;
  }
  denyPreToolUse(full);
  process.exit(0);
}

if (toolName === 'Bash') {
  // Codescout cannot express the host's native sandbox approval request. Leave
  // that decision to the host without granting approval or rewriting the input.
  if (isSandboxEscalation(input.tool_input)) {
    contextPreToolUse(
      'Native sandbox escalation requested. Continue through the host approval flow; ' +
        'codescout run_command cannot carry this permission request.'
    );
    process.exit(0);
  }

  // Some Codex releases send the same command-only input for ordinary and escalated Bash.
  // Keep routing advisory so Codex can apply its normal execution and approval policy.
  if (CODEX && !Object.hasOwn(input.tool_input ?? {}, 'sandbox_permissions')) {
    contextPreToolUse(
      'Use codescout run_command for routine shell work. Codex handles execution and any native approval for this call.'
    );
    process.exit(0);
  }

  const cmd = (input.tool_input && input.tool_input.command) || '';
  let hint;
  if (/^(grep|rg) /.test(cmd)) {
    hint = `  grep(pattern="PATTERN")              — indexed regex, structured results
  symbols(name="NAME")                  — locate symbol by name (much faster)
  search_by_description(query="CONCEPT")       — find code by meaning, not just text`;
  } else if (/^cat .*\.(rs|ts|tsx|js|jsx|py|go|kt|kts|java|cs|rb|swift|cpp|c|h|hpp|sh|bash)/.test(cmd)) {
    const m = cmd.match(/[^ ]+\.(rs|ts|tsx|js|jsx|py|go|kt|kts|java|cs|rb|swift|cpp|c|h|hpp|sh|bash)/);
    const relSrc = rel(m ? m[0] : '');
    hint = `  symbols(path="${relSrc}")             — ALL symbols + line numbers in ~50 tokens (DO THIS FIRST)
  symbols(name=NAME, include_body=true)  — read one specific symbol body`;
  } else if (/^find /.test(cmd)) {
    hint = `  tree(glob="*.pattern")                 — indexed file discovery, instant
  symbols(name="NAME")                  — locate a symbol by name across all files`;
  } else {
    hint = `  run_command(command="${cmd}")          — same command with smart summaries + @ref buffers`;
  }
  enforce(`This call is blocked because codescout offers a leaner path for shell work.

Command: ${cmd}

Suggested codescout tools:
${hint}

For any other shell command: run_command(command="COMMAND") — same execution, with:
- Large output stored in @cmd_* buffers (saves context tokens)
- Buffers queryable: grep PATTERN @cmd_id, tail -20 @cmd_id
- Smart summaries returned inline

Cross-repo: run_command sandboxes cwd to the project. For a sibling repo's git,
use run_command(command="git -C /abs/path <subcommand>") from here — no cd needed.`);
}

if (toolName === 'Grep') {
  const pathVal = norm((input.tool_input && input.tool_input.path) || '');
  const pattern = (input.tool_input && input.tool_input.pattern) || '';
  if (exemptReason('Grep', pathVal, env)) process.exit(0);

  let cargoHint = '';
  if (/\.cargo\/registry/.test(pathVal)) {
    const crateDir = (pathVal.match(/.*\.cargo\/registry\/src\/[^/]+\/[^/]+/) || [''])[0];
    let crateName = crateDir ? crateDir.split('/').pop().replace(/-[0-9][0-9.]*$/, '') : '';
    if (!crateName) crateName = pathVal.split('/').pop();
    cargoHint = `
NOTE: This path is inside ~/.cargo/registry — for crate '${crateName}'.
Once the crate is registered, codescout can search it via scope:

  symbols(name="${pattern}", scope="lib:${crateName}")   — search only within this crate
  symbols(scope="lib:${crateName}")                         — browse crate symbols
`;
  }
  enforce(`This call is blocked because codescout has a pre-built index for source files.
${cargoHint}
Native Grep scans files line-by-line and dumps raw matches into context.
codescout uses the index and returns structured, token-efficient results:

  grep(pattern="${pattern}")              — regex search, returns matching lines with optional context_lines
  symbols(name="${pattern}")             — locate symbol by name (faster than text search)
  search_by_description(query="${pattern}")     — concept-level search when the name is unknown`);
}

if (toolName === 'Glob') {
  const pattern = norm((input.tool_input && input.tool_input.pattern) || '');
  if (exemptReason('Glob', pattern, env)) process.exit(0);
  const basename = pattern.split('/').pop();
  const stem = basename.replace(/\.[^.]*$/, '');
  enforce(`This call is blocked because codescout has an indexed file lister.

codescout already knows every file in the project. Use the index directly:

  tree(glob="${pattern}")         — glob-style file discovery via codescout index
  symbols(name="${stem}") — find a symbol by name if you know what you are after`);
}

if (toolName === 'Read') {
  const filePath = norm(inputPath(input));
  if (exemptReason('Read', filePath, env)) process.exit(0);

  const relPath = rel(filePath);

  if (/\.md$/i.test(filePath)) {
    enforce(`This call is blocked because codescout has heading-aware markdown reading.

File: ${filePath}

Reading a full markdown file dumps everything into context. read_file is heading-aware and size-adaptive on markdown (full content for small files, heading map + slice recipe for large):

  read_file(path="${relPath}")                            — adaptive output (start here)
  read_file(path="${relPath}", heading="## Section")      — one section
  read_file(path="${relPath}", headings=["## A", "## B"]) — multiple sections
  read_file(path="${relPath}", force=true)                — raw, deliberate whole file
  grep(pattern="pattern", path="${relPath}")              — content search

For a librarian-managed artifact (docs/trackers, docs/issues) prefer doc(action="get", id=…, heading=…) — the raw file lacks the catalog metadata.

read_file works on absolute cross-repo paths too. Native Read of markdown is blocked regardless of which repo the file lives in.`, ['read_file']);
  }

  if (SOURCE_RE.test(filePath)) {
    let cargoHint = '';
    if (/\.cargo\/registry/.test(filePath)) {
      const crateDir = (filePath.match(/.*\.cargo\/registry\/src\/[^/]+\/[^/]+/) || [''])[0];
      const crateName = crateDir ? crateDir.split('/').pop().replace(/-[0-9][0-9.]*$/, '') : '';
      if (crateName && crateDir) {
        cargoHint = `
NOTE: This file is from crate '${crateName}' in ~/.cargo/registry.
If the crate is registered, codescout symbol tools work via scope:

  symbols(scope="lib:${crateName}")                       — browse all symbols
  symbols(name="SYMBOL", scope="lib:${crateName}")      — find a specific symbol
  symbol_at(path=PATH, line=LINE)                            — jump to definition from usage site
`;
      }
    }
    enforce(`This call is blocked because codescout has a faster path for source files.

File: ${filePath}
${cargoHint}
Reading a full source file costs thousands of tokens. codescout returns just what you need:

  symbols(path="${relPath}")                       — overview + line numbers (~50 tokens)
  symbols(name=NAME, include_body=true)              — one symbol body, targeted
  read_file(path="${relPath}", start_line=N, end_line=M) — only when symbol tools cannot reach it

Suggested flow: symbols first → symbols(name=NAME, include_body=true) for specific code → read_file with an explicit range only as last resort.`, ['read_file']);
  }

  let structHint = '';
  if (/\.json$/i.test(filePath)) {
    structHint = `
  read_file(path="${relPath}", json_path="$.key")    — extract a JSON subtree`;
  } else if (/\.(toml|ya?ml)$/i.test(filePath)) {
    structHint = `
  read_file(path="${relPath}", toml_key="section")     — extract a TOML/YAML section`;
  }
  enforce(`This call is blocked because codescout reads files through its tracked, buffer-aware reader.

File: ${filePath}

  read_file(path="${relPath}")                  — full content; large output stored as an @file_* buffer${structHint}

read_file works on absolute cross-repo paths. Exempt from this block: binary images/PDF (codescout has no renderer), skill payloads (SKILL.md / lens addenda / references, plugin cache, .buddy trees — verbatim fidelity required), and CC harness persisted output (tool-results/ — over-cap hook/tool payloads read back).`, ['read_file']);
}

if (toolName === 'Edit') {
  const filePath = norm(inputPath(input));
  if (exemptReason('Edit', filePath, env)) process.exit(0);
  enforce(`This call is blocked because codescout's edit_code is the safer path for structural source edits.

File: ${filePath}

The native Edit tool bypasses codescout's LSP awareness and safety gates.
codescout offers structural, LSP-backed editing via edit_code:

  edit_code(symbol=NAME, path=PATH, action="replace", body=...)                       — replace a function/struct/class body
  edit_code(symbol=NAME, path=PATH, action="insert", position="before"|"after", body=...) — inject near a symbol
  edit_code(symbol=NAME, path=PATH, action="remove")                                  — delete a symbol
  edit_code(symbol=NAME, path=PATH, action="rename", new_name=...)                    — project-wide rename via LSP
  edit_file(path=PATH, old_string=OLD, new_string=NEW)                                 — imports, literals, comments, config (not structural code)

Suggested flow: symbols(name=NAME, include_body=true) to inspect the current body → edit_code to change it.`, ['edit_code', 'edit_file']);
}

if (toolName === 'Write') {
  const filePath = norm(inputPath(input));
  if (exemptReason('Write', filePath, env)) process.exit(0);
  enforce(`This call is blocked because codescout's create_file is the tracked path for new source files.

File: ${filePath}

The native Write tool bypasses codescout's safety gates and file tracking.
codescout alternatives:

  create_file(path=PATH, content=CONTENT)                                            — create or overwrite (tracked by codescout)
  edit_code(symbol=NAME, path=PATH, action="replace", body=...)                       — replace an existing symbol body via LSP
  edit_code(symbol=NAME, path=PATH, action="insert", position=..., body=...)          — insert code near a symbol`, ['create_file', 'edit_code']);
}

process.exit(0);
