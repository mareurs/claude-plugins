// The way out that a refusal names works. tests/test-ways-out.sh runs this file; the table is ways-out-cases.mjs.
//
// Each case asks a guard for one refusal, takes every call and command that the text names, runs it for real in a
// throwaway repository, and sends it through the guards again: it must do what the text says, and not be refused.
//
// The last test closes the set for two folders: codescout-companion/hooks/core/ and sdd/hooks/. Every sentence in their
// .mjs files must have come out of a guard in one of the cases, and every place that uses a named sentence must have run.
// So a refusal that is added without a case fails, however it is built: a new text did not come out, and an old text at
// a new place did not run. It does not see a refusal of one word, a new clause in a text that a case already gets, or
// codescout-companion/hooks/register.ts, the mod that calls the core.
import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { takeCoverage } from 'node:v8';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CORE = join(ROOT, 'codescout-companion', 'hooks', 'core');
const SDD = join(ROOT, 'sdd', 'hooks');
const from = (p) => import(pathToFileURL(p).href);
const { buildHooksWorld, mkRoot, sub, worldIo, runEntry } = await from(join(CORE, 'fixtures', 'hooks-world.mjs'));
const { preToolGuard, sddCleanupGuard } = await from(join(CORE, 'pre-tool.mjs'));
const { editGuards } = await from(join(CORE, 'edit-guards.mjs'));
const { postTool } = await from(join(CORE, 'post-tool.mjs'));
const { detectFacts } = await from(join(CORE, 'lib-core.mjs'));
const { CASES, SAMPLES, FILL, EFFECTS, COMMANDS, NOT_RUN, NOT_TRIED, SAYS_NO_REFUSAL, dots } = await from(join(ROOT, 'tests', 'lib', 'ways-out-cases.mjs'));

const RECORDED = Object.fromEntries(['pre-tool', 'edit-guards'].flatMap((f) =>
  JSON.parse(readFileSync(join(CORE, 'fixtures', `${f}.json`), 'utf8')).map((c) => [c.name, c])));
const BINARY = process.env.CODESCOUT_BIN || spawnSync('sh', ['-c', 'command -v codescout'], { encoding: 'utf8' }).stdout.trim();
const stopping = [];
const TABLE = 'tests/lib/ways-out-cases.mjs';
const said = []; // everything a guard said in a case

// ---- What a text names --------------------------------------------------------------------------

