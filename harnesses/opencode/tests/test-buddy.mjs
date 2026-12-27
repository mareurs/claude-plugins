// buddy OpenCode bridge — unit + integration tests. Run: node harnesses/opencode/tests/test-buddy.mjs
//
// Unit cases drive buildBuddyBridge with a fake launcher and pin the translation. The
// integration cases run the REAL launcher (buddy/hooks/run.mjs → Python) in a throwaway
// project with HOME and BUDDY_HOME pointed at a temp dir, so they prove the payload shape
// buddy actually reads — a renamed field there is the silent-no-op this suite exists for.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import DEF, {
  buildBuddyBridge,
  ccToolName,
  contextText,
  hookPrompt,
  postToolPayload,
  rehostBuddy,
  skillBodies,
  LAUNCHER,
} from '../plugins/buddy.js';
import { codescoutBareTool, runProcess, sessionFamily } from '../lib/host.mjs';

let pass = 0;
const ok = async (name, fn) => {
  try {
    await fn();
    pass++;
    console.log(`  PASS: ${name}`);
  } catch (e) {
    process.exitCode = 1;
    console.log(`  FAIL: ${name}\n        ${String(e?.message || e).split('\n').join('\n        ')}`);
  }
};

// A fake launcher: records every call, answers from a table keyed by event name.
function fakeRun(answers = {}) {
  const calls = [];
  const run = async (event, payload) => {
    calls.push({ event, payload });
    const a = answers[event];
    return typeof a === 'function' ? a(payload) : a ?? { code: 0, stdout: '', stderr: '' };
  };
  return { run, calls };
}
const ctxEvent = (sid, messages) => ({ sessionID: sid, messages, system: [] });
const userMsg = (id, text) => ({ id, role: 'user', content: [{ type: 'text', text }] });

await ok('default export matches the v2 loader union {id, setup}', () => {
  assert.equal(DEF.id, 'buddy');
  assert.equal(typeof DEF.setup, 'function');
});

await ok('the launcher the bridge spawns exists', () => {
  assert.ok(existsSync(LAUNCHER), LAUNCHER);
});

await ok('ccToolName maps OpenCode tool names onto the Claude Code names buddy reads', () => {
  assert.equal(ccToolName('shell'), 'Bash');
  assert.equal(ccToolName('bash'), 'Bash');
  assert.equal(ccToolName('edit'), 'Edit');
  assert.equal(ccToolName('patch'), 'Edit');
  assert.equal(ccToolName('write'), 'Write');
  assert.equal(ccToolName('codescout_read_file'), 'mcp__codescout__read_file');
  assert.equal(ccToolName('codescout.symbols'), 'mcp__codescout__symbols');
  assert.equal(ccToolName('mcp__codescout__grep'), 'mcp__codescout__grep');
  assert.equal(ccToolName('something_else'), 'something_else');
});

await ok('ccToolName agrees with codescout-companion on every codescout spelling', () => {
  // The two bridges must classify a call the same way: one saw codescout where the other
  // saw an unknown tool (mcp_codescout_x unmapped, codescout__x → mcp__codescout___x).
  for (const t of ['codescout_symbols', 'mcp_codescout_symbols', 'mcp.codescout.symbols', 'codescout/symbols', 'mcp__codescout__symbols', 'codescout__symbols']) {
    assert.equal(codescoutBareTool(t), 'symbols', t);
    assert.equal(ccToolName(t), 'mcp__codescout__symbols', t);
  }
  assert.equal(ccToolName('codescouthood_symbols'), 'codescouthood_symbols');
  assert.equal(ccToolName('subagent'), 'Task', "v2's name for task");
});

await ok('postToolPayload: a codescout JSON answer reaches buddy as an object (output_id, project_root)', () => {
  const body = { output_id: '@cmd_ab12', stdout: 'x' };
  const ev = {
    sessionID: 's1',
    tool: 'codescout_run_command',
    input: { command: 'cargo test' },
    result: { content: [{ type: 'text', text: JSON.stringify(body) }, { type: 'text', text: '[cs-hint] from another bridge' }] },
  };
  const p = postToolPayload(ev, '/x');
  assert.deepEqual(p.tool_response, body, "only the first text part is the tool's answer");
  assert.match(p.tool_output, /from another bridge/, 'tool_output stays the whole text');
  const plain = postToolPayload({ ...ev, result: { content: [{ type: 'text', text: 'not json' }] } }, '/x');
  assert.equal(plain.tool_response, 'not json');
  const native = postToolPayload({ sessionID: 's1', tool: 'read', input: {}, result: { content: [{ type: 'text', text: '{"a":1}' }] } }, '/x');
  assert.equal(native.tool_response, '{"a":1}', "a native tool's answer stays text");
});

