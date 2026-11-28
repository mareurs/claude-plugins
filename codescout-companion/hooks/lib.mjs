// codescout-companion/hooks/lib.mjs
// Shared helpers for the codescout-companion Node hooks. Node-only (no bash/jq),
// so hooks run on Windows and under GitHub Copilot without Git Bash.
//
// FAIL-OPEN CONTRACT: hooks must exit 0 even on error. Intended denials go
// through the JSON `permissionDecision` field (honored by Claude Code AND
// Copilot). A non-zero exit is never used to deny — on Copilot CLI a non-zero
// PreToolUse exit is itself a deny, so a crash would block the user's tool.
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, statSync, unlinkSync, renameSync, accessSync, realpathSync, constants } from 'node:fs';
import { join, isAbsolute, dirname, delimiter, resolve as resolvePath } from 'node:path';
import { homedir, tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { detect } from './detect.mjs';

// True when the module at `metaUrl` (pass import.meta.url) is the script this process was started
// with, false when another script imported it. A guard module uses it to run its standalone
// stdin-to-stdout tail only when started directly.
export function isMain(metaUrl) {
  try {
    return pathToFileURL(realpathSync(process.argv[1])).href === metaUrl;
  } catch {
    return false;
  }
}

// Read the hook event JSON from stdin. Returns null on empty/parse error.
// Read the hook event JSON from stdin. Returns null on empty/parse error.
// The result is memoized: stdin can be read once, and one process may hold several guards
// (pre-tool-guard.mjs runs the Bash guards in the same process), each of which calls this.
let cachedInput;
export function readInput() {
  if (cachedInput !== undefined) return cachedInput;
  try {
    const raw = readFileSync(0, 'utf8'); // fd 0 = stdin
    cachedInput = raw ? JSON.parse(raw) : null;
  } catch {
    cachedInput = null;
  }
  return cachedInput;
}

export function emit(obj) {
  process.stdout.write(JSON.stringify(obj));
}

// PreToolUse hard block with a reason.
export function denyPreToolUse(reason) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  });
}

// PreToolUse advisory context injection (the call still proceeds).
export function contextPreToolUse(context) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      additionalContext: context,
    },
  });
}

// PostToolUse advisory context injection. The call has already run, so this can
// reason about the RESULT — the one thing a PreToolUse hook structurally cannot
// see. There is no permissionDecision at this event: it informs, it cannot gate.
export function contextPostToolUse(context) {
  emit({
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: context,
    },
  });
}

// --- Redirect circuit breaker: shared state key -------------------------
//
// pre-tool-guard's whole contract is "don't use X, use codescout Y instead".
// That contract is VOID the moment Y is unreachable: an MCP disconnect removes
// every codescout tool from the tool list while leaving the guard armed, so the
// deny reason names tools that cannot be called and the session loses every
// route to a shell at once — including the ones needed to diagnose it.
// See docs/issues/archive/2026-08-26-companion-blocks-bash-after-codescout-disconnect.md.
//
// Detection is by PROOF OF LIFE, not by polling the server: cs-liveness.mjs
// (PostToolUse on the codescout tool names) clears the counter whenever any
// codescout tool answers. An error payload still counts — what is measured is
// whether the tool surface is REACHABLE, not whether the call succeeded.
// Consecutive denies with no codescout answer in between are the evidence that
// the redirect is going nowhere.
//
// Returns null when there is no session id, which DISABLES the breaker. That is
// deliberate: a cwd-keyed counter would be shared by two concurrent sessions in
// the same repo, so one session's denies would stand down the other's guard.
export function breakerFile(sessionId) {
  if (!sessionId) return null;
  const key = createHash('sha256').update(String(sessionId)).digest('hex').slice(0, 12);
  return join(tmpdir(), `cs-redirect-${key}`);
}


// Run codescout detection for a cwd, resolving home/config-dir from env
// (cross-platform: HOME on POSIX, USERPROFILE/os.homedir() on Windows).
//
// CS_COMPANION_HOST_ARMED is set by a non-Claude host bridge (harnesses/opencode) after
// IT has independently proven codescout is present in that session: opencode registers
// MCP under `mcp.servers` in opencode.json, which detect.mjs never reads. Without this
// signal a machine that runs opencode and has no Claude config would fail the guard's own
// gate on every call, and the whole port would silently do nothing — the no-op class this
// plugin keeps getting bitten by. The bridge is trusted for that one bit only: it forces
// presence, never the block_reads opt-out, and the redirect circuit breaker
// (breakerFile() / cs-liveness.mjs) still stands the guard down if the tools its redirect
// names never actually answer.
export function detectFor(cwd) {
  const home = process.env.HOME || process.env.USERPROFILE || homedir();
  try {
    const d = detect(cwd || process.cwd(), home, process.env.CLAUDE_CONFIG_DIR || null);
    if (process.env.CS_COMPANION_HOST_ARMED === '1' && d.HAS_CODESCOUT !== 'true') {
      // Presence only. BLOCK_READS stays whatever detect.mjs computed from the project's
      // .claude/codescout-companion.json — it is resolved independently of detection, so a
      // `block_reads: false` opt-out still holds under a host bridge.
      return { ...d, HAS_CODESCOUT: 'true' };
    }
    return d;
  } catch {
    // Fail-open: any detection error → behave as if codescout is absent so the
    // hook exits 0 without denying. A crash must never block the user's tool
    // (on Copilot CLI a non-zero PreToolUse exit is itself a deny). Every hook
    // gates on HAS_CODESCOUT/BLOCK_READS before doing anything else.
    return { HAS_CODESCOUT: 'false', BLOCK_READS: 'false' };
  }
}

