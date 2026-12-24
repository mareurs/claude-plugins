// The Agent (subagent dispatch) core: what the companion adds to a dispatch. Pure over `io`
// (core/io.mjs): no file, process or clock of its own. A Node command hook (one thin entry per
// check) and a Claude Code mod (one handler, through `agentHooks`) run the same checks.
//
//   pre-task-hint   a reconnaissance pointer on the first dispatch of a session (context)
//   explore-inject  when the prompt names an absolute path in a DIFFERENT git repo than the session
//                   cwd, prepend a compact bootstrap directive (foreign CLAUDE.md + memories +
//                   codescout-pinned tools) to the prompt (updatedInput)
//
// No `node:` import here: the cores run in a Node command hook and in a Claude Code mod.
import { join, dirname, relative } from './io.mjs';
import { isMinerAgent, repoLayout, skillHintText } from './lib-core.mjs';

const evalFacts = async (facts) => (typeof facts === 'function' ? facts() : facts);

// ---------------------------------------------------------------------------
// pre-task-hint
// ---------------------------------------------------------------------------

const RECON_HINT =
  "First Agent dispatch this session. Reconnaissance recommended before subagent work — call Skill('codescout-companion:reconnaissance') for the full method unless this seam has already been scouted. " +
  'Brief rule: name codescout tools (symbols, read_file, grep, run_command, create_file, edit_file) in every brief. ' +
  "A brief that allows only 'Read and Write' sends the subagent into native calls that may be blocked in this project, and native Write, Edit and Bash may be denied in your profile.";

/**
 * The reconnaissance pointer for the first dispatch this session (the marker is
 * `<root>/.buddy/<session>/hint-emitted-recon`). `undefined`: codescout is absent, say nothing;
 * `null`: the hint was shown already or there is no session; a string: the hint.
 * No tool gate here: the hook matcher (Agent) routes, `agentHooks` gates for a caller without one.
 * @param {object} input the hook payload
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts
 * @returns {Promise<string|null|undefined>}
 */
export async function preTaskHintContext(input, io, facts) {
  if (!input) return undefined;
  if ((await evalFacts(facts)).HAS_CODESCOUT === 'false') return undefined;
  return skillHintText(input.cwd || '', input.session_id || '', 'recon', RECON_HINT, io);
}

// ---------------------------------------------------------------------------
// explore-inject
// ---------------------------------------------------------------------------

const MARKER = '[[cs-explore-bootstrap]]';
// Agent types dedicated to read-only work. Their native Edit/Write are stripped by
// the harness, but codescout's edit_code is not — so the directive must not name it.
export const READ_ONLY_AGENTS = new Set(['Explore', 'Plan']);

const homeOf = (io) => io.env('HOME') || io.env('USERPROFILE') || io.home;

async function isDir(p, io) {
  const st = await io.stat(p);
  return st !== null && st.kind === 'dir';
}

// repoId(path) → real path of the git-common-dir of the repo containing path, else ''.
// Worktrees of the same repo fold to one identity (git-common-dir is shared).
async function repoId(p, io) {
  if (!p) return ''; // no path names no repository (a relative path has no directory to start from here)
  const home = homeOf(io);
  let x = p;
  if (x.startsWith('~/')) x = home + x.slice(1);
  else if (x === '~') x = home;
  let dir = (await isDir(x, io)) ? x : dirname(x);
  while (dir && dir !== '/' && !(await isDir(dir, io))) dir = dirname(dir);
  if (!(await isDir(dir, io))) return '';
  const lay = await repoLayout(await io.realpath(dir), io);
  if (!lay) return '';
  return io.realpath(lay.commonDir);
}

/**
 * Is `p` inside a git repo different from the one of `cwd`? (The `--is-foreign` test seam of the entry.)
 * @param {string} cwd
 * @param {string} p
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<boolean>}
 */
export async function isForeign(cwd, p, io) {
  const pr = await repoId(p, io);
  return pr !== '' && pr !== (await repoId(cwd, io));
}

