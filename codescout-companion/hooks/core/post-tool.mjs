// The PostToolUse core: what the companion says or records after a tool call. Pure over `io`
// (core/io.mjs): no file, process or clock of its own. A Node command hook (one thin entry per
// check) and a Claude Code mod (one handler that sees every tool, through `postTool`) run the same
// checks, and each check gates on the tool it serves, as its hooks.json matcher did.
//
//   suspicious-zero-hint  Bash          a line-oriented search that found nothing, on a selector that
//                                       assumes line structure: say so, once per selector
//   worktree-activate     EnterWorktree guidance, pending marker, active marker, `.codescout` link
//   cs-activate-project   workspace     active marker; unblock a pending worktree
//   cs-liveness           codescout     proof of life: clear the redirect breaker, stamp the slot
//   cs-verified-relocate  codescout     move a verified advice from the result to hook context
//   native-delivery       Read|Edit|Write what rests on the file (`codescout box at`), as context
//   review-range          Bash, run_command  a review package that holds commits of other sessions
//
// No `node:` import here: the cores run in a Node command hook and in a Claude Code mod.
import { readAgentRoot, recordAgentRoot } from './agent-records.mjs';
import { join, dirname, basename, isAbsolute } from './io.mjs';
import { breakerFile, refreshLivenessStamp, resolveProjectRoot, repoLayout } from './lib-core.mjs';
import { relocateVerifiedAdvice } from './verified-relocate.mjs';
import { nativeDeliveryContext } from './native-delivery.mjs';
import { reviewRangeContext } from './review-range.mjs';

/** The user's home as the hooks resolve it: HOME, then USERPROFILE, then the port's home. */
const homeOf = (io) => io.env('HOME') || io.env('USERPROFILE') || io.home;

/** The profile directory: CLAUDE_CONFIG_DIR, else ~/.claude. */
const profileOf = (io) => io.env('CLAUDE_CONFIG_DIR') || join(homeOf(io), '.claude');

const isDir = async (p, io) => {
  const st = await io.stat(p);
  return st !== null && st.kind === 'dir';
};

const evalFacts = async (facts) => (typeof facts === 'function' ? facts() : facts);

// ---------------------------------------------------------------------------
// cs-liveness
// ---------------------------------------------------------------------------

// The tool names whose answer counts as proof of life (the matcher of the hook entry, as a test).
// Any MCP server that exposes one of them counts (`mcp__<server>__<tool>`, or the `codescout-<tool>` /
// `codescout/<tool>` / `codescout_<tool>` form VS Code and Codex report); the entry's matcher in hooks.json must cover this list.
export const LIVENESS_TOOL = /^(?:mcp__.*__|codescout[-/_])(symbols|run_command|read_file|create_file|grep|semantic_search|search_by_description|edit_code|edit_file|tree|references|symbol_at|workspace|memory)$/;

// The logical tool name behind any host's spelling of a codescout tool name.
const logicalToolName = (name) => String(name || '').replace(/^codescout[-/_]/, '').split('__').pop();

/**
 * Proof of life for the codescout tool surface: clear pre-tool-guard's redirect circuit breaker
 * whenever a codescout tool answers (which re-arms the guard), and refresh the rendezvous stamp.
 *
 * An ERROR payload counts as proof of life on purpose: what is measured is whether the tool surface is
 * REACHABLE, and an IL3 refusal or a "file not found" is a codescout process answering. Only silence
 * means the redirect points at nothing. The match is narrow (LIVENESS_TOOL, applied by the caller): a
 * reply from an unrelated MCP server is no evidence that codescout is up.
 *
 * PROOF OF REACHABILITY, not just of life. A session can expose only a SUBSET of codescout's tools
 * (observed 2026-09-07: read_file/edit_file/create_file/edit_code gone while symbols/grep/doc/
 * run_command answered). pre-tool-guard records, with each strike, the tools whose answer proves ITS
 * redirect reachable (`<n>\t<tool,tool>`); only one of those answering clears it. No probes recorded
 * (a Bash/Grep/Glob redirect, or a bare-number file) or no tool_name in the payload: any answer clears.
 * @param {object} input the hook payload
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<void>}
 */