// Run a codescout command that prints one JSON object. Returns the parsed object, or null on
// any failure: no binary, a timeout, a non-zero exit, output that is not JSON. A caller that
// needs the answer to decide something treats null as "not known" and falls back, because a
// hook never fails the session.
export function codescoutJson(binary, args, timeoutMs = 3000) {
  if (!binary) return null;
  try {
    const r = spawnSync(binary, args, { encoding: 'utf8', timeout: timeoutMs, stdio: ['ignore', 'pipe', 'ignore'] });
    if (r.status !== 0 || typeof r.stdout !== 'string') return null;
    return JSON.parse(r.stdout);
  } catch {
    return null;
  }
}

// True when the repository at `root` has a bugs box that codescout shows. codescout answers
// `box --project <root> bugs --json` with `shown: true` for one. Before `codescout box migrate`
// a repository on the old layout gets `{"done":false,...}` instead, which is false here.
export function hasBugsBox(root, binary, timeoutMs = 3000) {
  if (!root) return false;
  return codescoutJson(binary, ['box', '--project', root, 'bugs', '--json'], timeoutMs)?.shown === true;
}

// Locate the codescout binary. A hook process often has a narrower PATH than the
// user's shell (e.g. `~/.cargo/bin` is absent), so a bare `execFileSync('codescout')`
// silently fails. Order: PATH dirs, detect().CS_BINARY, ~/.cargo/bin, <cwd>/target/release.
// Returns an absolute path, or null when none is executable.
export function resolveCodescoutBinary(cwd) {
  const exe = process.platform === 'win32' ? 'codescout.exe' : 'codescout';
  const executable = (p) => {
    try {
      accessSync(p, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  };
  for (const dir of (process.env.PATH || '').split(delimiter)) {
    if (!dir) continue;
    const p = join(dir, exe);
    if (executable(p)) return p;
  }
  const home = process.env.HOME || process.env.USERPROFILE || homedir();
  const root = cwd || process.cwd();
  let detected = '';
  try {
    detected = detect(root, home, process.env.CLAUDE_CONFIG_DIR || null).CS_BINARY || '';
  } catch {
    /* fall through to fixed fallbacks */
  }
  for (const cand of [detected, join(home, '.cargo', 'bin', 'codescout'), join(root, 'target', 'release', 'codescout')]) {
    if (cand && executable(cand)) return cand;
  }
  return null;
}

// Resolve a session cwd UP to the nearest enclosing project root.
//
// A cwd is not a project root. Hooks that build state paths as `join(cwd, …)`
// plant that state in whatever subdirectory the session happened to start in —
// observed live as `codescout/docs/issues/.codescout/constitution-seen/<sid>.json`
// and a sibling stray `.buddy/<sid>/`, while the same session's canonical
// directories at the repo root were also being written. One session, state split
// across two places.
//
// This is the Node twin of buddy_paths.resolve_project_root; the two MUST agree,
// because they resolve the same event["cwd"] for the same session and a
// disagreement puts one plugin's markers where the other cannot see them.
// Markers, nearest ancestor wins: `.git` (a FILE in a linked worktree, so
// existsSync, not a directory test) or `.codescout/project.toml`. Falls back to
// the starting directory when neither is found — so a non-repo cwd behaves
// exactly as before.
//
// docs/issues/archive/2026-08-31-buddy-session-dir-treats-cwd-as-project-root.md
export function resolveProjectRoot(cwd) {
  let dir;
  try {
    dir = resolvePath(cwd || process.cwd());
  } catch {
    return cwd || process.cwd();
  }
  for (;;) {
    try {
      if (existsSync(join(dir, '.git'))) return dir;
      if (existsSync(join(dir, '.codescout', 'project.toml'))) return dir;
    } catch {
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) break; // filesystem root
    dir = parent;
  }
  try {
    return resolvePath(cwd || process.cwd());
  } catch {
    return cwd || process.cwd();
  }
}

// `git -C <cwd> <args...>` → trimmed stdout, or null on error / non-zero exit.
export function git(cwd, args) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// One-shot, session-scoped skill pointer. Returns the hint the first time for <topic> this
// session (touching a marker), and null otherwise: no session, already shown. Marker at
// <cwd>/.buddy/<sessionId>/hint-emitted-<topic>, as in skill-hints.sh.
export function skillHintText(cwd, sessionId, topic, hint) {
  if (!sessionId || !cwd) return null;
  const markerDir = join(resolveProjectRoot(cwd), '.buddy', sessionId);
  const marker = join(markerDir, `hint-emitted-${topic}`);
  if (existsSync(marker)) return null;
  try {
    mkdirSync(markerDir, { recursive: true });
    writeFileSync(marker, '');
  } catch {
    /* best-effort */
  }
  return hint;
}

// Emits skillHintText as PreToolUse context, or {} when there is nothing to say.
// PreToolUse only: Claude Code rejects hook output without hookEventName, and
// both callers (pre-task-hint, pre-edit-hint) are PreToolUse hooks.
export function emitSkillHint(cwd, sessionId, topic, hint) {
  const text = skillHintText(cwd, sessionId, topic, hint);
  if (text === null) {
    emit({});
    return;
  }
  contextPreToolUse(text);
}

// --- Guide-hints ledger path: mirrors codescout's own resolution --------
//
// codescout's src/tools/guide_ledger.rs persists the get_guide auto-inject
// ledger at <state_dir>/codescout/guide_hints/<sanitize(session_id)>.json.
// Both sides MUST agree on this path, or a snapshot/restore hook silently
// operates on the wrong file. `sanitizeSessionId` mirrors guide_ledger.rs's
// `sanitize()` char-for-char: anything outside [A-Za-z0-9_-] becomes '_'.
export function sanitizeSessionId(sessionId) {
  return String(sessionId).replace(/[^A-Za-z0-9_-]/g, '_');
}

// XDG basedir spec: a relative XDG_STATE_HOME must be treated as unset —
// mirrors src/util/fs.rs's state_dir_from() (see session-start.mjs's
// identical rendezvous-dir resolution), so both sides agree on which
// directory they mean rather than silently looking in different places.
export function stateHome(home) {
  const xdgStateHome = process.env.XDG_STATE_HOME;
  return xdgStateHome && isAbsolute(xdgStateHome) ? xdgStateHome : join(home, '.local', 'state');
}

export function guideLedgerPath(sessionId, home) {
  if (!sessionId) return null;
  return join(stateHome(home), 'codescout', 'guide_hints', `${sanitizeSessionId(sessionId)}.json`);
}

// True when this session has at least one PER-AGENT ledger beside the parent's —
// `<session>_<agent>.json`, the codescout server's sanitize() of the principal
// "<session>/<agent>" ('/' -> '_', exactly as sanitizeSessionId maps it). Such a
// file exists only once the server has served one of this session's subagents as
// its OWN principal (principal-stamp.mjs + a principal-aware server), and then no
// subagent's marks reach the parent's file at all.
// codescout:docs/adrs/2026-09-14-a-subagent-is-a-principal.md
// Session-wide rather than per-agent on purpose: a subagent that never calls
// codescout gets no file of its own, and keying on that alone let the restore
// strip the parent's marks for exactly that subagent.
export function sessionHasPrincipalLedgers(ledgerPath, sessionId) {
  if (!ledgerPath || !sessionId) return false;
  const prefix = `${sanitizeSessionId(sessionId)}_`;
  try {
    return readdirSync(dirname(ledgerPath)).some((n) => n.startsWith(prefix) && n.endsWith('.json'));
  } catch {
    return false;
  }
}

// --- Live in-session guide re-arm ----------------------------------------
//
// The snapshot/restore bracket below only edits the ON-DISK ledger file, which
// codescout:src/tools/guide_ledger.rs's own doc comment confirms the ALREADY
// RUNNING server never re-reads (in-memory state is authoritative for the
// process's life). So that bracket fixes only the NEXT reconnect — it is
// inert for the live session, which is exactly where a fresh (non-`fork`)
// subagent can be silently starved of a guide the parent already received.
// codescout:docs/issues/archive/2026-08-31-subagents-receive-guides-their-parent-already-holds.md
//
// These helpers instead write a one-shot request file the running server
// polls on its very next request (`CodeScoutServer::poll_guide_rearm`,
// alongside `poll_rendezvous`), reaching the live ledger. One file per
// `(server_pid, agent_id)` — not a shared per-pid slot — for the same reason
// the snapshot files above are keyed by both ids: concurrent dispatches must
// not clobber each other's request.
function stateHomeDir(home) {
  const xdgStateHome = process.env.XDG_STATE_HOME;
  return xdgStateHome && isAbsolute(xdgStateHome) ? xdgStateHome : join(home, '.local', 'state');
}

export function serversDir(home) {
  return join(stateHomeDir(home), 'codescout', 'servers');
}

export function guideRearmDir(home) {
  return join(stateHomeDir(home), 'codescout', 'guide_rearm');
}

export function guideRearmFile(dir, pid, agentId) {
  return join(dir, `${pid}-${shortHash(agentId)}.json`);
}

// Which server pid(s), among the ones this machine has published rendezvous
// slots for, belong to OUR OWN process tree — i.e. were spawned by the same
// Claude Code session this hook is running for. Mirrors
// `refreshLivenessStamp`'s own ppid-in-ancestry match, which is the
// established way this codebase already answers "which running server is
// mine" without a dispatch-time identity the MCP protocol does not carry.
export function resolveOwnServerPids(rvDir) {
  const pids = [];
  if (!existsSync(rvDir)) return pids;
  const ancestry = ownAncestry();
  for (const name of readdirSync(rvDir)) {
    if (!name.endsWith('.json')) continue;
    const pid = Number.parseInt(name.slice(0, -5), 10);
    if (Number.isNaN(pid)) continue;
    try {
      const e = JSON.parse(readFileSync(join(rvDir, name), 'utf8'));
      if (ancestry.has(e.ppid)) pids.push(pid);
    } catch {
      /* skip unreadable, unparseable, or concurrently-removed slots */
    }
  }
  return pids;
}

// --- Agent-dispatch guide-ledger snapshot: shared state key -------------
//
// A subagent shares its parent's Claude Code session_id (no separate MCP
// identity exists for it), so the guide_hints ledger above is one keyspace
// for both. A subagent's own first get_guide-triggering tool call marks a
// topic delivered FOR THE WHOLE SESSION, silently starving the parent of
// guidance the server believes it already handed over.
// codescout:docs/issues/archive/2026-08-26-subagent-guide-fetch-starves-parent.md
//
// SCOPE, measured 2026-08-27: the bracket these helpers serve does NOT undo
// that starvation within the session it runs in. codescout loads the ledger
// once, at server construction, and the in-memory map is authoritative for the
// process's life — `persist` is deliberately not read-modify-write — so a hook's
// file edit is invisible to the running server. The bracket's real benefit is
// the NEXT server: a reconnect loads the file, and a cleaned one starts without
// the subagent's marks. Everything below is correct file-state engineering for
// that narrower purpose.
// docs/issues/archive/2026-08-27-guide-ledger-bracket-is-inert-within-its-own-session.md
//
// Keyed by BOTH session_id and agent_id: concurrent subagent dispatches
// share one session_id, so session_id alone (like breakerFile above) would
// let siblings clobber each other's snapshot.
//
// agent_id, NOT tool_use_id. The bracket runs SubagentStart -> SubagentStop,
// which is the AGENT lifecycle; tool_use_id belongs to the TOOL lifecycle
// (PreToolUse/PostToolUse:Agent) and is absent from both agent events. The
// two lifecycles share no identifier at all, and they are not the same
// interval: measured 2026-08-27, PostToolUse:Agent fires in the SAME
// MILLISECOND as SubagentStart, ~17s before the subagent finishes, because
// Agent dispatch is asynchronous and the tool call returns at launch.
// docs/issues/archive/2026-08-27-agent-guide-restore-fires-at-launch-not-completion.md
//
// The session hash and the agent hash are SEPARATE segments, rather than one
// hash of "session:agent" as shipped in 1.19.0, because restore has to consult
// its live SIBLINGS and a single combined hash cannot be globbed by session.
// docs/issues/archive/2026-08-27-concurrent-subagent-restores-discard-parent-guide-marks.md
const SNAP_PREFIX = 'cs-guide-snapshot-';

// Debris from a crashed session: the only deleter is a SubagentStop that may
// never have fired, so nothing else ever collects these.
const SNAP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function shortHash(s) {
  return createHash('sha256').update(String(s)).digest('hex').slice(0, 16);
}

export function agentGuideSnapshotPrefix(sessionId) {
  if (!sessionId) return null;
  return `${SNAP_PREFIX}${shortHash(sessionId)}-`;
}

export function agentGuideSnapshotFile(sessionId, agentId) {
  if (!sessionId || !agentId) return null;
  return join(tmpdir(), `${agentGuideSnapshotPrefix(sessionId)}${shortHash(agentId)}`);
}

// --- Snapshot payload ----------------------------------------------------
//
// A snapshot records the ledger's KEY SET at SubagentStart, not the ledger's
// bytes. Restore is SUBTRACTIVE — it removes the keys that appeared during
// this agent's lifetime — so it never writes a stamp back, and every
// surviving topic keeps the parent's real delivery time. (The 1.19.0 restore
// overwrote the whole file, rewinding every stamp to snapshot time, which is
// the input to codescout's idle-expiry.)
//
// `done` marks a snapshot whose agent has already stopped. It is retained
// rather than deleted while any sibling is still live, because "key K existed
// when agent X started" stays true forever and a later-finishing sibling
// still needs to consult it.
export function encodeGuideSnapshot(keys, done = false) {
  return JSON.stringify({ v: 1, keys: [...new Set(keys)].sort(), done: !!done });
}

// Tolerates every shape a snapshot file has ever had, so a mid-session plugin
// upgrade degrades to a slightly stale key set rather than to a crash:
//   {v:1,keys:[…],done:bool}   current
//   "__ABSENT__"               1.19.0 sentinel for "no ledger at dispatch"
//   {"topic":"<stamp>", …}     1.19.0 raw ledger bytes
//   ["topic", …]               codescout's own legacy ledger shape
// Returns null only when the text is none of them.
export function decodeGuideSnapshot(text) {
  const raw = String(text ?? '');
  if (raw === '__ABSENT__') return { keys: [], done: false };
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return { keys: parsed.map(String), done: false };
    if (parsed && typeof parsed === 'object') {
      if (Array.isArray(parsed.keys)) return { keys: parsed.keys.map(String), done: !!parsed.done };
      return { keys: Object.keys(parsed), done: false };
    }
  } catch {
    /* fall through */
  }
  return null;
}

// The ledger's own on-disk shapes, mirroring guide_ledger.rs's `LedgerFile`:
// a JSON object of topic -> RFC3339 stamp, or the legacy bare array. An
// unparseable file yields no keys — which is what read_entries() does too.
export function guideLedgerKeys(text) {
  try {
    const parsed = JSON.parse(String(text ?? ''));
    if (Array.isArray(parsed)) return parsed.map(String);
    if (parsed && typeof parsed === 'object') return Object.keys(parsed);
  } catch {
    /* an empty ledger, same as guide_ledger.rs's read_entries */
  }
  return [];
}

// Every snapshot for this session except `selfPath`. Best-effort in every
// direction: an unreadable or unparseable sibling contributes nothing rather
// than aborting the restore, since losing one sibling's evidence costs a
// re-injected guide while aborting costs the whole undo.
export function listSiblingGuideSnapshots(sessionId, selfPath, now = Date.now()) {
  const prefix = agentGuideSnapshotPrefix(sessionId);
  if (!prefix) return [];
  const dir = tmpdir();
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const out = [];
  for (const name of names) {
    if (!name.startsWith(prefix)) continue;
    const path = join(dir, name);
    if (path === selfPath) continue;
    try {
      if (now - statSync(path).mtimeMs > SNAP_MAX_AGE_MS) {
        unlinkSync(path);
        continue;
      }
      const snap = decodeGuideSnapshot(readFileSync(path, 'utf8'));
      if (snap) out.push({ path, ...snap });
    } catch {
      /* best-effort */
    }
  }
  return out;
}

// Marker for the mis-wiring diagnostic below. Exported so the hook tests can
// assert on it rather than on prose that a later edit would silently reword.
export const MISWIRED_MARKER = 'cs-guide-bracket-miswired';

// The agent-lifecycle bracket — agent-guide-snapshot.mjs on SubagentStart,
// agent-guide-restore.mjs on SubagentStop — is keyed by agent_id. Tool-lifecycle
// payloads (PreToolUse/PostToolUse with matcher Agent) carry tool_use_id and NO
// agent_id, so a hook wired to the wrong event has nothing to key on.
//
// This is the structural gate for exactly that mis-wiring, and it exists because
// the previous wiring was wrong for a week and nothing could tell. Restore was on
// PostToolUse:Agent, which fires in the same millisecond as SubagentStart — ~17s
// before the subagent finishes, since Agent dispatch is async and the tool call
// returns at launch. Its only observable was an absent snapshot file, which is
// ALSO what correct, already-completed operation looks like: one reading, six
// causes. A green test suite sat on top of it the whole time.
//
// So: refuse to guess, and say so on stderr. Still fail-open — a hook that
// blocked a dispatch over its own misconfiguration would be a worse bug than the
// one it guards.
// docs/issues/archive/2026-08-27-agent-guide-restore-fires-at-launch-not-completion.md
export function agentIdOrComplain(input, hookName) {
  const agentId = input.agent_id || '';
  if (!agentId) {
    process.stderr.write(
      `${MISWIRED_MARKER}: ${hookName} received hook_event_name=` +
        `${input.hook_event_name || '?'} with no agent_id. It must be wired to an ` +
        `agent lifecycle event (SubagentStart / SubagentStop), not a tool event. ` +
        `Doing nothing.\n`
    );
  }
  return agentId;
}

// ── Rendezvous liveness stamp ────────────────────────────────────────────────
//
// INSTRUMENTATION ONLY. Nothing in codescout gates on this yet, deliberately.
//
// The server's `/clear`-detection gate latches open on the first SessionStart
// stamp and never closes, so a companion that goes quiet mid-process leaves a
// conversation change invisible. The obvious remedy — expire the gate when
// `hook_at` gets old — was refuted by measurement: the companion stamps ONLY on
// SessionStart, so `hook_at` records "when did this conversation last start or
// resume", not "is the hook still answering". Measured 2026-08-27 across four
// healthy stamped slots, `hook_at` predated its own server's start by 5.9-10.0
// hours in every case (an `/mcp` reconnect inherits the predecessor's stamp), so
// no threshold on it can separate a dead hook from a long conversation.
//
// This creates the missing quantity and gates nothing on it. After it has been
// deployed a while, `hook_at` age becomes time-since-last-proof-of-life, and the
// frequency question ("does a hook ever actually go quiet?") becomes answerable
// with data instead of argument.
//
// codescout:docs/issues/2026-08-19-rendezvous-gate-latches-open-when-the-hook-goes-quiet.md
const LIVENESS_THROTTLE_MS = 60_000;

/// Refresh `hook_at` on rendezvous slots owned by our own process ancestry.
///
/// Two invariants make this a no-op for behaviour, and both are load-bearing:
///
/// 1. **Never opens the gate.** A slot with `hook_at: null` is skipped. The
///    server reads any non-null `hook_at` as "a companion is present"
///    (`Rendezvous::poll` sets `active = true` on it), so stamping an unstamped
///    slot would flip a session from the blunt-clear path to the surgical one —
///    a real behaviour change. Measured 2026-08-27: 3 of 7 live slots were
///    unstamped, so that is not a hypothetical population. Opening the gate
///    stays SessionStart's job.
/// 2. **Never writes `session`.** Doing so would make a `/clear` visible without
///    a SessionStart, which would FIX the latch bug rather than measure it —
///    out of scope until the frequency data says it is worth the change.
///
/// Throttled to one write per minute per slot: the server's `poll()` skips
/// read+parse on an unchanged mtime, so an unthrottled stamp would turn a
/// metadata-only check into a parse on every tool call. A repeated stamp of the
/// same session is already silent server-side
/// (`poll_ignores_a_stamp_repeating_the_session_we_already_have`), which is what
/// makes the extra writes safe.
export function refreshLivenessStamp(sessionId, now = Date.now()) {
  try {
    const home = process.env.HOME || process.env.USERPROFILE || homedir();
    const xdgStateHome = process.env.XDG_STATE_HOME;
    const stateHome = xdgStateHome && isAbsolute(xdgStateHome)
      ? xdgStateHome
      : join(home, '.local', 'state');
    const rvDir = join(stateHome, 'codescout', 'servers');
    if (!existsSync(rvDir)) return;
    const ancestry = ownAncestry();
    for (const name of readdirSync(rvDir)) {
      if (!name.endsWith('.json')) continue;
      const f = join(rvDir, name);
      try {
        const e = JSON.parse(readFileSync(f, 'utf8'));
        if (!ancestry.has(e.ppid)) continue;
        if (!e.hook_at) continue;            // invariant 1 — never open the gate
        const age = now - Date.parse(e.hook_at);
        if (age >= 0 && age < LIVENESS_THROTTLE_MS) continue;
        if (isSlotOfAnotherCodexThread(e, sessionId, ancestry)) continue;
        e.hook_at = new Date(now).toISOString();
        // Atomic: stage beside the target, then rename. A bare write let the
        // server's poll land mid-write and read truncated JSON.
        const tmp = `${f}.tmp`;
        writeFileSync(tmp, JSON.stringify(e));
        renameSync(tmp, f);
      } catch {
        /* skip unreadable, unparseable, or concurrently-removed slots */
      }
    }
  } catch {
    /* best-effort — never let the rendezvous break a hook */
  }
}

// Our own pid chain, capped at 10 hops: a corrupt or cyclic chain must not spin
// inside a hook. Mirrors session-start.mjs's copy; kept separate so the
// load-bearing SessionStart path is untouched by this instrumentation.
//
// The walk ENDS at the nearest agent host, a Claude Code or a Codex process. That process
// spawned our servers, so they are all its children. Every ancestor above it belongs to
// another session, one that started ours from inside a tool call (`claude -p` via
// run_command/Bash, or a Codex thread started the same way). Matching those stamped that
// session's server with our id. The Codex stop matters in the other direction too: a hook
// run by a Codex thread under a Claude session used to walk THROUGH the `codex` process to
// the Claude one and stamp that Claude session's server with the thread id.
// codescout:docs/issues/archive/2026-09-24-a-nested-claude-session-hijacks-its-ancestor-sessions-codescout-server.md
// codescout:docs/issues/2026-11-09-shared-mcp-usage-misattributes-observation-work.md
export function ownAncestry() {
  const seen = new Set();
  let pid = process.pid;
  for (let hop = 0; hop < 10; hop++) {
    if (pid <= 1 || seen.has(pid)) break;
    seen.add(pid);
    if (isClaudeProcess(pid) || isCodexProcess(pid)) break;
    const parent = parentOf(pid);
    if (parent === null) break;
    pid = parent;
  }
  return seen;
}

// Is `pid` a Claude Code process? Two signals, because each covers the other's gap:
// - a registry row, `$CLAUDE_CONFIG_DIR/sessions/<pid>.json`. Claude Code writes
//   one for interactive and `claude -p` sessions alike, on any platform. But it
//   is written at startup, racing the hooks: measured once, 65 ms before the
//   SessionStart stamp.
// - comm `claude`, which is set at exec, so it wins that race. It is Linux-only,
//   though, and only true of the native binary (an npm install runs as `node`).
// Residual: a stale row, left by a Claude that died without cleanup, whose pid
// was reused by a process in our chain, ends the walk early. That leaves our own
// server unstamped, the pre-rendezvous state. The row's `procStart` equals
// /proc/<pid>/stat field 22 (verified 2026-09-24), which could discriminate it.
export function isClaudeProcess(pid) {
  const home = process.env.HOME || process.env.USERPROFILE || homedir();
  const configDir = process.env.CLAUDE_CONFIG_DIR || join(home, '.claude');
  if (existsSync(join(configDir, 'sessions', `${pid}.json`))) return true;
  if (process.platform !== 'linux') return false;
  try {
    return readFileSync(`/proc/${pid}/comm`, 'utf8').trim() === 'claude';
  } catch {
    return false;
  }
}
// Is `pid` a Codex process? One signal: comm `codex`, set at exec. Measured 2026-11-12 for
// both `codex exec` and the app-server daemon's release binary (the helper `codex-code-mode`
// has a different comm and does not match). Linux-only, like the comm signal of
// `isClaudeProcess`; elsewhere it answers false, which keeps the walk's old behaviour there.
// codescout:docs/issues/2026-11-09-shared-mcp-usage-misattributes-observation-work.md
export function isCodexProcess(pid) {
  if (process.platform !== 'linux') return false;
  try {
    return readFileSync(`/proc/${pid}/comm`, 'utf8').trim() === 'codex';
  } catch {
    return false;
  }
}

// The profile directory of the host that runs this hook: CODEX_HOME (default ~/.codex) under
// Codex, CLAUDE_CONFIG_DIR (default ~/.claude) otherwise. A plugin setting is a marker file here:
// the file's presence is the non-default state (`<plugin>-<feature>` opts in, `<plugin>-<feature>-off`
// opts out of a default-on feature); a valued setting is one trimmed line. Convention: memory
// `conventions`, entry `plugin-settings-are-env-vars-…` in the bugs box.
export function profileDir(env = process.env) {
  if (isCodexHost()) return env.CODEX_HOME || join(homedir(), '.codex');
  return env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude');
}

// Does the marker file `name` exist in the profile directory? False on any error (fail open).
export function markerSet(name, env = process.env) {
  try {
    return existsSync(join(profileDir(env), name));
  } catch {
    return false;
  }
}


// Is this hook run by a Codex session? The nearest agent host above us decides: ownAncestry()
// stops at the first Claude Code or Codex process, so a Codex thread started from a Claude
// session reads as Codex and the other way round. False when no host is found (a bare shell, a
// test), which keeps the Claude Code wording, the default of every hook text. Hook texts that
// name a Claude Code tool (Skill, ToolSearch) or command (/mcp, `claude mcp list`) branch on it:
// a Codex session has none of them.
export function isCodexHost() {
  const host = [...ownAncestry()].pop();
  return host !== undefined && isCodexProcess(host);
}

// Does a Claude Code command line prove the session has NO `Skill` tool?
// `--tools <tools...>` sets the built-in tool list: comma- or space-separated names,
// "" for none, "default" for the default set (`claude --help`). A session started with
// a list that omits Skill cannot call it, so advice to call it only wastes a turn.
// Answers true only on that proof; no flag, an unreadable value or anything else
// answers false, so the caller keeps its old behaviour. `--disallowedTools` is NOT
// read: that it removes the tool from the model's list rather than only denying the
// call has not been checked.
export function skillToolAbsentFromArgv(argv) {
  let names = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    let values;
    if (a.startsWith('--tools=')) {
      values = [a.slice('--tools='.length)];
    } else if (a === '--tools') {
      values = [];
      while (i + 1 < argv.length && !argv[i + 1].startsWith('-')) values.push(argv[++i]);
      if (values.length === 0) continue; // a flag with no value says nothing
    } else {
      continue;
    }
    names = values.flatMap((v) => v.split(',')).map((s) => s.trim()).filter((s) => s !== '');
  }
  return names !== null && !names.includes('Skill') && !names.includes('default');
}