await ok('postToolPayload: snake_case args, result text from content, error text', () => {
  const p = postToolPayload(
    {
      sessionID: 's1',
      tool: 'edit',
      input: { filePath: '/x/a.py', oldString: 'a', newString: 'b' },
      result: { content: [{ type: 'text', text: 'done' }], output: { not: 'a string' } },
    },
    '/x',
  );
  assert.equal(p.hook_event_name, 'PostToolUse');
  assert.equal(p.session_id, 's1');
  assert.equal(p.cwd, '/x');
  assert.equal(p.tool_name, 'Edit');
  assert.equal(p.tool_input.file_path, '/x/a.py');
  assert.equal(p.tool_input.new_string, 'b');
  assert.equal(p.tool_output, 'done');
  assert.equal(p.tool_response, 'done');
  assert.equal(p.tool_error, undefined);
  const e = postToolPayload({ sessionID: 's1', tool: 'shell', status: 'error', error: { message: 'boom' } }, '/x');
  assert.equal(e.tool_error, 'boom');
});

await ok('contextText accepts plain stdout and a JSON additionalContext', () => {
  assert.equal(contextText('  → memory: nudge\n'), '→ memory: nudge');
  assert.equal(contextText(JSON.stringify({ hookSpecificOutput: { additionalContext: 'ctx' } })), 'ctx');
  assert.equal(contextText('{not json'), '{not json');
  assert.equal(contextText(''), '');
});

await ok('rehostBuddy rewrites codescout tool names and /buddy: commands, not markers', () => {
  assert.equal(rehostBuddy('use mcp__codescout__read_file'), 'use codescout_read_file');
  assert.equal(rehostBuddy('run /buddy:summon debug'), 'run /buddy-summon debug');
  assert.equal(rehostBuddy('<!-- buddy:summon-payload x -->'), '<!-- buddy:summon-payload x -->');
});

await ok('hookPrompt hands a summon only its typed first line', () => {
  assert.equal(hookPrompt('/buddy:summon testing\n\nYou are resolving a summon request.'), '/buddy:summon testing');
  assert.equal(hookPrompt('  fix the bug\nplease  '), 'fix the bug\nplease');
});

await ok('sessionFamily: answers are cached, failures (thrown or an SDK {error}) are asked again', async () => {
  const seen = [];
  const answers = { a: [new Error('down'), { error: { name: 'NotFound' } }, { data: { parentID: 'p' } }], p: [{ data: { parentID: null } }] };
  const fam = sessionFamily(async (id) => {
    seen.push(id);
    const a = answers[id].shift();
    if (a instanceof Error) throw a;
    return a;
  });
  assert.equal(await fam.parent('a'), undefined, 'a throw is unknown');
  assert.equal(await fam.parent('a'), undefined, 'an SDK {error} result is unknown, not "top-level"');
  assert.equal(await fam.parent('a'), 'p');
  assert.equal(await fam.parent('a'), 'p');
  assert.equal(await fam.root('a'), 'p');
  assert.deepEqual(seen, ['a', 'a', 'a', 'p'], 'failures retried, answers cached');
  let n = 0;
  const fam2 = sessionFamily(async () => {
    n++;
    await new Promise((r) => setTimeout(r, 10));
    return { parentID: null };
  });
  await Promise.all([fam2.parent('s'), fam2.parent('s'), fam2.root('s')]);
  assert.equal(n, 1, 'concurrent lookups of one id share one request');
});

await ok('sessionFamily: a lookup that never settles times out, is not cached, and blocks nobody', async () => {
  // One getSession that never answered used to stay in the cache as a pending promise, so
  // every later lookup of that session (every buddy and sdd hook for it) waited forever.
  let n = 0;
  const fam = sessionFamily(
    (id) => {
      n++;
      return n === 1 ? new Promise(() => {}) : Promise.resolve({ data: { parentID: id === 'a' ? 'p' : null } });
    },
    { timeoutMs: 50 },
  );
  const t0 = Date.now();
  const [x, y] = await Promise.all([fam.parent('a'), fam.parent('a')]);
  assert.deepEqual([x, y], [undefined, undefined], 'a stalled lookup is unknown, for every waiter');
  assert.ok(Date.now() - t0 < 1000, `waited ${Date.now() - t0} ms`);
  assert.equal(await fam.parent('a'), 'p', 'the timeout was not cached: the next call asks again');
  assert.equal(await fam.root('a'), 'p');
  assert.equal(n, 3, 'stalled lookup, retry of a, first lookup of p');
});

