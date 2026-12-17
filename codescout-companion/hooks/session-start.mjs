// SessionStart hook — inject codescout tool guidance into the main agent.
// Port of session-start.sh. No-op if codescout is not configured. Composes one
// additionalContext message from: project-bootstrap nudge (startup only),
// onboarding/memory hints, skills, tracker-hygiene nudge, auto-reindex (bg),
// hot view (collections that declare hot_cap),
// drift warnings (legacy sqlite; inert post-Qdrant), connectivity note,
// post-compact flush, worktree reminder + symlink, Iron Laws, tool guide.
// Also seeds/sweeps the codescout-active marker and writes cc_session_id.
import {
  existsSync, statSync, readFileSync, readdirSync,
  mkdirSync, writeFileSync, unlinkSync, symlinkSync, renameSync,
} from 'node:fs';
import { join, dirname, isAbsolute } from 'node:path';
import { homedir } from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { readInput, detectFor, git, stateHome as xdgStateDir, emit, isClaudeProcess, isCodexProcess, isCodexHost, isAgyHost, skillToolAbsentFromArgv, stampSlotIfStale, isSlotOfAnotherCodexThread, resolveCodescoutBinary } from './lib.mjs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { fetchRootView, hotViewBlock } from './hot-view.mjs';
import { scratchChildEnv, scratchDemoText, scratchEarlierCount, scratchEarlierLine, scratchSeed, scratchSeedDue, scratchSessionText, scratchState } from './scratch-pointer.mjs';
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

// Our own pid chain, capped at 10 hops: a corrupt or cyclic chain must not spin
// inside a SessionStart hook, which blocks the session from starting.
function ownAncestry() {
  const seen = new Set();
  let pid = process.pid;
  for (let hop = 0; hop < 10; hop++) {
    if (pid <= 1 || seen.has(pid)) break;
    seen.add(pid);
    // Stop at the NEAREST agent host, a Claude Code or a Codex process: our servers are its
    // children, and every ancestor above it belongs to a session that started ours from a
    // tool call. Without the Codex stop, a Codex thread under a Claude session walked through
    // to the Claude process and stamped that session's server with the thread id.
    // Why two signals identify a Claude process: `isClaudeProcess` in lib.mjs.
    // codescout:docs/issues/archive/2026-09-24-a-nested-claude-session-hijacks-its-ancestor-sessions-codescout-server.md
    // codescout:docs/issues/2026-11-09-shared-mcp-usage-misattributes-observation-work.md
    if (isClaudeProcess(pid) || isCodexProcess(pid)) break;
    const parent = parentOf(pid);
    if (parent === null) break;
    pid = parent;
  }
  return seen;
}