// Stamp one rendezvous slot with a SessionStart's session id and source, unless
// it already carries them. Returns whether it wrote. Shared by session-start.mjs's
// scan and by rendezvous-late-stamp.mjs, so a slot stamped late obeys the same
// rules as one stamped on time.
export function stampSlotIfStale(f, e, sessionId, source, stampedAt) {
  // Already current: rewriting would bump mtime and cost the server a parse on
  // its next call for no change. The SOURCE is part of "current": a compaction
  // keeps the session id, and codescout's post_compact gate needs to see that
  // the last SessionStart was one.
  // codescout:docs/issues/archive/2026-08-31-post-compact-clears-the-ledger-with-no-compaction-check.md
  if (e.session === sessionId && e.hook_at && (!source || e.hook_source === source)) return false;
  e.session = sessionId;
  e.hook_at = stampedAt;
  if (source) {
    e.hook_source = source;
    e.hook_source_at = stampedAt;
  }
  // Atomic write: stage to a sibling tmp file in the SAME directory, then rename
  // over the target — rename is only atomic within one filesystem. A bare
  // writeFileSync let a poll on the server side land mid-write and see truncated
  // JSON (see poll() in src/tools/rendezvous.rs, which now tolerates that too,
  // but the torn write itself is fixed here, at the source).
  const tmp = `${f}.tmp`;
  writeFileSync(tmp, JSON.stringify(e));
  renameSync(tmp, f);
  return true;
}