await ok('onContext: a failed parent lookup is retried, not remembered as "top-level"', async () => {
  let n = 0;
  const getSession = async () => {
    if (n++ === 0) throw new Error('transient');
    return { parentID: 'parent' };
  };
  const f = fakeRun();
  const b = buildBuddyBridge('/proj', { run: f.run, getSession });
  await b.onContext(ctxEvent('child', [userMsg('m1', 'first')])); // unknown → top-level, this once
  const before = f.calls.length;
  await b.onContext(ctxEvent('child', [userMsg('m1', 'first'), userMsg('m2', 'second')]));
  assert.equal(f.calls.length, before, 'the lookup now answers "child": no UserPromptSubmit may run for it');
});

await ok('onContext: overlapping requests of one session run SessionStart and UserPromptSubmit once', async () => {
  const slow = (text) => () => new Promise((r) => setTimeout(() => r({ code: 0, stdout: text, stderr: '' }), 20));
  const f = fakeRun({ 'session-start': slow('BANNER'), 'user-prompt-submit': slow('PROMPT') });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({ parentID: null }) });
  const e1 = ctxEvent('s1', [userMsg('m1', 'hello')]);
  const e2 = ctxEvent('s1', [userMsg('m1', 'hello')]);
  await Promise.all([b.onContext(e1), b.onContext(e2)]);
  assert.equal(f.calls.filter((c) => c.event === 'session-start').length, 1);
  assert.equal(f.calls.filter((c) => c.event === 'user-prompt-submit').length, 1);
  for (const e of [e1, e2]) assert.deepEqual(e.system.map((p) => p.text), ['BANNER', 'PROMPT']);
});

await ok('onContext: SessionStart once per session, UserPromptSubmit once per message', async () => {
  const f = fakeRun({
    'session-start': { code: 0, stdout: 'BANNER\n', stderr: '' },
    'user-prompt-submit': (p) => ({ code: 0, stdout: `PROMPT:${p.prompt}`, stderr: '' }),
  });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({ parentID: null }) });
  const e1 = ctxEvent('s1', [userMsg('m1', 'hello')]);
  await b.onContext(e1);
  assert.deepEqual(e1.system.map((p) => p.text), ['BANNER', 'PROMPT:hello']);
  const e2 = ctxEvent('s1', [userMsg('m1', 'hello'), { role: 'assistant', content: [] }]);
  await b.onContext(e2); // same message, a later request in the same turn
  assert.deepEqual(e2.system.map((p) => p.text), ['BANNER', 'PROMPT:hello'], 'cached text must be re-pushed');
  assert.equal(f.calls.filter((c) => c.event === 'session-start').length, 1);
  assert.equal(f.calls.filter((c) => c.event === 'user-prompt-submit').length, 1);
  await b.onContext(ctxEvent('s1', [userMsg('m1', 'hello'), userMsg('m2', 'again')]));
  assert.equal(f.calls.filter((c) => c.event === 'user-prompt-submit').length, 2);
  const start = f.calls.find((c) => c.event === 'session-start').payload;
  assert.equal(start.session_id, 's1');
  assert.equal(start.source, 'startup');
  assert.equal(start.cwd, '/proj');
});

await ok('onContext: a summon message reaches the hook as its first line only', async () => {
  const f = fakeRun();
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({}) });
  await b.onContext(ctxEvent('s1', [userMsg('m1', '/buddy:summon debug\n\nYou are resolving a summon request.')]));
  const ups = f.calls.find((c) => c.event === 'user-prompt-submit');
  assert.equal(ups.payload.prompt, '/buddy:summon debug');
});

await ok('onContext: child sessions get nothing (no SubagentStart in buddy)', async () => {
  const f = fakeRun({ 'session-start': { code: 0, stdout: 'BANNER', stderr: '' } });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({ parentID: 'parent' }) });
  const e = ctxEvent('child', [userMsg('m1', 'task')]);
  await b.onContext(e);
  assert.equal(e.system.length, 0);
  assert.equal(f.calls.length, 0);
});