export async function proofOfLife(input, io) {
  if (!input) return;
  const answered = logicalToolName(input.tool_name);

  // The same file preToolGuard writes: both name it through breakerFile(sessionId, io).
  const f = await breakerFile(input.session_id || '', io);
  if (f) {
    const text = await io.read(f);
    // No marker (the common case, no strikes outstanding): nothing to keep, nothing to remove.
    if (text !== null || (await io.exists(f))) {
      const probes = (text ?? '').split('\t')[1];
      const keep = Boolean(probes && answered && !probes.split(',').includes(answered));
      if (!keep) {
        try {
          await io.remove(f);
        } catch {
          // Already absent, or unremovable: nothing to reset and nothing worth reporting.
        }
      }
    }
  }

  // Proof of life for the COMPANION, beside the proof for the tool surface above. Instrumentation
  // only: never opens the gate and never writes `session` (see refreshLivenessStamp).
  await refreshLivenessStamp(io, Date.now(), input.session_id || '');
}

// ---------------------------------------------------------------------------
// cs-verified-relocate
// ---------------------------------------------------------------------------

/**
 * The hook output that moves a verified `advice` into context, or null. The host gate reads the
 * session variable the CLI sets (`CLAUDE_CODE_SESSION_ID`) through the port.
 * @returns {object|null}
 */
export function relocateAdvice(input, io) {
  return relocateVerifiedAdvice(input, { CLAUDE_CODE_SESSION_ID: io.env('CLAUDE_CODE_SESSION_ID') });
}

// ---------------------------------------------------------------------------
// suspicious-zero-hint
// ---------------------------------------------------------------------------

// `grep`, `awk` and `sed` match LINE BY LINE. A phrase that wraps across a newline cannot match
// however present the text is; a range expression (/a/,/b/) fails the same way when either endpoint
// is not a line of its own. The result is a WELL-FORMED ZERO that reads as "not present" when it means
// "the selector could not express the target". This fires only where the selector itself carries a
// line-structure assumption (a multi-word phrase, or a range): a warning on every zero is equivalent
// to no warning (codescout ADR-2026-08-27, clause 2). CEILING: it reads the command TEXT; a pattern
// built in a variable, or one this parser cannot confidently extract, is silent by design.
const SEARCH_TOOL = /(^|[|;&\s])(grep|egrep|fgrep|rg|awk|sed)\b/;

/**
 * The advisory for a suspicious zero from a Bash search, once per selector per session, or null.
 * @param {object} input the hook payload (needs `cwd`: the entry supplies the process directory)
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<string|null>}
 */
export async function zeroHintContext(input, io) {
  if (!input || (input.tool_name || '') !== 'Bash') return null;

  const command = (input.tool_input && input.tool_input.command) || '';
  if (!command) return null;

  // The result. Absent means unknown, and unknown says nothing.
  const tr = input.tool_response;
  if (tr === undefined || tr === null) return null;
  let stdout;
  if (typeof tr === 'string') stdout = tr;
  else if (typeof tr === 'object' && typeof tr.stdout === 'string') stdout = tr.stdout;
  else if (typeof tr === 'object' && typeof tr.output === 'string') stdout = tr.output;
  else return null;
  if (stdout.trim() !== '') return null;

  // Is a line-oriented searcher the thing that produced the nothing?
  const m = SEARCH_TOOL.exec(command);
  if (!m) return null;

  // The pattern. Only a quoted literal is read; an unquoted or constructed pattern is ambiguous,
  // and ambiguity resolves to silence.
  const after = command.slice(m.index + m[0].length);
  const quoted = /'([^']*)'|"([^"]*)"/.exec(after);
  if (!quoted) return null;
  const pattern = quoted[1] !== undefined ? quoted[1] : quoted[2];
  if (!pattern) return null;

  // Does the selector assume something about line structure?
  const isPhrase = /\s/.test(pattern);
  const isRange = /\/[^/]*\/\s*,\s*\/[^/]*\//.test(pattern);
  if (!isPhrase && !isRange) return null;

  // One advisory per selector per session. Not one per session: a second, genuinely different
  // suspicious zero is a second event and deserves saying.
  const cwd = input.cwd || '';
  if (!cwd) return null;
  const marker = join(
    await resolveProjectRoot(cwd, io),
    '.buddy',
    input.session_id || 'no-session',
    `zero-hint-${(await io.sha256(pattern)).slice(0, 16)}`,
  );
  if (await io.exists(marker)) return null;
  try {
    await io.write(marker, '');
  } catch {
    /* best-effort; a failed write re-warns, which is the safe direction */
  }

  const why = isRange
    ? 'a range expression — each endpoint must be a line of its own'
    : 'a multi-word phrase — it cannot match if the text wraps across a newline';

  return (
    `[cs-hint] That zero came from a line-oriented search with ${why}.\n` +
    `\n` +
    `\`grep\`, \`awk\` and \`sed\` match LINE BY LINE, so this result is as much about the\n` +
    `SELECTOR as about the corpus: "not present" and "could not be expressed" look identical.\n` +
    `\n` +
    `Run a control before concluding the text is absent — a strictly broader selector over\n` +
    `the same corpus:\n` +
    `\n` +
    `    grep -c '<shortest distinctive token>' <same path>\n` +
    `\n` +
    `Two predicates disagreeing localises the fault: a non-zero control means the pattern is\n` +
    `wrong, a zero control means the path or corpus is. Measured twice on 2026-09-09 in two\n` +
    `sessions an hour apart — in both, the wrong diagnosis was plausible enough to stop the\n` +
    `search, and what ended it was opening the artifact rather than refining the selector.`
  );
}