function parentOf(pid) {
  try {
    if (process.platform === 'linux') {
      // Field 4 of /proc/<pid>/stat. The comm field (2) may contain spaces and
      // parens, so split after the LAST ')' rather than on whitespace.
      const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
      const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      const ppid = Number.parseInt(rest[1], 10);
      return Number.isNaN(ppid) ? null : ppid;
    }
    const out = execFileSync('ps', ['-o', 'ppid=', '-p', String(pid)], {
      encoding: 'utf8',
      timeout: 2000,
    });
    const ppid = Number.parseInt(out.trim(), 10);
    return Number.isNaN(ppid) ? null : ppid;
  } catch {
    return null;
  }
}
// False only when our Claude's own command line proves this session has no `Skill` tool
// (launched with `--tools` that omits it). Everything else — no Claude process found,
// unreadable argv, a non-Linux host — answers true, so the skills block stays, as before.
function sessionMayHaveSkillTool() {
  try {
    if (process.platform !== 'linux') return true;
    const claudePid = [...ownAncestry()].pop();
    if (claudePid === undefined || !isClaudeProcess(claudePid)) return true;
    const argv = readFileSync(`/proc/${claudePid}/cmdline`, 'utf8').split('\0');
    return !skillToolAbsentFromArgv(argv);
  } catch {
    return true;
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
const BOOTSTRAP_SUPPRESSED_SOURCES = new Set(['compact', 'resume', 'clear']);
if (!inWorktree && !BOOTSTRAP_SUPPRESSED_SOURCES.has(source) && cwd) {
  msg += `PROJECT BOOTSTRAP: As your FIRST codescout action, call
workspace(action="activate", path="${cwd}") to
bootstrap this project — it prewarms LSP and auto-registers dependencies.

`;
}

// Onboarding check.
if (d.HAS_CS_ONBOARDING === 'false') {
  msg += `codescout: Project not yet onboarded.
Run run_command("codescout onboard") first — it prints the instructions to follow
to onboard the project.

`;
}

// Memory hint. Top-level topics by name; namespaced ones (research/…, infra/…) as a count per
// namespace, since memory(action="list") names them all. The subagent block keeps the full list:
// a subagent gets it in place of that call.
if (d.HAS_CS_MEMORIES === 'true') {
  const names = (d.CS_MEMORY_NAMES || '').trim().split(/\s+/).filter(Boolean);
  const nested = {};
  for (const n of names) {
    if (n.includes('/')) nested[n.split('/')[0]] = (nested[n.split('/')[0]] || 0) + 1;
  }
  const more = Object.entries(nested).map(([ns, c]) => `${ns}/ ${c}`).join(', ');
  msg += `codescout MEMORIES: ${names.filter((n) => !n.includes('/')).join(' ')}${more ? ` (+ ${more}; memory(action="list") names them)` : ''}
→ Read relevant memories before exploring code (memory(action="read", topic=<name>))

`;
}

// Skills. Advice to call Skill(...) is noise in a session that has no Skill tool: Codex and agy
// have none, and list their skills themselves.
if (!isAgyHost() && !isCodexHost() && sessionMayHaveSkillTool()) {
  msg += `SKILLS AVAILABLE:
- Reconnaissance — Skill('codescout-companion:reconnaissance'). Recommended before subagent dispatch or shape-changing edits.

`;
}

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

// recon-loaded marker (feeds buddy [recon] badge).
if (sessionId && cwd) {
  try {
    mkdirSync(join(cwd, '.buddy', sessionId), { recursive: true });
    writeFileSync(join(cwd, '.buddy', sessionId, 'recon-loaded'), '');
  } catch {
    /* best-effort */
  }
}

// Auto-reindex config.
let autoIndex = true;
let driftWarnings = true;
let hotView = true;
if (d.ROUTING_CONFIG && existsSync(d.ROUTING_CONFIG)) {
  try {
    const rc = JSON.parse(readFileSync(d.ROUTING_CONFIG, 'utf8'));
    if (rc.auto_index === false) autoIndex = false;
    if (rc.drift_warnings === false) driftWarnings = false;
    if (rc.hot_view === false) hotView = false;
  } catch {
    /* keep defaults */
  }
}

const indexState = join(csProjectDir, 'index-state.json');
const dbPath = join(csProjectDir, 'embeddings.db');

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

// Drift warnings (legacy sqlite-vec surface; inert post-Qdrant — embeddings.db no longer exists).
if (driftWarnings && existsSync(dbPath)) {
  let driftEnabled = false;
  try {
    driftEnabled = readFileSync(d.CS_CONFIG_FILE, 'utf8').includes('drift_detection_enabled = true');
  } catch {
    /* absent */
  }
  if (driftEnabled) {
    let driftFiles = [];
    try {
      const { DatabaseSync } = await import('node:sqlite');
      const db = new DatabaseSync(dbPath, { readOnly: true });
      const rows = db
        .prepare('SELECT file_path, max_drift FROM drift_report WHERE max_drift > 0.1 ORDER BY max_drift DESC LIMIT 10')
        .all();
      db.close();
      driftFiles = rows.map((r) => `${r.file_path} (drift: ${Number(r.max_drift).toFixed(2)})`);
    } catch {
      driftFiles = [];
    }
    if (driftFiles.length) {
      msg += `DRIFT WARNING: These files changed significantly since last index:
${driftFiles.map((f) => `  ${f}`).join('\n')}
`;
      if (driftFiles.some((f) => f.startsWith('src/tools/'))) {
        msg += `→ Check if docs/ still matches the tools described.
`;
      }
      if (driftFiles.some((f) => f.startsWith('src/'))) {
        msg += `→ Check if CLAUDE.md and README.md still match these changes.
`;
      }
      let memNames = '';
      try {
        memNames = readdirSync(d.CS_MEMORIES_DIR).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)).join(' ');
      } catch {
        /* none */
      }
      if (memNames) {
        msg += `→ Memories may need updating: ${memNames}

`;
      }
    }
  }
}