await ok('onCompaction: SessionStart(compact) text replaces the banner for the next turn only', async () => {
  // buddy's compact text is one-turn ("Your FIRST user-facing line of this turn MUST be …",
  // "Begin this turn by telling the user …"). Kept as the banner, it was pushed on every later
  // request and the model repeated the arrival and release lines at the start of every turn.
  const f = fakeRun({ 'session-start': (p) => ({ code: 0, stdout: p.source === 'compact' ? 'RESUMMON' : 'BANNER', stderr: '' }) });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({}) });
  const texts = (e) => e.system.map((p) => p.text);
  const e0 = ctxEvent('s1', [userMsg('m1', 'hello')]);
  await b.onContext(e0);
  assert.deepEqual(texts(e0), ['BANNER']);
  const c = { sessionID: 's1', system: [] };
  await b.onCompaction(c);
  assert.deepEqual(texts(c), [], 'the summary request is not the turn the text speaks to');
  const turn = () => ctxEvent('s1', [userMsg('m1', 'hello'), userMsg('m2', 'go on')]);
  const e1 = turn();
  await b.onContext(e1);
  assert.deepEqual(texts(e1), ['RESUMMON'], 'the turn after the compaction gets it, in place of the banner');
  const e2 = turn();
  await b.onContext(e2); // a later step (or a side request) of that same turn
  assert.deepEqual(texts(e2), ['RESUMMON']);
  const e3 = ctxEvent('s1', [userMsg('m1', 'hello'), userMsg('m2', 'go on'), userMsg('m3', 'next')]);
  await b.onContext(e3);
  assert.deepEqual(texts(e3), ['BANNER'], 'a new user message ends that turn: the banner comes back');
  assert.deepEqual(f.calls.filter((x) => x.event === 'session-start').map((x) => x.payload.source), ['startup', 'compact']);
});

await ok('onCompaction: a session first seen at compaction never runs SessionStart(startup) after it', async () => {
  const f = fakeRun({ 'session-start': (p) => ({ code: 0, stdout: p.source === 'compact' ? 'RESUMMON' : 'BANNER', stderr: '' }) });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({}) });
  await b.onCompaction({ sessionID: 's1', system: [] }); // service restarted, then /compact
  const e1 = ctxEvent('s1', [userMsg('m1', 'hi')]);
  await b.onContext(e1);
  assert.deepEqual(e1.system.map((p) => p.text), ['RESUMMON']);
  const e2 = ctxEvent('s1', [userMsg('m1', 'hi'), userMsg('m2', 'again')]);
  await b.onContext(e2);
  assert.deepEqual(e2.system.map((p) => p.text), []);
  assert.deepEqual(f.calls.filter((x) => x.event === 'session-start').map((x) => x.payload.source), ['compact']);
});

await ok('banners: only the newest bannerCap texts are kept; an evicted session gets none and no second SessionStart', async () => {
  // One service hosts every session; the texts can be several KB. buddy resets a session's
  // signals on every SessionStart, so a session that comes back must not get one again.
  const f = fakeRun({ 'session-start': (p) => ({ code: 0, stdout: `BANNER:${p.session_id}`, stderr: '' }) });
  const b = buildBuddyBridge('/proj', { run: f.run, getSession: async () => ({}), bannerCap: 2 });
  const texts = async (sid, mid) => {
    const e = ctxEvent(sid, [userMsg(mid, 'x')]);
    await b.onContext(e);
    return e.system.map((p) => p.text);
  };
  assert.deepEqual(await texts('A', 'a1'), ['BANNER:A']);
  assert.deepEqual(await texts('B', 'b1'), ['BANNER:B']);
  assert.deepEqual(await texts('A', 'a2'), ['BANNER:A'], 'a used session moves to the newest end');
  assert.deepEqual(await texts('C', 'c1'), ['BANNER:C']); // over the cap: B, the least recently used, is dropped
  assert.deepEqual(await texts('A', 'a3'), ['BANNER:A'], 'A was used after B, so it is kept');
  assert.deepEqual(await texts('B', 'b2'), [], 'an evicted session gets no banner');
  const starts = f.calls.filter((c) => c.event === 'session-start').map((c) => c.payload.session_id);
  assert.deepEqual(starts, ['A', 'B', 'C'], 'and is never sent SessionStart again');
});