// `tool(a="x", b=NAME)` in a text -> { tool, args: [[key, raw value]], line }. The key of `tool("x")` is ''.
export function callsIn(text) {
  const out = [];
  for (const m of text.matchAll(/\b([a-z_]+)\((?=[a-z_]+=|")/g)) {
    const args = [''];
    let depth = 0;
    let i = m.index + m[0].length;
    for (let quote = false; i < text.length && !(depth === 0 && !quote && text[i] === ')'); i++) {
      if (text[i] === '\\' && quote) { args[args.length - 1] += text[i] + text[++i]; continue; }
      if (text[i] === '"') quote = !quote;
      else if (!quote && '[{('.includes(text[i])) depth++;
      else if (!quote && ']})'.includes(text[i])) depth--;
      if (text[i] === ',' && !quote && depth === 0) args.push('');
      else args[args.length - 1] += text[i];
    }
    const line = text.slice(m.index).split('\n')[0];
    const call = { tool: m[1], args: args.map((a) => a.trim().match(/^(?:([a-z_]+)=)?([\s\S]*)$/).slice(1).map((x) => x ?? '')) };
    out.push(call);
    // `create_file(…) — a new file; for an existing one add overwrite=true` names two calls.
    const more = line.match(/\badd ([a-z_]+)=(\S+)/);
    if (more) out.push({ ...call, args: [...call.args, [more[1], more[2]]], added: true });
  }
  return out;
}

// The value a text shows: JSON as it is, a placeholder (NAME, PATH, …) filled by the case, else by FILL.
function valueOf(key, raw, call, fill, w) {
  let v;
  let shown = true; // the text shows the value itself
  try { v = JSON.parse(raw); } catch {
    v = raw.split('|')[0];
    shown = /^".*"$/.test(v);
    v = v.replaceAll('"', '');
  }
  const known = { ...FILL, ...fill };
  const name = v === '...' ? `${key}=...` : v;
  const f = typeof v === 'string' ? known[name] ?? dots(v, w) : v;
  assert.ok(name in known || (shown && !/…|<[a-z ]+>/.test(f)), `the text has ${key}=${raw}: say in FILL of ${TABLE} what to put for ${name}`);
  return typeof f === 'function' ? f(call, w) : f;
}

// `codescout …` and `git …` that a text shows on a line of its own or after a colon, with the heredoc below it.
const commandsIn = (text, asked) =>
  [...text.matchAll(/(?:^ {2,}|: +)((?:codescout|git|cd) .+)$(\n {2}<markdown>\n {2}EOF$)?/gm)].map((m) => m[1]).filter((c) => !asked.includes(c));

// ---- The world of a case ------------------------------------------------------------------------

async function startServer(root, repo) {
  for (const d of ['home', 'sqlite', 'state']) mkdirSync(join(root, d), { recursive: true });
  const env = {
    PATH: process.env.PATH, HOME: join(root, 'home'), XDG_STATE_HOME: join(root, 'state'), TMPDIR: join(root, 'tmp'),
    CLAUDE_CONFIG_DIR: join(root, 'cfg'), CODESCOUT_SQLITE_DIR: join(root, 'sqlite'), CODESCOUT_ALLOW_TEMP_WORKSPACE: '1',
    CODESCOUT_VECTOR_BACKEND: 'sqlite-vec', CODESCOUT_EMBEDDER_URL: 'http://127.0.0.1:1',
  };
  const child = spawn(BINARY, ['start', '-p', repo], { env, stdio: ['pipe', 'pipe', 'ignore'] });
  const waiting = new Map();
  createInterface({ input: child.stdout }).on('line', (l) => {
    try { const m = JSON.parse(l); waiting.get(m.id)?.(m); } catch { /* not a message */ }
  });
  const send = (o) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
  let id = 0;
  const rpc = (method, params) => new Promise((done, fail) => {
    const n = ++id;
    const t = setTimeout(() => fail(new Error(`codescout gave no answer to ${method}`)), 60_000);
    waiting.set(n, (m) => { clearTimeout(t); done(m); });
    send({ id: n, method, params });
  });
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'ways-out', version: '1' } });
  send({ method: 'notifications/initialized' });
  const stop = () => new Promise((done) => { child.on('exit', done); child.kill(); setTimeout(() => child.kill('SIGKILL'), 10_000).unref(); });
  return { env, stop, call: (name, args) => rpc('tools/call', { name, arguments: args }) };
}

class World {
  constructor(c) {
    this.root = mkRoot();
    const recorded = c.from ? RECORDED[c.from] : { setup: c.setup, input: c.ask };
    assert.ok(recorded, `no recorded case is named "${c.from}"`);
    const setup = [...recorded.setup, ...(c.setup && c.from ? c.setup : [])];
    const env = Object.assign({}, recorded.env, ...setup.map((s) => s.env ?? {}));
    // edit-guards.json asks a stub binary for the constitution rules.
    buildHooksWorld(this.root, sub(setup.filter((s) => !s.env).map((s) => (s.constitution
      ? { file: `${s.constitution}/docs/boxes/constitution/constitution/readme.md`, content: '---\nkind: collection\n---\n' } : s)), this.root));
    if (env.CS_STUB_RESPONSE) buildHooksWorld(this.root, [{ file: 'bin/codescout', content: `#!/bin/sh\necho '${env.CS_STUB_RESPONSE}'\n` }, { chmod: 'bin/codescout', mode: 0o755 }]);
    for (const f of c.files ?? []) this.write(join(this.root, f), SAMPLES[extname(f)]);
    const step = (recorded.steps ?? [recorded, ...(recorded.then ?? [])])[c.step ?? 0];
    this.input = sub({ session_id: 'ways-out', ...step.input, ...c.ask }, this.root);
    this.host = recorded.host ?? 'claude';
    // Claude Code runs the guards in the mod, which lists codescout's tools. The other hosts run the command hooks.
    this.listed = c.listed ?? this.host === 'claude';
    this.env = env;
    const io = worldIo(this.root, env);
    const comm = `/proc/${io.pid}/comm`;
    this.io = {
      ...io, platform: 'linux', read: async (p) => (p === comm ? `${this.host}\n` : io.read(p)),
      env: (n) => (n === 'PATH' && env.CS_STUB_RESPONSE ? `${join(this.root, 'bin')}:${process.env.PATH}` : io.env(n)),
    };
    this.cwd = this.input.cwd;
    this.target = this.input.tool_input?.file_path ?? this.input.tool_input?.path;
    this.replies = [];
  }