// extract_paths(prompt) → absolute-ish paths named in the prompt, deduped+sorted.
function extractPaths(prompt) {
  const re = /(~|\/(home|tmp|etc|data|mnt|opt|usr|var|root))(\/[A-Za-z0-9._-]+)+\/?/g;
  const out = new Set();
  for (const m of prompt.match(re) || []) {
    out.add(m);
    // '.' is a path character, so a path ending a sentence ("…/repo.") is captured
    // WITH the period, names no real dir, and the hook skips silently. Offer
    // the dot-stripped form as an extra candidate: firstForeignRoot discards
    // candidates that aren't real dirs, so this can only add hits, never lose one.
    const stripped = m.replace(/\.+\/?$/, '');
    if (stripped && stripped !== m) out.add(stripped);
  }
  return [...out].sort();
}

// The work tree root holding `dir` (a real path), '' inside a git directory or outside a repository:
// `git rev-parse --show-toplevel` fails in a git directory ("must be run in a work tree").
async function topLevelOf(dir, io) {
  const lay = await repoLayout(dir, io);
  if (!lay) return '';
  const first = relative(lay.topLevel, dir).split(/[\\/]/)[0];
  return first === '.git' ? '' : lay.topLevel;
}

// first_foreign_root(cwd, prompt) → worktree root of the first foreign repo named
// in the prompt, else ''.
async function firstForeignRoot(cwd, prompt, io) {
  const home = homeOf(io);
  for (const p of extractPaths(prompt)) {
    if (!p) continue;
    if (p === cwd || p.startsWith(`${cwd}/`)) continue; // short-circuit: under cwd
    let exp = p;
    if (exp.startsWith('~/')) exp = home + exp.slice(1);
    let dir = (await isDir(exp, io)) ? exp : dirname(exp);
    while (dir && dir !== '/' && !(await isDir(dir, io))) dir = dirname(dir);
    if (!(await isDir(dir, io))) continue;
    if (await isForeign(cwd, exp, io)) {
      const top = await topLevelOf(await io.realpath(dir), io);
      if (top) return top;
    }
  }
  return '';
}

const PLAIN_KEY_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVED_BOX_SEGMENTS = new Set(['scripts', 'files', 'archive']);

// Does `<root>/docs/boxes/memories/` hold at least one live (non-ended) collection? Pure over `io`
// with bounded depth (<= 4), matching `findMemoriesCollections` in `lib.mjs` (ADR 2026-12-21).
async function hasLiveMemoriesBox(root, io) {
  const walk = async (dir, depth) => {
    if (depth > 4) return false;
    let names;
    try {
      names = await io.list(dir);
    } catch {
      return false;
    }
    if (!Array.isArray(names) || names.length === 0) return false;
    if (depth > 0) {
      const readme = names.find((n) => n.toLowerCase() === 'readme.md');
      if (readme) {
        const readmePath = join(dir, readme);
        const st = await io.stat(readmePath);
        if (st && st.kind === 'file') {
          let ended = false;
          try {
            const text = ((await io.read(readmePath)) || '').replace(/^\uFEFF/, '');
            const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
            if (fm && /^ended:[ \t]*\S/m.test(fm[1])) ended = true;
          } catch {
            /* keep collection when readme is unreadable */
          }
          if (!ended) return true;
        }
      }
    }
    for (const name of names) {
      if (!PLAIN_KEY_RE.test(name) || RESERVED_BOX_SEGMENTS.has(name)) continue;
      const sub = join(dir, name);
      if (await isDir(sub, io)) {
        if (await walk(sub, depth + 1)) return true;
      }
    }
    return false;
  };
  return walk(join(root, 'docs', 'boxes', 'memories'), 0);
}