await ok('the bridge has no PreToolUse side: no onToolBefore, nothing spawned before a tool call', async () => {
  const f = fakeRun({ 'pre-tool-use': { code: 2, stdout: '', stderr: 'BLOCKED' } });
  const b = buildBuddyBridge('/proj', { run: f.run });
  assert.equal(b.onToolBefore, undefined);
  assert.equal(f.calls.length, 0);
});

await ok('onToolAfter: the result the model reads stays as it is, whatever the hook prints', async () => {
  const f = fakeRun({ 'post-tool-use': { code: 0, stdout: 'noise\n', stderr: '' } });
  const b = buildBuddyBridge('/proj', { run: f.run });
  const ev = { sessionID: 's1', tool: 'shell', input: { command: 'cat a.py' }, result: { content: [{ type: 'text', text: 'x' }] } };
  b.onToolAfter(ev);
  await b.settled();
  assert.equal(f.calls.length, 1);
  assert.deepEqual(ev.result.content, [{ type: 'text', text: 'x' }]);
});

await ok('onToolAfter: the agent does not wait for the hook; a compaction does', async () => {
  const order = [];
  let end;
  const run = (event, p) => {
    order.push(`${event}:${p.source ?? p.tool_response}`);
    return event === 'post-tool-use' ? new Promise((_, reject) => (end = () => reject(new Error('hook failed')))) : Promise.resolve({ stdout: '' });
  };
  const b = buildBuddyBridge('/proj', { run });
  const ev = { sessionID: 's1', tool: 'shell', input: {}, result: { content: [{ type: 'text', text: 'as it was' }] } };
  assert.equal(b.onToolAfter(ev), undefined, 'nothing to wait for');
  ev.result.content[0].text = 'changed by another bridge';
  const compaction = b.onCompaction({ sessionID: 's1', system: [] });
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(order, ['post-tool-use:as it was']);
  end();
  await compaction; // a hook that fails holds nothing up
  assert.deepEqual(order, ['post-tool-use:as it was', 'session-start:compact']);
});

await ok('postToolPayload: the skill name is in `skill`, from `id` (2.6.7) or `name`', () => {
  for (const input of [{ id: 'reconnaissance' }, { name: 'reconnaissance' }]) {
    const p = postToolPayload({ sessionID: 's1', tool: 'skill', input, result: { content: [] } }, '/x');
    assert.equal(p.tool_name, 'Skill');
    assert.equal(p.tool_input.skill, 'reconnaissance');
  }
  assert.equal(postToolPayload({ sessionID: 's1', tool: 'read', input: { id: 'x' } }, '/x').tool_input.skill, undefined);
});

await ok('skillBodies: only the bodies, without the lines for one turn or the release notice', () => {
  const block = '<!-- buddy:reloaded sid=s from=s source=compact -->\n\nYour FIRST user-facing line\n\n\n## reconnaissance\n# Body\n\n---\n\n## When\ntext\n\n---';
  const want = 'Skills loaded earlier in this session:\n\n## reconnaissance\n# Body\n\n---\n\n## When\ntext\n\n---';
  assert.equal(skillBodies(block), want);
  assert.equal(skillBodies(`${block}\n<!-- buddy:dismissed-on-compact sid=s -->\nreleased: x`), want);
  for (const none of ['', 'nudge', '<!-- buddy:dismissed-on-compact sid=s -->\nreleased', '<!-- buddy:reloaded sid=s payload-file=x -->\n\nFIRST line\n\nThe reloaded bodies are in `x`']) {
    assert.equal(skillBodies(none), '');
  }
});

await ok('subagent tool calls carry the ROOT session id and the child id as agent_id, as on Claude Code', async () => {
  const parents = { root: null, child: 'root', grandchild: 'child' };
  const getSession = async (id) => ({ data: { parentID: parents[id] } });
  const f = fakeRun();
  const b = buildBuddyBridge('/proj', { run: f.run, getSession });
  const tool = (sid) => ({ sessionID: sid, tool: 'shell', input: { command: 'ls' }, result: { content: [] } });
  b.onToolAfter(tool('grandchild'));
  await b.settled();
  b.onToolAfter(tool('child'));
  await b.settled();
  b.onToolAfter(tool('root'));
  await b.settled();
  assert.deepEqual(
    f.calls.map((c) => [c.event, c.payload.session_id, c.payload.agent_id]),
    [
      ['post-tool-use', 'root', 'grandchild'],
      ['post-tool-use', 'root', 'child'],
      ['post-tool-use', 'root', undefined],
    ],
  );
  const g = fakeRun();
  const down = async () => {
    throw new Error('down');
  };
  const b2 = buildBuddyBridge('/proj', { run: g.run, getSession: down });
  b2.onToolAfter(tool('child'));
  await b2.settled();
  assert.equal(g.calls[0].payload.session_id, 'child', 'a failed lookup keeps the id it has');
  assert.equal(g.calls[0].payload.agent_id, undefined);
});