  write(p, text) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); }
  read(p) { return readFileSync(resolve(this.cwd, p), 'utf8'); }
  exists(p) { return existsSync(resolve(this.cwd, p)); }
  git(...args) {
    const r = spawnSync('git', ['-C', this.cwd, '-c', 'commit.gpgsign=false', '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim();
  }

  facts = async () => {
    const f = await detectFacts(this.cwd, this.io);
    return this.listed && f.HAS_CODESCOUT === 'true' ? { ...f, TOOLS_LISTED: 'true' } : f;
  };

  // What the hooks say to a call: `{ deny, context }`. The same guards as hooks.json and the mod run.
  async ask(input = this.input) {
    const native = !String(input.tool_name).startsWith('mcp__');
    const cleanup = input.tool_name === 'Bash' ? await sddCleanupGuard(input, this.io) : {};
    const answers = [
      cleanup.deny ? cleanup : native ? await preToolGuard(input, this.io, this.facts) : {},
      await editGuards(input, this.io),
      ...(existsSync(join(this.root, 'proj', '.sdd')) ? [this.sdd(/Bash|run_command/.test(input.tool_name) ? 'review-guard' : 'spec-guard', input)] : []),
    ];
    const join2 = (k) => answers.map((a) => a[k]).filter(Boolean).join('\n\n') || undefined;
    const got = { deny: join2('deny'), context: join2('context') };
    said.push(got.deny ?? '', got.context ?? '');
    return got;
  }

  sdd(hook, input) {
    const out = runEntry(SDD, hook, this.root, input, { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE });
    const h = out ? JSON.parse(out).hookSpecificOutput : {};
    return { deny: h.permissionDecisionReason, context: h.additionalContext };
  }

  // The user types a prompt.
  user(prompt) {
    const { context } = this.sdd('approve-intake', { cwd: this.cwd, prompt, session_id: 'ways-out' });
    said.push(context ?? '');
    return context ?? '';
  }

  async passes(input = this.input, why = 'the call is refused again') {
    const got = await this.ask(input);
    assert.equal(got.deny, undefined, `${why}: ${JSON.stringify(input.tool_input)}\n${got.deny}`);
    return got;
  }

  // The same call again, until it passes or was refused six times. Returns the last answer.
  async retry() {
    let last;
    for (let n = 0; n < 6 && (n === 0 || last.deny); n++) {
      for (const f of await this.io.list(this.io.tmp)) if (f.startsWith('cs-block-')) await this.io.remove(join(this.io.tmp, f)); // 3 s pass
      last = await this.ask();
    }
    return last;
  }

  // Send a call through the guards and then to codescout. Returns the text of the answer, or null without a binary.
  async call(tool, args) {
    const input = { ...this.input, tool_name: `mcp__codescout__${tool}`, tool_input: args };
    await this.passes(input, 'a call that the text names is refused');
    if (!BINARY || NOT_RUN[tool]) return null;
    this.server ??= await startServer(this.root, this.cwd);
    const { result, error } = await this.server.call(tool, args);
    const text = (result?.content ?? []).map((b) => b.text ?? '').join('\n').split('<!-- auto-injected')[0];
    const name = `${tool}(${JSON.stringify(args)})`;
    assert.ok(result && !result.isError && !/"ok": false/.test(text), `${name} fails: ${error?.message ?? text}`);
    assert.doesNotMatch(text, /is not a parameter of|not applied/, `${name} is not applied as written`);
    await postTool({ ...input, hook_event_name: 'PostToolUse', tool_response: result.content }, this.io, this.facts);
    const ack = text.match(/"pending_ack": "(@ack_\w+)"/); // a write outside the project: codescout asks, and names this call
    return ack ? this.call(tool, { path: ack[1] }) : text;
  }

  // Send a command through the guards as the host's shell tool, and run it. Where codescout is, run_command is the shell.
  async shell(command) {
    if ((await this.facts()).HAS_CODESCOUT === 'true') return this.call('run_command', { command });
    await this.passes({ ...this.input, tool_name: 'Bash', tool_input: { command } }, 'a command that the text names is refused');
    return this.run(command);
  }

  // Run a command. Returns its output, or null for a codescout command without a binary.
  async run(command) {
    if (!BINARY && /\bcodescout /.test(command)) return null;
    if (BINARY) this.server ??= await startServer(this.root, this.cwd);
    const r = spawnSync('sh', ['-c', command], { cwd: this.cwd, env: { ...this.server?.env, PATH: process.env.PATH }, encoding: 'utf8' });
    assert.equal(r.status, 0, `${command}\n${r.stdout}${r.stderr}`);
    return r.stdout;
  }
}

// ---- The cases ----------------------------------------------------------------------------------

describe('the way out of each refusal', { concurrency: 8 }, () => {
  for (const c of CASES) {
    test(c.name, async () => {
      const w = new World(c);
      try {
        await c.before?.(w);
        const got = c.prompt ? { deny: w.user(c.prompt) } : await w.ask();
        const text = got.deny ?? got.context;
        assert.ok(text && !!c.advice === !got.deny, `expected ${c.advice ? 'advice' : 'a refusal'}, got ${JSON.stringify(got)}`);
        let ways = 0;
        const unused = new Set(Object.keys(c.effects ?? {}));

        for (const call of callsIn(text)) {
          const args = Object.fromEntries(call.args.map(([k, raw]) => [k, valueOf(k, raw, call, c.fill, w)]));
          const [tool, input] = '' in args ? [call.tool, { command: args[''] }] : [call.tool, args];
          if (call.tool === 'create_file' && w.exists(input.path) && !call.added && text.includes('add overwrite=true')) continue;
          const answer = await w.call(tool, input);
          const form = `${tool}(${Object.keys(input).join()}${input.action ? `:${input.action}` : ''})`;
          unused.delete(form);
          const effect = c.effects?.[form] ?? EFFECTS[form];
          assert.ok(effect, `the text names ${form}: say in EFFECTS of ${TABLE} what it must do`);
          if (answer !== null) await effect(answer, input, w);
          ways++;
        }
        assert.deepEqual([...unused], [], `the text names none of these: take them out of \`effects\` of this case in ${TABLE}`);
        for (const command of commandsIn(text, JSON.stringify(w.input))) {
          const known = COMMANDS.find(([re]) => re.test(command));
          assert.ok(known, `the text names \`${command}\`: say in COMMANDS of ${TABLE} how to run it`);
          await known[1](w, command);
          ways++;
        }
        for (const [phrase, does] of c.ways ?? []) {
          const m = text.match(phrase);
          assert.ok(m, `the text no longer says ${phrase}: put the new words in \`ways\` of this case in ${TABLE}, and try what they say:\n${text}`);
          await does(w, m);
          ways++;
        }
        // A subagent that is told to retry must get through by it.
        if (/\bretry the call\b/.test(text)) {
          const last = await w.retry();
          assert.equal(last.deny, undefined, `the text says that a retry releases the guard, and it does not:\n${last.deny}`);
          ways++;
        }
        if (c.none) assert.match(text, c.none, `a refusal with no way out says so: when the words changed, put them in \`none\` of this case in ${TABLE}`);
        else assert.ok(ways, `the text names no way out that this case tries: add it to \`ways\` of this case in ${TABLE}, or \`none\` when there is none:\n${text}`);
      } finally {
        stopping.push(w.server?.stop()); // codescout ends its language servers first: up to some seconds
      }
    });
  }
});

after(() => Promise.all(stopping));

test('codescout ran the calls', { skip: BINARY ? false : 'no codescout binary: the calls went through the guards and were not run' }, () => {});

// ---- The count ----------------------------------------------------------------------------------

const ACORN = 'internal/deps/acorn/acorn/dist/acorn'; // in Node itself, seen with --expose-internals
let acorn;
try { acorn = createRequire(import.meta.url)(ACORN); } catch {
  console.error(`Node ${process.version} has no ${ACORN}: put its new name in ACORN of tests/lib/ways-out.mjs; to find it, run ` +
    `node --expose-internals -p "Object.keys(process.binding('natives')).filter((k) => k.includes('acorn'))"`);
  process.exit(1);
}
const SENTENCE = /[A-Za-z]{2,}\S* +\S*[A-Za-z]{2,}/;

function* nodes(n, up = []) {
  if (!n || typeof n !== 'object') return;
  if (typeof n.type === 'string') yield [n, up];
  const next = typeof n.type === 'string' ? [...up, n] : up;
  for (const [k, v] of Object.entries(n)) if (v && typeof v === 'object' && k !== 'loc') yield* nodes(v, next);
}
const textOf = (n) => (n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked : '');
const holdsSentence = (n) => n && !/Function/.test(n.type) && [...nodes(n)].some(([x]) => SENTENCE.test(textOf(x)));

// Every place that puts a sentence in what a hook says: the sentence itself, and each use of a name that holds one.
export function placesOf(files) {
  const parsed = Object.entries(files).map(([file, source]) =>
    [file, source, [...nodes(acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }))]]);
  const named = (all, exported) => all.filter(([n, up]) => n.type === 'VariableDeclarator' && holdsSentence(n.init) &&
    (!exported || up.at(-2)?.type === 'ExportNamedDeclaration')).map(([n]) => n.id.name);
  const shared = parsed.flatMap(([, , all]) => named(all, true));
  const out = [];
  for (const [file, source, all] of parsed) {
    const names = new Set([...shared, ...named(all)]);
    for (const [n, up] of all) {
      const parent = up.at(-1);
      const text = textOf(n);
      const use = n.type === 'Identifier' && names.has(n.name) && !/^(Import|Export)Specifier$/.test(parent.type) &&
        !(parent.type === 'VariableDeclarator' && parent.id === n) && !(parent.type === 'MemberExpression' && parent.property === n) &&
        !(parent.type === 'Property' && parent.key === n);
      if (!use && !SENTENCE.test(text)) continue;
      const fn = up.findLast((x) => x.type === 'FunctionDeclaration')?.id.name ?? '';
      out.push({ file, fn, line: source.slice(0, n.start).split('\n').length, at: n.start, text: use ? null : text, name: use ? n.name : JSON.stringify(text.slice(0, 60)) });
    }
  }
  return out;
}

