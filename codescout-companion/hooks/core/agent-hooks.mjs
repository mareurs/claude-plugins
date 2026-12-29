// The Agent (subagent dispatch) core: what the companion adds to a dispatch. Pure over `io`
// (core/io.mjs): no file, process or clock of its own. A Node command hook (one thin entry per
// check) and a Claude Code mod run the same checks.
//
//   explore-inject  when the prompt names an absolute path in a DIFFERENT git repo than the session
//                   cwd, prepend a compact bootstrap directive (foreign CLAUDE.md + memories +
//                   codescout-pinned tools) to the prompt (updatedInput)
//
// No `node:` import here: the cores run in a Node command hook and in a Claude Code mod.
import { join, dirname, relative } from './io.mjs';
import { isMinerAgent, repoLayout } from './lib-core.mjs';

const evalFacts = async (facts) => (typeof facts === 'function' ? facts() : facts);

// ---------------------------------------------------------------------------
// explore-inject
// ---------------------------------------------------------------------------

const MARKER = '[[cs-explore-bootstrap]]';
// Agent types dedicated to read-only work. Their native Edit/Write are stripped by
// the harness, but codescout's edit_code is not — so the directive must not name it.
export const READ_ONLY_AGENTS = new Set(['Explore', 'Plan']);

// The dispatch tool of each host and the field that holds its brief: Claude Code, then the two names of Codex. Which one a Codex
// model has depends on the model. With `collaborationspawn_agent` OpenAI's service sends the brief as ciphertext: no path is found in it,
// so nothing is added.
const BRIEF_FIELD = new Map([['Agent', 'prompt'], ['spawn_agent', 'message'], ['collaborationspawn_agent', 'message']]);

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

// extract_paths(prompt) → absolute-ish paths named in the prompt, deduped, in the order of the text.
function extractPaths(prompt) {
  const re = /(~|\/(home|tmp|etc|data|mnt|opt|usr|var|root))(\/[A-Za-z0-9._-]+)+\/?/g;
  const out = new Set();
  for (const m of prompt.match(re) || []) {
    // '.' is a path character, so a path ending a sentence ("…/repo.") is captured
    // WITH the period and names no real dir. Offer the dot-stripped form first:
    // firstForeignRoot discards candidates that aren't real dirs.
    const stripped = m.replace(/\.+\/?$/, '');
    if (stripped) out.add(stripped);
    out.add(m);
  }
  return [...out];
}

// The work tree root holding `dir` (a real path), '' inside a git directory or outside a repository:
// `git rev-parse --show-toplevel` fails in a git directory ("must be run in a work tree").
async function topLevelOf(dir, io) {
  const lay = await repoLayout(dir, io);
  if (!lay) return '';
  const first = relative(lay.topLevel, dir).split(/[\\/]/)[0];
  return first === '.git' ? '' : lay.topLevel;
}

// first_foreign_root(cwd, prompt) → worktree root of the first repo that the prompt names, when it
// is a foreign one, else ''. The first repo named is the one the task is in: a foreign repo named
// after the session's own is material to read, and the directive would send the agent there.
async function firstForeignRoot(cwd, prompt, io) {
  const home = homeOf(io);
  const own = await repoId(cwd, io);
  for (const p of extractPaths(prompt)) {
    const exp = p.startsWith('~/') ? home + p.slice(1) : p;
    let dir = (await isDir(exp, io)) ? exp : dirname(exp);
    while (dir && dir !== '/' && !(await isDir(dir, io))) dir = dirname(dir);
    if (!(await isDir(dir, io))) continue;
    const repo = await repoId(exp, io);
    if (!repo) continue; // a path in no repository decides nothing
    if (repo === own) return '';
    if (exp.startsWith(`${cwd}/`)) continue; // another repo inside the session's folder is no foreign one
    const top = await topLevelOf(await io.realpath(dir), io);
    if (top) return top;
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
 * The tool input of a subagent dispatch with the bootstrap directive prepended to its brief, or null
 * when nothing applies: not a dispatch, no cwd or prompt, codescout absent (unless
 * `CS_EXPLORE_INJECT_FORCE=1`), the prompt already bootstrapped or activating a workspace itself,
 * the subagent is the context miner (it searches its own project only, and the directive names an
 * editing tool), or no foreign repo named.
 * @param {object} input the hook payload
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string}|(() => Promise<{HAS_CODESCOUT: string}>)} facts
 * @returns {Promise<object|null>}
 */
export async function exploreInjectInput(input, io, facts) {
  const field = BRIEF_FIELD.get(input?.tool_name);
  if (!field) return null;

  const cwd = input.cwd || '';
  const prompt = (input.tool_input && input.tool_input[field]) || '';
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
  return { ...toolInput, [field]: `${buildDirective(root, toolInput.subagent_type, hasMemBox)}\n${prompt}` };
}