await ok('runProcess: a timeout ends the whole process tree, not only the direct child', async () => {
  if (process.platform === 'win32') {
    console.log('        (process groups are POSIX; the taskkill /T path is not exercised here)');
    return;
  }
  const d = mkdtempSync(join(tmpdir(), 'buddy-tree-'));
  const pidFile = join(d, 'pid');
  // run.mjs's shape: the child starts a grandchild with inherited stdio, then waits.
  const script = [
    "const { spawn } = require('node:child_process');",
    "const g = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'inherit' });",
    `require('node:fs').writeFileSync(${JSON.stringify(pidFile)}, String(g.pid));`,
    'setTimeout(() => {}, 20000);',
  ].join('\n');
  let gpid;
  try {
    let failure;
    const res = await runProcess(process.execPath, ['-e', script], {
      timeoutMs: 1500,
      label: 'test-tree',
      onFail: (k) => {
        failure = k;
      },
    });
    assert.equal(res, null);
    assert.equal(failure, 'timeout', 'onFail names the timeout');
    gpid = Number(readFileSync(pidFile, 'utf8'));
    await new Promise((r) => setTimeout(r, 400));
    assert.throws(() => process.kill(gpid, 0), /ESRCH/, `grandchild ${gpid} outlived the timeout`);
  } finally {
    try {
      if (gpid) process.kill(gpid, 'SIGKILL');
    } catch {
      /* gone, as it should be */
    }
    rmSync(d, { recursive: true, force: true });
  }
});

