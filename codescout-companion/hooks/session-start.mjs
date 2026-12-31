// SessionStart hook — inject codescout tool guidance into the main agent.
// Port of session-start.sh. No-op if codescout is not configured. Composes one
// additionalContext message from: project-bootstrap nudge (startup only),
// onboarding/memory hints, skills, passover line, tracker-hygiene nudge, auto-reindex (bg),
// hot view (collections that declare hot_cap),
// connectivity note,
// post-compact flush, worktree reminder + symlink, Iron Laws, tool guide.
// Also seeds/sweeps the codescout-active marker and writes cc_session_id.
import {
  existsSync, statSync, readFileSync, readdirSync,
  mkdirSync, writeFileSync, unlinkSync, symlinkSync, renameSync,
  lstatSync,
} from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { spawn } from 'node:child_process';
import { readInput, detectFor, git, stateHome as xdgStateDir, emit, ownAncestry, isClaudeProcess, isCodexHost, isAgyHost, stampSlotIfStale, isSlotOfAnotherCodexThread, resolveCodescoutBinary, findMemoriesCollections } from './lib.mjs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { fetchRootView, hotViewBlock } from './hot-view.mjs';
import { scratchChildEnv, scratchEarlierCount, scratchEarlierLine, scratchOpenCount, scratchSessionText } from './scratch-pointer.mjs';
import { ROUTING_FILES, blockReadsOffOf, sessionSelect } from './core/pin.mjs';

const input = readInput();
if (!input) process.exit(0);

const cwd = input.cwd || '';
const source = input.source || '';
const sessionId = input.session_id || '';

const d = detectFor(cwd);
if (d.HAS_CODESCOUT === 'false') process.exit(0);

const csProjectDir = d.CS_PROJECT_DIR;

// Write CC session id for usage.db correlation.
if (sessionId && csProjectDir) {
  try {
    mkdirSync(csProjectDir, { recursive: true });
    writeFileSync(join(csProjectDir, 'cc_session_id'), sessionId);
  } catch {
    /* best-effort */
  }
}

// Worktree detection (git-common-dir != git-dir).
let inWorktree = false;
if (cwd && git(cwd, ['rev-parse', '--is-inside-work-tree']) !== null) {
  const gitCommon = git(cwd, ['rev-parse', '--git-common-dir']);
  const gitDir = git(cwd, ['rev-parse', '--git-dir']);
  if (gitCommon !== null && gitCommon !== gitDir) inWorktree = true;
}

const home = process.env.HOME || process.env.USERPROFILE || homedir();
const csActiveDir = join(process.env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'codescout-active');

// Stamp codescout rendezvous slots belonging to our own process ancestry.
// The server publishes <pid>.json at construction and this writes the session
// id into it. Matching on ppid-within-our-ancestry is what keeps two concurrent
// windows on one repo from stamping each other's servers.
if (sessionId) {
  try {
    // XDG basedir spec: a relative value must be treated as unset — mirrors
    // src/util/fs.rs's state_dir_from(), so both sides agree on which directory
    // they mean rather than silently looking in different places.
    const xdgStateHome = process.env.XDG_STATE_HOME;
    const stateHome = xdgStateHome && isAbsolute(xdgStateHome) ? xdgStateHome : join(home, '.local', 'state');
    const rvDir = join(stateHome, 'codescout', 'servers');
    const ancestry = ownAncestry();
    const stampedAt = new Date().toISOString();
    let ownSlots = 0;
    if (existsSync(rvDir)) {
      for (const name of readdirSync(rvDir)) {
        if (!name.endsWith('.json')) continue;
        const f = join(rvDir, name);
        try {
          const e = JSON.parse(readFileSync(f, 'utf8'));
          if (!ancestry.has(e.ppid)) continue;
          if (isSlotOfAnotherCodexThread(e, sessionId, ancestry)) continue;
          ownSlots++;
          stampSlotIfStale(f, e, sessionId, source, stampedAt);
        } catch {
          /* skip unreadable, unparseable, or concurrently-removed slots */
        }
      }
    }
    // None of ours yet is the NORMAL case in an interactive session: SessionStart
    // fires before the MCP servers publish (measured 2026-09-24: hook at +763 ms,
    // slot at +982 ms). Hand it to a detached stamper that waits for our Claude's
    // server. It gets the Claude pid — the process the walk ended at — because a
    // detached process is reparented and cannot walk our ancestry itself.
    // codescout:docs/issues/archive/2026-09-24-sessionstart-can-run-before-the-resumed-servers-slot-exists.md
    const claudePid = [...ancestry].pop();
    if (ownSlots === 0 && claudePid !== undefined && isClaudeProcess(claudePid)) {
      const stamper = fileURLToPath(new URL('./rendezvous-late-stamp.mjs', import.meta.url));
      spawn(process.execPath, [stamper, String(claudePid), sessionId, source, rvDir, stampedAt], {
        detached: true,
        stdio: 'ignore',
      }).unref();
    }
  } catch {
    /* best-effort — never let the rendezvous break the hook */
  }
}