// ---------------------------------------------------------------------------
// worktree-activate
// ---------------------------------------------------------------------------

/**
 * The repository layout of `dir` as git reports it: the real path of `dir`, then `.git` read in
 * place (no process; an empty `.git` directory is skipped, a broken gitfile ends the search). `null` outside a repository.
 */
async function repoOf(dir, io) {
  return repoLayout(await io.realpath(dir), io);
}

/** The most recently created linked worktree of the repository at `cwd` (by mtime), or ''. */
async function newestLinkedWorktree(cwd, io) {
  const layout = await repoOf(cwd, io);
  const mainRoot = layout ? layout.topLevel : null;
  const r = await io.run(['git', '-C', cwd, 'worktree', 'list', '--porcelain']);
  const porcelain = r && r.exitCode === 0 ? r.stdout.trim() : '';
  let best = '';
  let bestMtime = -1;
  for (const line of porcelain.split('\n')) {
    if (!line.startsWith('worktree ')) continue;
    const wt = line.slice('worktree '.length);
    if (!wt || wt === mainRoot) continue;
    const st = await io.stat(wt);
    if (st && st.kind === 'dir' && st.mtimeMs > bestMtime) {
      bestMtime = st.mtimeMs;
      best = wt;
    }
  }
  return best;
}

/** Create the directory `dir`: the port has no mkdir, a write makes the parents. */
async function ensureDir(dir, io) {
  const probe = join(dir, '.cs-mkdir');
  await io.write(probe, '');
  await io.remove(probe);
}

/**
 * After EnterWorktree: the guidance to call workspace(), the `.cs-worktree-pending` marker (blocks
 * writes until workspace() is called), the codescout-active marker, and a best-effort link of
 * `.codescout/` into the worktree. The one process is `git worktree list`, and only when the
 * response names no worktree. Null when codescout is not configured or no worktree is found.
 * @param {object} input the hook payload (`cwd` is the project BEFORE the worktree switch)
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts
 * @returns {Promise<string|null>}
 */
