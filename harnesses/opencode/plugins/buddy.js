// buddy for OpenCode — the host bridge (server part).
//
// buddy's behaviour lives in four Claude Code hooks (buddy/hooks/hooks.json), all routed
// through one launcher, buddy/hooks/run.mjs <event>, which resolves a Python interpreter
// and runs scripts/hook_entry.py. This plugin runs THAT launcher from OpenCode's plugin
// callbacks and translates the answers. Nothing about buddy's mood, memory or summon
// logic is reimplemented here.
//
//   Claude Code event                 OpenCode channel (2.1.3)
//   ───────────────────────────────── ─────────────────────────────────────────────────────
//   SessionStart (startup)            session.hook("context"), first request of a top-level
//                                     session; its text is cached and re-pushed each request
//   SessionStart (compact)            session.hook("compaction") runs it; its text replaces
//                                     the cached text for the NEXT turn only. A skill body in
//                                     it stays for the later turns too (skillBodies)
//   UserPromptSubmit                  session.hook("context"): the latest USER message of a
//                                     top-level session, once per message id
//   PostToolUse                       tool.hook("execute.after"): signals. The agent does not
//                                     wait for it, as in Claude Code and Codex ("async": true)
//   SessionEnd                        none — OpenCode has no session-end hook. The by-ppid
//                                     entry it would remove is GC'd at the next SessionStart
//
// SESSION IDENTITY. buddy keys state on `.buddy/<session_id>/`; the OpenCode session id is
// passed as session_id, so the TUI part (tui/buddy/) and the /buddy-* commands find the
// same directory. One `opencode serve` hosts every session, so run.mjs's BUDDY_HOOK_PPID is
// the service pid for all of them, and the by-ppid index and the `.buddy/.current_session_id`
// pointer name whichever session prompted last. The commands the model runs (/buddy-dismiss,
// /buddy-focus, /buddy-remember, the summon fallback) therefore resolve through
// $OPENCODE_SESSION_ID first: OpenCode's shell tool sets it to the calling session's id, and
// buddy's resolver (scripts/state.py session_id_from_env) takes it when `.buddy/<it>/` exists.
//
// SUBAGENTS. Claude Code fires no buddy hook for a subagent's start, and buddy's state is
// per main session, so child sessions (a parentID) are skipped by the context hook. Their
// tool calls still reach PostToolUse, under the family ROOT's session id with the
// child's own id as agent_id: what Claude Code sends for a subagent's tool call, whose
// session_id is its parent's.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { runProcess, resolveRuntime, resolveDir, ccInput, lastUserMessage, codescoutBareTool, sessionFamily } from '../lib/host.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..', '..');
export const BUDDY_ROOT = join(REPO, 'buddy');
export const LAUNCHER = join(BUDDY_ROOT, 'hooks', 'run.mjs');
const LABEL = 'buddy';
// SessionStart can run memory consolidation nudges and a migration; give it more room than
// a per-tool hook, which SessionStart(compact) waits for.
const TIMEOUTS = { 'session-start': 15000, 'user-prompt-submit': 8000, 'post-tool-use': 5000 };

// --- tool names -------------------------------------------------------------------------
// buddy reads Claude Code's tool names: Edit/Write/NotebookEdit stamp last_edit_ts, Bash is
// parsed for commits and test runs, and so is mcp__codescout__run_command. OpenCode's own
// spellings (measured for sdd.js/codescout-companion.js) map onto those.
const NATIVE = {
  shell: 'Bash',
  bash: 'Bash',
  edit: 'Edit',
  multiedit: 'Edit',
  patch: 'Edit',
  apply_patch: 'Edit',
  write: 'Write',
  read: 'Read',
  grep: 'Grep',
  glob: 'Glob',
  list: 'LS',
  task: 'Task',
  subagent: 'Task', // v2's name for `task` (lib.mjs normalizedToolName)
  skill: 'Skill',
  webfetch: 'WebFetch',
  websearch: 'WebSearch',
  todowrite: 'TodoWrite',
};
// Codescout tools: the rule codescout-companion.js applies (lib/host.mjs codescoutBareTool),
// so the two bridges never disagree about whether a call is codescout's.
export function ccToolName(tool) {
  const t = String(tool || '');
  const cs = codescoutBareTool(t);
  if (cs) return `mcp__codescout__${cs}`;
  return NATIVE[t.toLowerCase()] ?? t;
}