// Seed the codescout-active marker only when resumed inside a worktree.
if (inWorktree && sessionId) {
  const wtRoot = git(cwd, ['rev-parse', '--show-toplevel']);
  if (wtRoot) {
    try {
      mkdirSync(csActiveDir, { recursive: true });
      writeFileSync(join(csActiveDir, sessionId), wtRoot);
    } catch {
      /* best-effort */
    }
  }
}
// Sweep markers older than 7 days.
if (existsSync(csActiveDir)) {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  try {
    for (const name of readdirSync(csActiveDir)) {
      const p = join(csActiveDir, name);
      try {
        const st = statSync(p);
        if (st.isFile() && st.mtimeMs < cutoff) unlinkSync(p);
      } catch {
        /* skip */
      }
    }
  } catch {
    /* best-effort */
  }
}

let msg = '';

// Post-compact LSP flush. It leads the payload on purpose: Claude Code cuts a hook payload of
// about 10 KB or more to a 2 KB preview, and the memory list, hot view and notes below push a
// block placed last past that cut (measured 2026-11-26: block at char 13,292 of 14,260).
if (source === 'compact') {
  msg += `POST-COMPACT: Context was just compacted.
→ Call workspace(post_compact=true) as your FIRST action to flush stale LSP position caches.
   The first navigation call after it (symbol_at, references) pays the language-server
   start, unless another session in this workspace is already holding it warm — the
   server is shared per workspace, not per session. If that call stalls or times out,
   re-run it.
→ Then run \`codescout box changes\`: it lists the box entries that other sessions filed, closed
   or edited since you last looked (titles only, no bodies).

`;
}

// Project bootstrap nudge — fresh-session only (skipped in worktrees + on
// resume/compact/clear). Claude Code's `source` enum is {startup, resume,
// clear, compact}; other clients (e.g. GitHub Copilot's SessionStart-equivalent
// event) are not guaranteed to send the literal string "startup" for a fresh
// session. Allowlisting only 'startup' silently drops this nudge on every
// non-Claude-Code client. Denylist the known suppress-cases instead and
// default-fire otherwise, so an unrecognized/empty `source` still bootstraps.
// Codex and agy only. In Claude Code the server starts on this project, prewarms its language
// servers and registers its dependencies by itself, so the call would buy nothing. That was
// measured for Claude Code alone.
const BOOTSTRAP_SUPPRESSED_SOURCES = new Set(['compact', 'resume', 'clear']);
if ((isCodexHost() || isAgyHost()) && !inWorktree && !BOOTSTRAP_SUPPRESSED_SOURCES.has(source) && cwd) {
  msg += `PROJECT BOOTSTRAP: As your FIRST codescout action, call
workspace(action="activate", path="${cwd}").
It prewarms LSP and registers dependencies.

`;
}

// Onboarding check.
if (d.HAS_CS_ONBOARDING === 'false') {
  msg += `codescout: Project not yet onboarded.
Run run_command("codescout onboard") first — it prints the instructions to follow
to onboard the project.

`;
}