// Hot view: live entries of lifecycle collections that declare hot_cap, rendered by
// `codescout hot-view`. Not on resume (the transcript already holds the last view).
// Fails open; the module never throws. The binary comes from resolveCodescoutBinary, not
// d.CS_BINARY: CS_BINARY is the MCP *launch command*, which may be `bash`, `uvx` or `docker`
// (review I-1). Spec:
// docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md
//
// Built here, appended LAST, and capped at MAX_BYTES (hot-view.mjs). Claude Code cuts a payload
// of ~10 KB or more to a 2 KB preview, so the view may not push the payload over that line, and
// whatever follows it would be lost. The short, fixed blocks (connectivity, worktree, rules) go
// before it.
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
// Not on `resume` and not on `compact`: both continue a session that already saw the view. After a
// compact the view is byte-identical to the one at session start (measured 2026-12-03: 6,390 of the
// 8,811 bytes of the payload), and the model reads a box when it needs one.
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
  msg += `WORKTREE SESSION: You are inside a git worktree at: ${wtRoot}
→ Call workspace(action="activate", path="${wtRoot}") before using any codescout write tools.
→ Memory writes go directly to the main project via symlink and can be committed there.

`;
}

// Scratch box pointer: a session with no box of its own gets one, whatever its source: the hook files a
// `plan` entry and shows the commands with their output. A session that has its box gets the teaching text,
// and after a resume or a compaction the count of its open entries. Before it, when earlier sessions left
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
  const scratch = scratchState({ root: scratchRoot, binary: scratchBinary, sessionId, codex: scratchCodex });
  // A failed seed (an old binary refuses `--kind plan`, a timeout) gives the prose text.
  const scratchSeeded = scratchSeedDue(scratch)
    ? scratchSeed({ root: scratchRoot, binary: scratchBinary, sessionId, codex: scratchCodex })
    : null;
  const scratchText = scratchSeeded ? scratchDemoText(scratchSeeded) : scratchSessionText(scratch?.open ?? null, source);
  if (scratchText) msg += `${scratchText}

`;
}

// Iron Laws reminder.
msg += `CODESCOUT RULES (compression-resilient reminder):
• Source code: symbols (list + find), not whole-file read_file/Read
• Code edits: edit_code (LSP-aware; action=replace/insert/remove/rename), NOT edit_file/Edit for structural changes
• Shell commands: run_command, NOT Bash — output buffers save tokens
• Markdown: read_file returns the heading map (heading= for a section); edit_file edits by heading — managed trackers go through doc
• Never pipe unbounded run_command output — run bare, query @cmd_* buffer. No && or ; after a pipe

`;

// The context miner (agents/context-miner.md): a Haiku agent that returns a cited brief. One short block, after
// the rules so it cannot push them out of the 2 KB preview, and before the hot view, which must stay last.
// Claude Code only: the agent and the hook branch that feeds it are not built for Codex or agy.
if (!isAgyHost() && !isCodexHost()) {
  msg += `CONTEXT MINER (Haiku): a cited brief from this project's memories, boxes, docs and code.
Run: Agent(subagent_type="codescout-companion:context-miner", prompt="Depth: fast|deep. Question: <q>. For: <use>.")
Returns: Answer, Evidence (quotes), Known, Not searched.

`;
}

// Last on purpose: see the note at the hot view above.
msg += hotViewText;

emit({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: msg } });
process.exit(0);