export async function worktreeActivateContext(input, io, facts) {
  if (!input || (input.tool_name || '') !== 'EnterWorktree') return null;

  const cwd = input.cwd || '';
  if ((await evalFacts(facts)).HAS_CODESCOUT === 'false') return null;

  const tr = input.tool_response || {};
  let worktreePath = tr.worktreePath || '';
  // Fallback: most recently created linked worktree (by mtime; list order is not creation order).
  if (!worktreePath) worktreePath = await newestLinkedWorktree(cwd, io);

  if (!worktreePath) return null;
  if (!(await isDir(worktreePath, io))) return null;

  // codescout-active marker (statusline reads the declared worktree).
  const sessionId = input.session_id || '';
  if (sessionId) {
    try {
      await io.write(join(profileOf(io), 'codescout-active', sessionId), worktreePath);
    } catch {
      /* best-effort */
    }
  }

  // Pending marker (worktree entered, workspace not yet called).
  try {
    await io.write(join(worktreePath, '.cs-worktree-pending'), '');
  } catch {
    /* best-effort */
  }

  const context = `WORKTREE DETECTED: codescout must switch to the worktree.
Call workspace(action="activate", path="${worktreePath}") NOW as your next action.
MCP write tools (edit_code, edit_file, create_file) are BLOCKED
until workspace is called — they would otherwise silently write to the wrong repo.
After workspace() succeeds, run run_command("codescout index") in the worktree to build
its per-worktree delta index — only files that differ from main get embedded.
Skip it and search_by_description returns a not-yet-indexed hint instead of results.`;

  // --- Symlink .codescout/ into the worktree (best-effort) ---
  // This does NOT link `.codescout/embeddings` into the worktree: the link was dead under the Qdrant
  // backend and left an untracked entry that made `git worktree remove` refuse.
  try {
    let ceDir = '';
    let check = cwd;
    while (check && check !== '/') {
      if (await io.exists(join(check, '.codescout'))) {
        ceDir = join(check, '.codescout');
        break;
      }
      const parent = dirname(check);
      if (parent === check) break;
      check = parent;
    }

    if (!ceDir) {
      const layout = await repoOf(cwd, io);
      const mainRoot = layout ? layout.topLevel : '';
      if (mainRoot) {
        try {
          await ensureDir(join(mainRoot, '.codescout'), io);
          ceDir = join(mainRoot, '.codescout');
        } catch {
          /* best-effort */
        }
      }
    }

    if (ceDir) {
      const dest = join(worktreePath, basename(ceDir));
      if (!(await io.exists(dest))) {
        try {
          await io.symlink(ceDir, dest); // a junction on Windows (no admin), a symlink on POSIX
        } catch {
          /* best-effort */
        }
      }
    }
  } catch {
    /* best-effort */
  }
  return context;
}

// ---------------------------------------------------------------------------
// cs-activate-project
// ---------------------------------------------------------------------------

// Whether the server says the call moved the calling subagent alone. The answer is a text whose first
// line is `activated <name> at <root> · moved: this subagent` (codescout src/tools/config/activation_text.rs,
// since d0eec53f9). Older servers: `"moved": "this subagent"` in JSON, or `activated · … · moved: …` in
// the `summary` of a buffered answer. The response is a text, content blocks, or an object holding either.
function movedThisSubagent(response) {
  if (typeof response === 'string') {
    try {
      return movedThisSubagent(JSON.parse(response));
    } catch {
      return /^activated .*· moved: this subagent( ·|$)/m.test(response);
    }
  }
  if (Array.isArray(response)) return response.some((block) => movedThisSubagent(block?.text));
  if (!response) return false;
  if (response.moved === 'this subagent') return true;
  return [response.summary, response.content].some((part) => !!part && movedThisSubagent(part));
}

// The root an answer names: in the `activated` line of the text, or `project_root` in JSON. A buffered or
// compact answer carries none.
function answeredRoot(response) {
  if (typeof response === 'string') {
    try {
      return answeredRoot(JSON.parse(response));
    } catch {
      return /^activated .*? at ((?:\/|[A-Za-z]:[\\/]).+) · moved: /m.exec(response)?.[1] ?? null;
    }
  }
  if (Array.isArray(response)) return response.map((block) => answeredRoot(block?.text)).find(Boolean) ?? null;
  if (!response) return null;
  if (typeof response.project_root === 'string') return response.project_root;
  return response.content ? answeredRoot(response.content) : null;
}

// The directory a subagent's activate moved it to: the server's answer; else the request path,
// resolved as the server does, against the root recorded before, or the session's.
async function movedRoot(input, path, io) {
  const answered = answeredRoot(input.tool_response);
  if (answered) return answered;
  if (isAbsolute(path)) return path;
  const base = (await readAgentRoot(input, io)) || (await resolveProjectRoot(input.cwd, io));
  return base ? join(base, path) : path;
}