// Memory hint. Repositories with live `docs/boxes/memories/*` collections (codescout ADR 2026-12-21)
// read them through `codescout box memories` (`.codescout/memories/onboarding.md` is only the
// onboarded marker there); any remaining non-`onboarding` `.codescout/memories/` topics are noted
// by count. Repositories without a `memories` box keep the `.codescout/memories/` topic banner.
const memoryRoot = (cwd && git(cwd, ['rev-parse', '--show-toplevel'])) || cwd;
const memoryCollections = findMemoriesCollections(memoryRoot);
if (memoryCollections.length > 0) {
  const MAX_MEM_COLLECTIONS = 6;
  const MAX_MEM_SHOWN_CHARS = 60;
  const extraTopics = d.HAS_CS_MEMORIES === 'true'
    ? (d.CS_MEMORY_NAMES || '').trim().split(/\s+/).filter((n) => n && n !== 'onboarding')
    : [];
  const topicNote = extraTopics.length > 0
    ? `; + ${extraTopics.length} topic${extraTopics.length === 1 ? '' : 's'} via memory(action="list")`
    : '';
  const shownBudget = topicNote ? 36 : MAX_MEM_SHOWN_CHARS;
  const picked = [];
  let used = 0;
  for (const col of memoryCollections) {
    if (picked.length >= MAX_MEM_COLLECTIONS) break;
    const nextUsed = used + (picked.length > 0 ? 1 : 0) + col.length;
    if (picked.length > 0 && nextUsed > shownBudget) break;
    picked.push(col);
    used = nextUsed;
  }
  const shown = picked.length === 1 && picked[0].length > shownBudget
    ? `${picked[0].slice(0, shownBudget - 1)}…`
    : picked.join(' ');
  const hidden = memoryCollections.length - picked.length;
  const extra = hidden > 0 ? ` (+${hidden} more)` : '';
  msg += `codescout MEMORIES: ${shown}${extra}${topicNote}
→ Read relevant memories before exploring code (\`codescout box memories list\`, then \`show <entry> --full\`)

`;
} else if (d.HAS_CS_MEMORIES === 'true' && (d.CS_MEMORY_NAMES || '').trim()) {
  const names = (d.CS_MEMORY_NAMES || '').trim().split(/\s+/).filter(Boolean);
  const nested = {};
  for (const n of names) {
    if (n.includes('/')) nested[n.split('/')[0]] = (nested[n.split('/')[0]] || 0) + 1;
  }
  const more = Object.entries(nested).map(([ns, c]) => `${ns}/ ${c}`).join(', ');
  const top = names.filter((n) => !n.includes('/'));
  let list = `${top.join(' ')}${more ? ` (+ ${more}; memory(action="list") names them)` : ''}`;
  // The payload size must not depend on how many topics a project has.
  const MAX_TOPIC_CHARS = 400;
  if (list.length > MAX_TOPIC_CHARS) {
    let shown = '';
    let count = 0;
    for (const n of top) {
      if (shown.length + n.length + 1 > MAX_TOPIC_CHARS) break;
      shown += `${n} `;
      count += 1;
    }
    list = `${shown}(+ ${names.length - count} more; memory(action="list") names them)`;
  }
  msg += `codescout MEMORIES: ${list}
→ Read relevant memories before exploring code (memory(action="read", topic=<name>))

`;
}

// Passover: threads that an earlier session handed over, tracker files `docs/trackers/passover-<name>.md`
// with the tag `passover` and `status: active`. Read from the frontmatter, so a repository without such
// files pays one readdir. Not on `resume` and not on `compact`: that session is in its thread already.
// The line gives an instruction tied to the first change, because a listed title alone is not acted on
// (memory `where-agents-listen`).
const PASSOVER_NAMES_SHOWN = 3;
const passoverLine = (root) => {
  const dir = join(root, 'docs', 'trackers');
  let files = [];
  try {
    // Only plain names reach the text: a file name is repository content.
    files = readdirSync(dir).filter((f) => /^passover-[\w.-]{1,100}\.md$/.test(f));
  } catch {
    return '';
  }
  const open = files.filter((f) => {
    try {
      const fm = readFileSync(join(dir, f), 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
      return /^status:[ \t]*active[ \t]*$/m.test(fm) && /^[ \t]*-[ \t]*passover[ \t]*$|^tags:[ \t]*\[[^\]]*\bpassover\b[^\]]*\]/m.test(fm);
    } catch {
      return false;
    }
  }).map((f) => f.slice('passover-'.length, -'.md'.length));
  if (open.length === 0) return '';
  const dateOf = (n) => n.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
  open.sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || a.localeCompare(b));
  const more = open.length - PASSOVER_NAMES_SHOWN;
  const names = open.slice(0, PASSOVER_NAMES_SHOWN).join(', ') + (more > 0 ? ` and ${more} more` : '');
  const one = open.length === 1;
  return `PASSOVER: ${one ? '1 thread of an earlier session waits' : `${open.length} threads of earlier sessions wait`} in docs/trackers/ (passover-<name>.md): ${names}. If the request continues ${one ? 'it' : 'one'}, read its file and check the state it gives before your first change.

`;
};
if (source !== 'resume' && source !== 'compact') msg += passoverLine(git(cwd, ['rev-parse', '--show-toplevel']) || cwd);