function buildDirective(root, agentType, hasMemoriesBox = false) {
  // Read-only agent types get a read-only tool list. Claude Code strips native
  // Edit/Write from these, but NOT codescout's edit_code — so naming an editing
  // tool here would invite a write the dispatcher never asked for.
  const readOnly = READ_ONLY_AGENTS.has(agentType || '');
  const tools = readOnly
    ? 'symbols/search_by_description/grep/read_file/tree'
    : 'symbols/search_by_description/grep/read_file/edit_code';
  const rule = readOnly
    ? ' READ-ONLY task: do not write or modify any file in that project.'
    : '';
  const memClause = hasMemoriesBox
    ? readOnly
      ? `tree(path="docs/boxes/memories", workspace="${root}") then read_file the relevant memory entries`
      : `run_command(command="codescout box memories list", workspace="${root}") then show the relevant entries with --full`
    : `memory(action="list", workspace="${root}") then read the relevant topics`;
  return `${MARKER} This task targets a FOREIGN project at ${root} (a different git repo than the session cwd). Before the task below, load its context: read_file("${root}/CLAUDE.md") if present, and ${memClause}. Pin every codescout call to it with workspace="${root}". Use codescout tools (${tools}) — not native Read/Grep/Bash on source.${rule}

--- original task ---`;
}

/**
 * The tool input of an Agent dispatch with the bootstrap directive prepended to its prompt, or null
 * when nothing applies: not an Agent call, no cwd or prompt, codescout absent (unless
 * `CS_EXPLORE_INJECT_FORCE=1`), the prompt already bootstrapped or activating a workspace itself,
 * the subagent is the context miner (it searches its own project only, and the directive names an
 * editing tool), or no foreign repo named.
 * @param {object} input the hook payload
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts
 * @returns {Promise<object|null>}
 */
export async function exploreInjectInput(input, io, facts) {
  if (!input || (input.tool_name || '') !== 'Agent') return null;

  const cwd = input.cwd || '';
  const prompt = (input.tool_input && input.tool_input.prompt) || '';
  if (!cwd || !prompt) return null;

  // The context miner searches its own project only: no foreign bootstrap, and no edit_code in its prompt.
  if (isMinerAgent(input.tool_input && input.tool_input.subagent_type)) return null;

  // codescout gate (the injected directive only helps codescout-active sessions).
  if (io.env('CS_EXPLORE_INJECT_FORCE') !== '1') {
    if ((await evalFacts(facts)).HAS_CODESCOUT === 'false') return null;
  }

  // Idempotency: already bootstrapped, or the dispatcher already set up activation.
  if (prompt.includes(MARKER) || prompt.includes('workspace(action="activate"')) return null;

  const root = await firstForeignRoot(cwd, prompt, io);
  if (!root) return null;

  const hasMemBox = await hasLiveMemoriesBox(root, io);
  const toolInput = input.tool_input || {};
  return { ...toolInput, prompt: `${buildDirective(root, toolInput.subagent_type, hasMemBox)}\n${prompt}` };
}

// ---------------------------------------------------------------------------
// the merged Agent core
// ---------------------------------------------------------------------------

/**
 * Everything the companion adds to a subagent dispatch, for one handler. A check that throws is
 * skipped, so one failure never hides the other. Not an Agent call: nothing.
 * @param {object} input the PreToolUse payload (`tool_name`, `tool_input`, `session_id`, `cwd`, `agent_id?`)
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts detection, read at most once
 * @returns {Promise<{context?: string, updatedInput?: object}>}
 */
export async function agentHooks(input, io, facts) {
  if (!input || (input.tool_name || '') !== 'Agent') return {};
  let memo;
  const once = () => (memo ??= Promise.resolve(evalFacts(facts)));
  const res = {};
  try {
    const hint = await preTaskHintContext(input, io, once);
    if (typeof hint === 'string') res.context = hint;
  } catch {
    // skipped
  }
  // In auto mode the server reviewed this input already and refuses a call whose input changed; the
  // mod, which always reports 'auto', puts the bootstrap on the spawn's prompt instead.
  if (input.permission_mode !== 'auto') {
    try {
      const updated = await exploreInjectInput(input, io, once);
      if (updated) res.updatedInput = updated;
    } catch {
      // skipped
    }
  }
  return res;
}