/**
 * After a codescout workspace/activate_project call: write the session-scoped codescout-active marker
 * (statusline truth), delete the `.cs-worktree-pending` marker (unblocks write tools) and confirm.
 * @returns {Promise<string|null>} the confirmation, only when a pending marker was removed
 */
export async function activateProjectContext(input, io) {
  if (!input) return null;
  const toolName = input.tool_name || '';
  if (!/^(?:mcp__.*__|codescout[-/_])(workspace|activate_project)$/.test(toolName)) return null;

  // Activated path (strip trailing slash so it matches the marker location).
  const raw = input.tool_input && input.tool_input.path;
  const activatedPath = (typeof raw === 'string' ? raw : '').replace(/\/+$/, '');
  if (!activatedPath) return null;

  // A subagent's activate that the server says moved only that subagent: remember its project for
  // the write guards, and leave the session's statusline marker and the worktree's pending marker
  // as they are. Any other answer (another action, a refusal, `every caller`) goes on as below.
  if (input.agent_id && input.tool_input.action === 'activate' && movedThisSubagent(input.tool_response)) {
    await recordAgentRoot(input, await movedRoot(input, activatedPath, io), io);
    return null;
  }

  // Session-scoped codescout-active marker (statusline reads the declared workspace).
  const sessionId = input.session_id || '';
  if (sessionId && (await isDir(activatedPath, io))) {
    try {
      await io.write(join(profileOf(io), 'codescout-active', sessionId), activatedPath);
    } catch {
      /* best-effort */
    }
  }

  // Unblock write tools if this was a pending worktree.
  const marker = join(activatedPath, '.cs-worktree-pending');
  if (await io.exists(marker)) {
    try {
      await io.remove(marker);
    } catch {
      /* best-effort */
    }
    return `✓ codescout switched to: ${activatedPath}\nWrite tools (edit_code, edit_file, create_file) are now unblocked for this worktree.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// the merged PostToolUse core
// ---------------------------------------------------------------------------

/**
 * Everything the companion does after a tool call, for one handler that sees every tool. Each check
 * gates on its own tool and is skipped when it throws, so one failure never hides another. The contexts
 * of the checks that spoke are joined by a blank line, in the order of hooks.json; `updatedToolOutput`
 * is the verified-advice relocation, when one applies.
 * @param {object} input the classic PostToolUse payload (`tool_name`, `tool_input`, `tool_response`,
 *   `session_id`, `cwd`, `agent_id?`; `hook_event_name` and `mcp_server` when the host has them)
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts detection, read only for EnterWorktree
 * @returns {Promise<{context?: string, updatedToolOutput?: unknown}>}
 */
export async function postTool(input, io, facts) {
  if (!input) return {};
  const tool = String(input.tool_name || '');
  const contexts = [];
  const res = {};
  const say = (text) => {
    if (text) contexts.push(text);
  };

  // Each check gates on its own tool as its first step (the early exit of the original hook), so the
  // handler needs no routing of its own.
  try {
    say(await zeroHintContext(input, io));
  } catch {
    // skipped
  }
  try {
    say(await worktreeActivateContext(input, io, facts));
  } catch {
    // skipped
  }
  // The hooks.json matcher of this check is `mcp__.*__workspace`; the script's own gate (kept for the
  // entry) also takes the old `activate_project` name, which the matcher never routed.
  if (/^(?:mcp__.*__|codescout[-/_])workspace$/.test(tool)) {
    try {
      say(await activateProjectContext(input, io));
    } catch {
      // skipped
    }
  }
  if (LIVENESS_TOOL.test(tool)) {
    try {
      await proofOfLife(input, io);
    } catch {
      // skipped
    }
  }
  try {
    const out = relocateAdvice(input, io);
    if (out) {
      say(out.hookSpecificOutput.additionalContext);
      res.updatedToolOutput = out.hookSpecificOutput.updatedToolOutput;
    }
  } catch {
    // skipped
  }
  // A native Read, Edit or Write: what rests on the file. The core gates on the tool and never throws.
  try {
    say(await nativeDeliveryContext(input, io));
  } catch {
    // skipped
  }
  try {
    say(await reviewRangeContext(input, io));
  } catch {
    // skipped
  }
  if (contexts.length) res.context = contexts.join('\n\n');
  return res;
}