// Under a Codex host, is the slot `e` another thread's server? One `codex` process is the
// parent of EVERY thread's server, in every project, so the ppid-in-ancestry match selects all
// of them; stamping them all rekeyed each server's ledger to a conversation that is not its
// own (15 live slots with one session, measured 2026-11-26). A slot with a session of its own
// that is not `sessionId` belongs to a sibling thread. An empty slot is still ours to stamp.
// Claude Code has no such sibling: its servers are children of one Claude process each.
// codescout:docs/boxes/quality/bugs/2026-11-26-codex-threads-re-send-the-bootstrap-guide-repeatedly-in-one.md
export function isSlotOfAnotherCodexThread(e, sessionId, ancestry) {
  const host = [...ancestry].pop();
  return (
    host !== undefined &&
    isCodexProcess(host) &&
    typeof e.session === 'string' &&
    e.session !== '' &&
    e.session !== sessionId
  );
}


export function parentOf(pid) {
  try {
    if (process.platform === 'linux') {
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


// Normalize host-specific names and input keys at the hook boundary. Claude
// Code uses PascalCase tools and snake_case paths; Copilot/VS Code use
// lower-case tools and camelCase paths.
// OpenCode names its built-in tools in bare lower case. Measured against the installed
// opencode 2.1.3 binary: v2 RENAMED three of them — `shell` (was `bash`), `patch` (was
// `apply_patch`), `subagent` (was `task`) — and a rename notice is compiled into the
// binary, so both spellings of `shell` and `patch` map. `task`/`subagent` is not mapped:
// no guard has a branch for subagent dispatch. Without these rows an OpenCode call falls through
// unmatched, the guards below compare against 'Read'/'Bash'/… and see nothing, and the
// redirect silently never fires: the silent-no-op class this plugin keeps hitting.
export function normalizedToolName(input) {
  const name = input && input.tool_name;
  if (name === 'read_file' || name === 'readFile' || name === 'read') return 'Read';
  if (name === 'search' || name === 'search_codebase' || name === 'grep') return 'Grep';
  if (name === 'find_files' || name === 'glob') return 'Glob';
  if (name === 'run_in_terminal' || name === 'run_command' || name === 'terminal' || name === 'bash' || name === 'shell') return 'Bash';
  if (name === 'replace_string_in_file' || name === 'replace_file_content' || name === 'edit' || name === 'apply_patch' || name === 'patch') return 'Edit';
  if (name === 'create_file' || name === 'write_file' || name === 'write') return 'Write';
  return name || '';
}

export function inputPath(input) {
  const toolInput = (input && input.tool_input) || {};
  return toolInput.path || toolInput.file_path || toolInput.filePath || toolInput.uri || '';
}


export function isCodescoutTool(input, toolNames) {
  const toolName = (input && input.tool_name) || '';
  return toolNames.some((name) =>
    toolName === name ||
    toolName.endsWith(`__${name}`) ||
    toolName === `codescout_${name}` ||
    toolName === `codescout/${name}`,
  );
}

export function isWriteOperation(input) {
  const nativeTool = normalizedToolName(input);
  return nativeTool === 'Edit' ||
    nativeTool === 'Write' ||
    isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file']);
}