// Tracker-hygiene overdue nudge (ISO date; due-today counts; local date to match `date +%F`).
// The due date is the greatest `next_sweep_due` in the frontmatter of the entries of the
// hygiene box (docs/boxes/codescout/hygiene, or the older docs/boxes/hygiene/hygiene); when no entry carries a valid date, the flat log's `next-sweep-due:` decides.
// Returns `{ due, last }`: `last` is the day of the newest sweep entry (the one that sets a due date), '' when unknown.
const readHygieneDue = (root) => {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  // A value as a hand edit may leave it: optional quotes, optional trailing `# comment`.
  const isoOf = (raw) => {
    const v = raw.replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2');
    return ISO.test(v) ? v : '';
  };
  let best = '';
  let last = '';
  // The skill makes the box at codescout/hygiene; a box made before that sits at hygiene/hygiene.
  for (const sub of [['codescout', 'hygiene'], ['hygiene', 'hygiene']]) {
    const boxDir = join(root, 'docs', 'boxes', ...sub);
    let entries = [];
    try {
      entries = readdirSync(boxDir);
    } catch {
      /* no box here */
    }
    for (const entry of entries) {
      if (!entry.endsWith('.md') || entry === 'readme.md') continue;
      try {
        const fm = readFileSync(join(boxDir, entry), 'utf8').replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/);
        const mm = fm && fm[1].match(/^next_sweep_due:[ \t]*(.+?)[ \t]*$/m);
        const d = mm ? isoOf(mm[1]) : '';
        if (d && d > best) best = d;
        if (d) {
          const sm = fm[1].match(/^status_since:[ \t]*(.+?)[ \t]*$/m) || fm[1].match(/^created:[ \t]*(.+?)[ \t]*$/m);
          const s = sm ? isoOf(sm[1]) : '';
          if (s > last) last = s;
        }
      } catch {
        /* one unreadable entry never hides the others */
      }
    }
  }
  if (best) return { due: best, last };
  try {
    const mm = readFileSync(join(root, 'docs', 'trackers', 'tracker-hygiene-log.md'), 'utf8').match(/^next-sweep-due:[ \t]*(.+?)[ \t]*$/m);
    return { due: mm ? isoOf(mm[1]) : '', last: '' };
  } catch {
    return { due: '', last: '' };
  }
};
// Stale collections (detector D16 of the tracker-hygiene skill): the sweep is due every 30 days, but
// a running collection can hold entries past its own `stale_after` long before that. The detector
// takes about 3 s, so a detached helper runs it at most once a day and stores its rows; a session
// start only reads that file. A sweep silences the line for D16_QUIET_DAYS: the entries it kept
// are known by then.
const D16_QUIET_DAYS = 7;
const D16_CACHE_MAX_AGE_DAYS = 7;
const D16_NAMES_SHOWN = 3;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const dayNumber = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);
const staleCollectionsLine = (root, today, last) => {
  // Only a repository that keeps boxes has anything to sweep. The cache lives in the state
  // directory, keyed by the repository root, so it never shows up in `git status` and every
  // folder of the repository reads the same file.
  if (inWorktree || !existsSync(join(root, 'docs', 'boxes'))) return '';
  const cacheDir = join(xdgStateDir(home), 'codescout', 'hygiene');
  const cacheFile = join(cacheDir, `${createHash('sha256').update(root).digest('hex').slice(0, 12)}.json`);
  let cache = null;
  try {
    cache = JSON.parse(readFileSync(cacheFile, 'utf8'));
  } catch {
    /* no cache yet: the helper below makes it */
  }
  if (!cache || cache.day !== today) {
    try {
      mkdirSync(cacheDir, { recursive: true });
      const helper = fileURLToPath(new URL('./d16-refresh.mjs', import.meta.url));
      const script = fileURLToPath(new URL('../skills/tracker-hygiene/d16_collections.py', import.meta.url));
      spawn(process.execPath, [helper, script, root, cacheFile], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref();
    } catch {
      /* best-effort: the nudge never breaks the hook */
    }
  }
  if (!cache || !ISO_DAY.test(cache.day || '') || !Array.isArray(cache.rows) || cache.rows.length === 0) return '';
  if (dayNumber(today) - dayNumber(cache.day) > D16_CACHE_MAX_AGE_DAYS) return '';
  if (last && dayNumber(today) - dayNumber(last) <= D16_QUIET_DAYS) return '';
  const names = cache.rows.slice(0, D16_NAMES_SHOWN).map((r) => r.address).filter(Boolean);
  const more = cache.rows.length - names.length;
  return `TRACKER HYGIENE: ${cache.rows.length} running collections hold entries past their stale_after (${names.join(', ')}${more > 0 ? `, and ${more} more` : ''}) — run /codescout-companion:tracker-hygiene

`;
};
{
  // The box sits at the repository root; a session may start in any folder below it.
  const root = git(cwd, ['rev-parse', '--show-toplevel']) || cwd;
  const { due, last } = readHygieneDue(root);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (due && due <= today) {
    // An overdue sweep runs D16 too, so this line says enough.
    msg += `TRACKER HYGIENE: sweep overdue (due ${due}) — run /codescout-companion:tracker-hygiene

`;
  } else {
    msg += staleCollectionsLine(root, today, last);
  }
}

// Auto-reindex config.
let autoIndex = true;
let hotView = true;
if (d.ROUTING_CONFIG && existsSync(d.ROUTING_CONFIG)) {
  try {
    const rc = JSON.parse(readFileSync(d.ROUTING_CONFIG, 'utf8'));
    if (rc.auto_index === false) autoIndex = false;
    if (rc.hot_view === false) hotView = false;
  } catch {
    /* keep defaults */
  }
}

const indexState = join(csProjectDir, 'index-state.json');

// Auto-reindex if HEAD moved since last index (background; unref'd).
if (autoIndex && !inWorktree && existsSync(indexState) && d.CS_BINARY) {
  let csBinOk = false;
  try {
    csBinOk = statSync(d.CS_BINARY).isFile();
  } catch {
    /* absent */
  }
  if (csBinOk) {
    let lastCommit = '';
    try {
      lastCommit = JSON.parse(readFileSync(indexState, 'utf8')).last_indexed_commit || '';
    } catch {
      /* none */
    }
    const headCommit = git(cwd, ['rev-parse', 'HEAD']);
    if (lastCommit && headCommit && lastCommit !== headCommit) {
      const behind = git(cwd, ['rev-list', '--count', `${lastCommit}..${headCommit}`]) || '?';
      try {
        spawn(d.CS_BINARY, ['index', '--project', cwd], { detached: true, stdio: 'ignore' }).unref();
      } catch {
        /* best-effort */
      }
      msg += `INDEX: Refreshing in background (${behind} commits behind HEAD) — search_by_description works now, results improve as index updates.

`;
    }
  }
} else if (autoIndex && !inWorktree && !existsSync(indexState)) {
  // A project that was never indexed: search_by_description returns nothing, and nothing else says why.
  msg += `INDEX: none. Run \`codescout index\` (about 2 min).

`;
}

// Hot view: a map of the boxes, the open entries counted by collection, and one instruction to search
// the boxes before the first change. The instruction carries a session to what is filed; entry lines did
// not (tests/acceptance/scratch-pointer/hotview.py, 54 runs: with a ruling's whole title in a list, 3 of 6
// sessions still changed the code against it; with the instruction 6 of 6 and 5 of 6 followed it and
// 12 of 12 read a box). Fails open; the module never throws. The binary comes from
// resolveCodescoutBinary, not d.CS_BINARY: CS_BINARY is the MCP *launch command*, which may be `bash`,
// `uvx` or `docker` (review I-1). Spec:
// docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md
//
// Built here and appended LAST. Claude Code cuts a payload of ~10 KB or more to a 2 KB preview, and
// whatever lies past the cut is lost, so the short, fixed blocks (connectivity, worktree, rules) go
// before it. hot-view.mjs caps the boxes and the collections it names.
let hotViewText = '';
// The root view (`codescout box --project <root> --json`) feeds the hot view and the scratch pointer's count of
// earlier sessions' entries: one call, asked on first use, and its answer handed to both.
let rootViewAnswer;
let rootViewAsked = false;
const rootViewOnce = (root, binary) => {
  if (!rootViewAsked) {
    rootViewAsked = true;
    rootViewAnswer = fetchRootView(root, binary, undefined, sessionId ? scratchChildEnv(process.env, sessionId, isCodexHost()) : undefined);
  }
  return rootViewAnswer;
};
// Not on `resume` and not on `compact`: both continue a session that already saw the block, and the
// model reads a box when it needs one.
if (hotView && source !== 'resume' && source !== 'compact') {
  const hvRoot = git(cwd, ['rev-parse', '--show-toplevel']);
  const hvBinary = resolveCodescoutBinary(cwd) || '';
  if (hvRoot) hotViewText = hotViewBlock({ root: hvRoot, binary: hvBinary, answer: hvBinary ? rootViewOnce(hvRoot, hvBinary) : undefined });
}

// Connectivity note. The mod (register.ts) pins the PIN tools unless block_reads is off, and the
// first routing file that can be read decides, as there; the select then names only deferred tools.
let routingText = null;
for (const f of ROUTING_FILES) {
  try { routingText = readFileSync(join(cwd, '.claude', f), 'utf8'); break; } catch { /* next file */ }
}
msg += isAgyHost()
  ? `codescout: Detected in config (${d.CS_SERVER_NAME}).
Call codescout tools via call_mcp_tool(ServerName="${d.CS_SERVER_NAME}", ToolName="<tool>", Arguments={...}).
If tools are unavailable, check your Antigravity MCP config.

`
  : isCodexHost()
    ? `codescout: Detected in config (${d.CS_SERVER_NAME}).
If tools are unavailable, the MCP server failed to connect (check \`codex mcp list\`).

`
    : `codescout: Detected in config (${d.CS_SERVER_NAME}).
If a codescout tool is not in your tool list, load it with ToolSearch: select:${sessionSelect(!blockReadsOffOf(routingText))} (others: mcp__codescout__<tool>).
If tools are unavailable, the MCP server failed to connect (check \`claude mcp list\`).

`;

// Worktree reminder (resumed inside a worktree) + ensure .codescout symlink.
if (inWorktree) {
  const wtRoot = git(cwd, ['rev-parse', '--show-toplevel']) || cwd;
  const mainGit = git(cwd, ['rev-parse', '--git-common-dir']);
  const mainRoot = mainGit ? dirname(mainGit) : '';
  if (mainRoot && mainRoot !== '.') {
    const ceDest = join(wtRoot, '.codescout');
    if (!existsSync(ceDest)) {
      try {
        mkdirSync(join(mainRoot, '.codescout'), { recursive: true });
        symlinkSync(join(mainRoot, '.codescout'), ceDest, 'junction');
      } catch {
        /* best-effort */
      }
    }
    // No `embeddings` link here: see the note in worktree-activate.mjs.
  }
  // A repository that tracks files under .codescout/ has a real directory in each worktree, so no link was made.
  let linked = false;
  try { linked = lstatSync(join(wtRoot, '.codescout')).isSymbolicLink(); } catch { /* no .codescout */ }
  const memoryHome = linked
    ? 'Memory writes go to the main checkout (.codescout is a link to it): commit them there.'
    : "Memory writes go to this worktree's own .codescout: commit them on this branch.";
  msg += `WORKTREE SESSION: You are inside a git worktree at: ${wtRoot}
→ Call workspace(action="activate", path="${wtRoot}") before using any codescout write tools.
→ ${memoryHome}

`;
}

// Scratch box pointer: every session gets the start text, and after a resume or a compaction the count of
// its open entries. Before it, when earlier sessions left
// open entries, an instruction to run `codescout box` (Result R: the fact alone moved 0 of 6 fresh sessions,
// the instruction 6 of 6). A short block, so it goes before the rules and the hot view stays last.
// Spec: docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md
if (sessionId) {
  const scratchRoot = git(cwd, ['rev-parse', '--show-toplevel']);
  const scratchBinary = resolveCodescoutBinary(cwd);
  const scratchCodex = isCodexHost();
  const earlierLine = scratchEarlierLine(
    scratchEarlierCount({ root: scratchRoot, binary: scratchBinary, sessionId, codex: scratchCodex, answer: scratchRoot && scratchBinary ? rootViewOnce(scratchRoot, scratchBinary) : undefined }),
  );
  if (earlierLine) msg += `${earlierLine}

`;
  const scratchText = scratchSessionText(
    scratchOpenCount({ root: scratchRoot, binary: scratchBinary, sessionId, codex: scratchCodex }),
    source,
    scratchCodex ? sessionId : undefined,
  );
  if (scratchText) msg += `${scratchText}

`;
}

// Iron Laws reminder.
msg += `CODESCOUT RULES:
• Source code: symbols (list + find), not whole-file read_file/Read
• Code edits: edit_code (LSP-aware; action=replace/insert/remove/rename), NOT edit_file/Edit for structural changes
• Shell commands: run_command, NOT Bash — output buffers save tokens
• Markdown: read_file returns the heading map (heading= for a section); edit_file edits by heading; trackers: codescout box or codescout call doc
• Never pipe unbounded run_command output — run bare, query @cmd_* buffer. No && or ; after a pipe

`;

// Last on purpose: see the note at the hot view above.
msg += hotViewText;

emit({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: msg } });
process.exit(0);