// The text of a finished tool call. The model reads `result.content` (measured, see
// codescout-companion.js); `result.output` is structured (a file object for `read`).
export function resultText(event) {
  const r = event?.result;
  const parts = Array.isArray(r?.content) ? r.content.filter((p) => p?.type === 'text').map((p) => p.text) : [];
  if (parts.length) return parts.join('\n').slice(0, 20000);
  if (typeof r?.output === 'string') return r.output.slice(0, 20000);
  return '';
}

export function errorText(event) {
  if (event?.status !== 'error' && !event?.error) return '';
  const e = event.error;
  if (!e) return 'error';
  if (typeof e === 'string') return e;
  return String(e.message ?? e.data?.message ?? JSON.stringify(e)).slice(0, 2000);
}

// Claude Code hands a hook an MCP tool's answer as structured data, and buddy reads it that
// way (`read_tool_result` in buddy/scripts/hook_helpers.py): "ok", "error" and "exit_code" tell a
// failed call. OpenCode gives the answer as text, so a codescout
// answer that is a JSON object is passed parsed. Only the FIRST text part is parsed: another
// bridge may already have appended its own advisory to result.content.
export function toolResponse(event, toolName = ccToolName(event?.tool)) {
  const text = resultText(event);
  if (!String(toolName).startsWith('mcp__codescout__')) return text;
  const r = event?.result;
  const first = Array.isArray(r?.content) ? r.content.find((p) => p?.type === 'text')?.text : r?.output;
  if (typeof first === 'string' && first.length <= 1 << 20 && first.trimStart().startsWith('{')) {
    try {
      const v = JSON.parse(first);
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch {
      /* not JSON: pass the text */
    }
  }
  return text;
}

export function postToolPayload(event, dir) {
  const out = {
    hook_event_name: 'PostToolUse',
    session_id: String(event?.sessionID || ''),
    cwd: dir,
    tool_name: ccToolName(event?.tool),
    tool_input: ccInput(event?.input),
  };
  // Claude Code names the skill in `skill`; OpenCode in `id` (2.6.7), before that in `name`.
  if (out.tool_name === 'Skill') out.tool_input.skill ??= out.tool_input.id ?? out.tool_input.name;
  // Claude Code sends `tool_response`; buddy's test-run parser reads `tool_output` (text).
  out.tool_response = toolResponse(event, out.tool_name);
  out.tool_output = resultText(event);
  const err = errorText(event);
  if (err) out.tool_error = err;
  return out;
}

// --- reading buddy's answers ------------------------------------------------------------
// SessionStart / UserPromptSubmit: Claude Code injects a hook's plain stdout as context,
// and a JSON object's hookSpecificOutput.additionalContext the same way. buddy prints
// plain lines (nudges, the summon payload pointer), so both shapes are accepted.
export function contextText(stdout) {
  const text = String(stdout || '').trim();
  if (!text) return '';
  if (text.startsWith('{')) {
    try {
      const j = JSON.parse(text);
      const c = j?.hookSpecificOutput?.additionalContext ?? j?.additionalContext;
      if (typeof c === 'string') return c.trim();
    } catch {
      /* plain text that happens to start with a brace */
    }
  }
  return text;
}

// The skill bodies of a SessionStart(compact) text: from the first `## <skill>` line to the last `---`
// that render_reload_block (buddy/scripts/reload.py) writes. OpenCode drops a loaded skill at a
// compaction (measured on 2.6.7). '' when the text holds none: a body too large to send is a file that
// the agent reads, and that read stays in the session.
export function skillBodies(text) {
  const m = /<!-- buddy:reloaded [^\n]*-->[\s\S]*?\n(## [\w-]+\n[\s\S]*\n---)(?=\s*(?:<!-- buddy:dismissed-on-compact |$))/.exec(String(text || ''));
  return m ? `Skills loaded earlier in this session:\n\n${m[1]}` : '';
}

// buddy's text names Claude Code's spellings. Rewrite the two the model must act on:
// codescout tools are `codescout_<tool>` here, and buddy's commands are installed dashed
// (`/buddy-summon`), because a ':' is not allowed in a Windows filename — the same rule
// sdd.js follows for /sdd-approve.
export function rehostBuddy(text) {
  return String(text || '')
    .replace(/\bmcp__codescout__([a-z_]+)/g, 'codescout_$1')
    .replace(/(^|[\s`'"(])\/buddy:([a-z][a-z-]*)/g, '$1/buddy-$2');
}

// The `prompt` UserPromptSubmit carries. On Claude Code it is what the user typed, e.g.
// `/buddy:summon testing`. OpenCode sends a command's EXPANDED template as the user message
// instead; install.sh makes `/buddy:summon $ARGUMENTS` the first line of /buddy-summon's
// template, so for a summon the typed line is the message's first line. Measured on 2.1.3:
// passing the whole message made summon_bootstrap.parse_argument read "testing\n\nYou are
// resolving…" as the argument, decline it as ambiguous, and leave the model to do every
// load step by hand (the slow fallback). Other prompts pass through whole.
export function hookPrompt(text) {
  const t = String(text || '').trim();
  if (t.startsWith('/buddy:summon')) return t.split(/\r?\n/, 1)[0].trim();
  return t;
}

// --- running the launcher ---------------------------------------------------------------
export function runBuddyHook(event, payload, { runtime = resolveRuntime(), launcher = LAUNCHER } = {}) {
  if (!existsSync(launcher)) return Promise.resolve(null);
  const xdg = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
  const profile = resolve(process.env.OPENCODE_CONFIG_DIR || join(xdg, 'opencode'));
  return runProcess(runtime, [launcher, event], {
    input: JSON.stringify(payload),
    cwd: payload.cwd,
    env: { ...process.env, BUDDY_HOOK_PROFILE_DIR: profile },
    timeoutMs: TIMEOUTS[event] ?? 5000,
    label: LABEL,
  });
}

// --- the bridge -------------------------------------------------------------------------
// All state is per bridge instance: one long-lived `opencode serve` hosts many projects.
// At most this many SessionStart texts are kept (see bannerFor), as prompts is capped at 500.
export const BANNER_CAP = 500;
export function buildBuddyBridge(dir, { getSession = async () => ({}), run = runBuddyHook, bannerCap = BANNER_CAP } = {}) {
  // Both Maps hold PROMISES, stored before the first await. Two context events of one session
  // can overlap (a side request beside the main step); with the text stored only after the
  // await, both saw an empty slot and both ran the hook, so prompt_count was counted twice
  // and the summon bootstrap ran twice.
  const banners = new Map(); // session id → Promise<SessionStart(startup) text> ('' = nothing to say)
  const prompts = new Map(); // user message id → Promise<UserPromptSubmit text>
  // Session ids whose banner text was dropped to stay under bannerCap (see bannerFor).
  const retired = new Set();
  const EMPTY = Promise.resolve('');
  // session id → {text: Promise<SessionStart(compact) text>, turn}. `turn` is the user message
  // id of the turn after the compaction (null: none; undefined: not seen yet; OVER: past). Dropped with
  // the session's banner slot. See onCompaction.
  const compacted = new Map();
  const OVER = Symbol('over');
  // Tool hooks that still run. The agent does not wait for them; a compaction does.
  const running = new Set();
  // parentID | null | undefined (lookup failed). A failure is not remembered: one transient
  // error used to make a subagent top-level for the life of the service.
  const family = sessionFamily(getSession);

  const hook = (event, payload) => run(event, { cwd: dir, ...payload });
  // A hook's answer as context text; never rejects, so a cached promise cannot poison a slot.
  const textOf = (p) =>
    Promise.resolve()
      .then(p)
      .then((res) => rehostBuddy(contextText(res?.stdout)), () => '');

  const sessionStart = (sid, source) => textOf(() => hook('session-start', { hook_event_name: 'SessionStart', source, session_id: sid }));

  // A session's banner slot, most recently used last; `start` makes the text of a session not
  // seen before. Synchronous, so it keeps the has/set rule above. Only the newest bannerCap
  // texts are kept: one service hosts every session for as long as it runs, and a text can be
  // several KB. An evicted session's id moves to `retired`, and when that session comes back
  // it gets no banner. It is NOT sent SessionStart again: buddy resets a session's signals on
  // every SessionStart, resume included. The ids are capped too (100 × bannerCap).
  const bannerFor = (sid, start = () => sessionStart(sid, 'startup')) => {
    let p = banners.get(sid);
    if (p) banners.delete(sid); // set again below, as the most recently used
    else p = retired.has(sid) ? EMPTY : start();
    banners.set(sid, p);
    if (banners.size > bannerCap) {
      const old = banners.keys().next().value;
      banners.delete(old);
      compacted.delete(old);
      retired.add(old);
      if (retired.size > bannerCap * 100) retired.delete(retired.values().next().value);
    }
    return p;
  };

  // The ids a tool hook carries. Claude Code gives a subagent's tool call its PARENT's
  // session_id (and the subagent's own id as agent_id), and buddy keeps state, mood, the
  // codescout log per main session. OpenCode gives the child's id, which
  // used to grow a `.buddy/<child>/` per subagent that nothing GCs (no SessionEnd here) while
  // the main session never saw the work. A failed lookup keeps the id it has.
  async function toolIds(event) {
    const sid = String(event?.sessionID || '');
    if (!sid) return { session_id: '' };
    const top = await family.root(sid);
    return top && top !== sid ? { session_id: top, agent_id: sid } : { session_id: sid };
  }

  const pushSystem = (event, text) => {
    if (!text) return;
    try {
      event.system.push({ type: 'text', text });
    } catch {
      /* fail open */
    }
  };

  return {
    async onContext(event) {
      const sid = String(event?.sessionID || '');
      if (!sid) return;
      // A child session gets nothing, as on Claude Code. An UNKNOWN parent (lookup failed)
      // is treated as top-level for this request: buddy guards nothing, so the failure
      // direction is "on". The next request asks again.
      if (await family.parent(sid)) return;

      // Each has()/set() pair below runs with no await between them (see the Maps above).
      // SessionStart finishes before UserPromptSubmit starts, as on Claude Code.
      let banner = await bannerFor(sid);

      const msg = lastUserMessage(event?.messages);
      // The turn after a compaction gets SessionStart(compact)'s text in place of the banner.
      // That turn is the user message the first request after the compaction carries; a side
      // request of the same turn carries the same one. A new user message ends it: the banner
      // comes back, with the skill bodies of that text.
      const c = compacted.get(sid);
      if (c) {
        const turn = msg ? msg.id : null;
        if (c.turn === undefined) c.turn = turn;
        if (c.turn === turn) banner = await c.text;
        else {
          c.turn = OVER;
          banner = [banner, skillBodies(await c.text)].filter(Boolean).join('\n\n');
        }
      }
      let prompt;
      if (msg) {
        if (!prompts.has(msg.id)) {
          prompts.set(
            msg.id,
            textOf(() => hook('user-prompt-submit', { hook_event_name: 'UserPromptSubmit', prompt: hookPrompt(msg.text), session_id: sid })),
          );
          if (prompts.size > 500) prompts.delete(prompts.keys().next().value);
        }
        prompt = prompts.get(msg.id);
      }

      pushSystem(event, banner);
      if (prompt) pushSystem(event, await prompt);
    },

    async onCompaction(event) {
      const sid = String(event?.sessionID || '');
      if (!sid || (await family.parent(sid))) return;
      // Claude Code's SessionStart(source=compact): buddy releases summoned specialists and
      // prints a reload block and a release notice. Both speak to ONE turn ("Your FIRST
      // user-facing line of this turn MUST be …", "Begin this turn by telling the user …"),
      // and Claude Code shows them once, after the summary. So the text goes to the requests
      // of the next turn only (onContext). It is not pushed onto this request either: this
      // is the summary request, and its turn is the summary. Kept as the banner, the text was
      // pushed on every later request, and the model repeated the arrival and release lines
      // at the start of every turn.
      // It reads what the tool hooks recorded (a skill loaded just before), so they end first.
      const text = Promise.allSettled([...running]).then(() => sessionStart(sid, 'compact'));
      compacted.set(sid, { text, turn: undefined });
      // A session first seen here (the service restarted, then /compact) must not run
      // SessionStart(startup) after the compaction: Claude Code never sends startup after it.
      bannerFor(sid, () => EMPTY);
      await text; // the release is written before the next turn reads state
    },

    // Returns at once: the hook only counts and records, and took 0.15 s of every tool call (2.6.7).
    // The payload is read before that, because OpenCode and the other bridges go on with the event.
    onToolAfter(event) {
      const payload = postToolPayload(event, dir);
      const done = toolIds(event)
        .then((ids) => hook('post-tool-use', { ...payload, ...ids }))
        .catch(() => {})
        .finally(() => running.delete(done));
      running.add(done);
    },
    /** Resolves when the tool hooks that run now have ended. */
    settled: () => Promise.allSettled([...running]),
  };
}

export async function Buddy(ctx) {
  const c = ctx || {};
  const dir = resolveDir(c);
  const b = buildBuddyBridge(dir, { getSession: (sessionID) => c.session.get({ sessionID }) });
  const reg = async (where, name, fn) => {
    try {
      const group = c[where];
      if (typeof group?.hook !== 'function') throw new Error(`ctx.${where}.hook missing`);
      await group.hook(name, fn);
    } catch (e) {
      process.stderr.write(`buddy: could not register ${where}.${name} — ${e?.message || e}\n`);
    }
  };
  await reg('session', 'context', b.onContext);
  await reg('session', 'compaction', b.onCompaction);
  await reg('tool', 'execute.after', b.onToolAfter);
}

export default { id: 'buddy', setup: Buddy };