// ── integration: the real launcher ────────────────────────────────────────────────────
const havePython = ['python3', 'python'].some((p) => spawnSync(p, ['-c', 'import yaml'], { stdio: 'ignore' }).status === 0);
if (!havePython) {
  console.log('  SKIP: no python with PyYAML — real-launcher cases NOT run');
} else {
  const root = mkdtempSync(join(tmpdir(), 'buddy-oc-'));
  const proj = join(root, 'proj');
  mkdirSync(proj);
  execFileSync('git', ['init', '-q', proj]);
  writeFileSync(join(proj, 'app.py'), 'def main():\n    return 1\n');
  const home = join(root, 'home');
  const profile = join(home, 'opencode');
  mkdirSync(profile, { recursive: true });
  mkdirSync(join(home, '.claude'));
  writeFileSync(join(profile, 'buddy-plan-globs'), 'canary/*.md\n');
  writeFileSync(join(home, '.claude', 'buddy-plan-globs'), 'claude/*.md\n');
  const savedEnv = {
    HOME: process.env.HOME,
    BUDDY_HOME: process.env.BUDDY_HOME,
    CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR,
    OPENCODE_CONFIG_DIR: process.env.OPENCODE_CONFIG_DIR,
  };
  process.env.HOME = home;
  process.env.BUDDY_HOME = join(home, '.buddy');
  delete process.env.CLAUDE_CONFIG_DIR;
  process.env.OPENCODE_CONFIG_DIR = profile;
  try {
    const sid = 'ses_test_integration';
    const b = buildBuddyBridge(proj, { getSession: async () => ({ parentID: null }) });

    await ok('real launcher: the first context event creates .buddy/<OpenCode session id>/', async () => {
      await b.onContext(ctxEvent(sid, [userMsg('m1', 'hello')]));
      assert.ok(existsSync(join(proj, '.buddy', sid, 'state.json')), 'state.json missing');
      assert.equal(readFileSync(join(proj, '.buddy', '.current_session_id'), 'utf8').trim(), sid);
      const st = JSON.parse(readFileSync(join(proj, '.buddy', sid, 'state.json'), 'utf8'));
      assert.ok(st.signals.session_start_ts > 0, 'SessionStart(startup) itself must have run under this id (UserPromptSubmit alone also creates state.json)');
    });

    await ok('real launcher: a shell call counts as a tool call and adds nothing to its result', async () => {
      const ev = {
        sessionID: sid,
        tool: 'shell',
        input: { command: 'cat app.py' },
        result: { content: [{ type: 'text', text: 'def main():' }] },
      };
      b.onToolAfter(ev);
      await b.settled();
      const st = JSON.parse(readFileSync(join(proj, '.buddy', sid, 'state.json'), 'utf8'));
      assert.equal(st.signals.tool_call_count, 1);
      assert.equal(ev.result.content.length, 1);
    });

    await ok('real launcher: a codescout command that failed is an error signal (tool_response is an object)', async () => {
      const ev = {
        sessionID: sid,
        tool: 'codescout_run_command',
        input: { command: 'cargo test' },
        result: { content: [{ type: 'text', text: JSON.stringify({ output_id: '@cmd_ab12cd34', exit_code: 101 }) }] },
      };
      b.onToolAfter(ev);
      await b.settled();
      const st = JSON.parse(readFileSync(join(proj, '.buddy', sid, 'state.json'), 'utf8'));
      assert.equal(st.signals.recent_errors.at(-1).tool, 'mcp__codescout__run_command');
    });

    await ok('real launcher: /buddy-summon\'s message triggers the summon fast path', async () => {
      const e = ctxEvent(sid, [userMsg('m2', '/buddy:summon testing\n\nYou are resolving a summon request. The argument passed by the user is `testing`.')]);
      await b.onContext(e);
      const text = e.system.map((p) => p.text).join('\n');
      assert.match(text, /buddy:summon-payload specialist=testing-snow-leopard/);
      const st = JSON.parse(readFileSync(join(proj, '.buddy', sid, 'state.json'), 'utf8'));
      assert.deepEqual(st.active_specialists, ['testing-snow-leopard']);
    });

    await ok('real launcher: a loaded skill comes back after a compaction and stays', async () => {
      mkdirSync(join(proj, '.codescout'), { recursive: true });
      writeFileSync(join(proj, '.codescout', 'project.toml'), '[project]\n');
      const s2 = 'ses_test_skill';
      const turn = async (...ids) => {
        const e = ctxEvent(s2, ids.map((id) => userMsg(id, 'go on')));
        await b.onContext(e);
        return e.system.map((p) => p.text).join('\n');
      };
      const BODY = '# /codescout-companion:reconnaissance';
      assert.ok(!(await turn('k1')).includes(BODY));
      b.onToolAfter({ sessionID: s2, tool: 'skill', input: { id: 'reconnaissance' }, result: { content: [] } });
      await b.onCompaction({ sessionID: s2, system: [] }); // right after the call: it waits for the record
      const next = await turn('k1', 'k2');
      assert.ok(next.includes(BODY));
      assert.match(next, /FIRST user-facing line/);
      for (const ids of [['k1', 'k2', 'k3'], ['k1', 'k2', 'k3', 'k4']]) {
        const later = await turn(...ids);
        assert.equal(later.split(BODY).length, 2, 'the body stays, once');
        assert.doesNotMatch(later, /FIRST user-facing line/, 'the lines for one turn do not');
      }
      assert.match(await turn('k5'), /\n---$/);
    });

    await ok('real launcher: plan matching uses the OpenCode profile marker', async () => {
      const touch = (filePath) => {
        b.onToolAfter({
          sessionID: sid,
          tool: 'read',
          input: { filePath },
          result: { content: [{ type: 'text', text: '# plan' }] },
        });
        return b.settled();
      };
      const activePlan = join(proj, '.buddy', sid, 'active_plan.json');
      await touch('claude/plan.md');
      assert.equal(existsSync(activePlan), false, 'the Claude Code marker must not apply');
      process.env.BUDDY_PLAN_GLOBS = 'legacy/*.md';
      try {
        await touch('legacy/plan.md');
      } finally {
        delete process.env.BUDDY_PLAN_GLOBS;
      }
      assert.equal(existsSync(activePlan), false, 'the superseded BUDDY_PLAN_GLOBS variable must not apply');
      await touch('canary/plan.md');
      const plan = JSON.parse(readFileSync(activePlan, 'utf8'));
      assert.equal(plan.path, 'canary/plan.md');
      assert.equal(plan.source, 'auto');
    });
  } finally {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(root, { recursive: true, force: true });
  }
}

console.log(`\n${pass} passed`);