// file -> did the code at this offset run in any process of the cases (V8 block coverage).
function ran() {
  takeCoverage();
  const dir = process.env.NODE_V8_COVERAGE;
  const scripts = readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')).result);
  return (file, at) => scripts.filter((s) => s.url === pathToFileURL(file).href).some((s) => {
    const around = s.functions.flatMap((f) => f.ranges).filter((r) => r.startOffset <= at && at < r.endOffset);
    return around.length > 0 && around.reduce((a, b) => (b.endOffset - b.startOffset <= a.endOffset - a.startOffset ? b : a)).count > 0;
  });
}

test('every place that builds a refusal is reached by a case', () => {
  const files = {};
  for (const dir of [CORE, SDD]) {
    for (const f of readdirSync(dir)) if (/\.mjs$/.test(f) && !/\.test\./.test(f)) files[join(dir, f)] = readFileSync(join(dir, f), 'utf8');
  }
  const didRun = ran();
  const reached = (p) => didRun(p.file, p.at) && (p.text === null || said.some((s) => s.includes(p.text)));
  const short = (p) => p.file.slice(ROOT.length + 1);
  const listed = (p) => SAYS_NO_REFUSAL.find(([where]) => where === short(p) || where === `${short(p)} ${p.fn}`);

  const places = placesOf(files);
  const missing = places.filter((p) => !listed(p) && !reached(p));
  assert.deepEqual(missing.map((p) => `${short(p)}:${p.line} ${p.name}`), [],
    `no case in ${TABLE} reaches these. Add one that tries the way out, or list the place in SAYS_NO_REFUSAL with its reason`);
  for (const [where] of SAYS_NO_REFUSAL) assert.ok(places.some((p) => listed(p)?.[0] === where), `${where} is listed and holds no sentence`);
  for (const [words] of NOT_TRIED) assert.ok(said.some((s) => s.includes(words)), `${words} is listed in NOT_TRIED and no refusal says it`);
  console.log(`# ${places.length} places, ${places.filter((p) => !listed(p)).length} reached by ${CASES.length} cases, ` +
    `${places.filter(listed).length} in ${SAYS_NO_REFUSAL.length} listed files or functions`);
});
