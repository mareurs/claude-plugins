// The refusals of our hooks and what their ways out must do. Run by ways-out.mjs.
//
// A case names the world and the call that is refused: `from` a recorded case of
// codescout-companion/hooks/core/fixtures/{pre-tool,edit-guards}.json (`step` picks one of its steps), or its own `setup` and
// `ask`. With `from`, `setup` adds to the world and `ask` replaces fields of the call.
//   files   sample files to write, by their extension (SAMPLES)
//   listed  false: the host does not list codescout's tools (OpenCode, agy); Claude Code does
//   fill    values for the placeholders of this text, over FILL
//   ways    [phrase, async (world, match) => …]: a way out in prose, tried here
//   none    the words that say that the caller has no way out of its own
//   advice  the hook lets the call run and says something
// The calls and commands that a text names are found and run by themselves: EFFECTS and COMMANDS say what each must do.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const TS = '// A sample.\nexport function foo() {\n  return 1;\n}\n\nexport function bar() {\n  return foo();\n}\n\nexport function baz() {\n  return 3;\n}\n';
export const SAMPLES = {
  '.ts': TS,
  '.py': 'def foo():\n    return 1\n\n\ndef bar():\n    return foo()\n',
  '.rs': 'pub trait Serialize {}\n',
  '.md': '# Notes\n\nfoo pattern\n\n## A\n\nfirst\n\n## B\n\nsecond\n\n## Section\n\nthird\n',
  '.json': '{"key": {"foo": 1}, "other": 2}\n',
  '.toml': 'top = 1\n\n[section]\nfoo = 1\n',
  '.yaml': 'top: 1\nsection:\n  foo: 1\n',
  '.txt': 'foo\n',
};

export const FILL = {
  PATTERN: 'foo', CONCEPT: 'foo', COMMAND: 'echo foo', '*.pattern': '*.ts', PATH: (call, w) => w.target ?? 'app.ts', N: 1, M: 4, LINE: 7,
  NAME: (call) => ({ remove: 'baz', rename: 'bar' })[call.args.find(([k]) => k === 'action')?.[1].replaceAll('"', '')] ?? 'foo',
  OLD: '// A sample.', NEW: '// An example.', CONTENT: TS, 'position=...': 'before', 'new_name=...': 'renamed',
  'body=...': (call) => (call.args.some(([, v]) => v === '"insert"') ? 'export function made() {\n  return 0;\n}' : 'export function foo() {\n  return 2;\n}'),
  'the same command': (call, w) => w.input.tool_input.command,
  'git -C /abs/path <subcommand>': (call, w) => `git -C ${w.cwd} log --oneline`,
};

const has = (...res) => (answer) => { for (const re of res) assert.match(answer, re); };
const file = (re, not = /$^/) => (answer, input, w) => { assert.match(w.read(input.path), re); assert.doesNotMatch(w.read(input.path), not); };
const finds = (answer, re) => { assert.match(answer, new RegExp(re)); assert.doesNotMatch(answer, /^0 matches/m); };
export const EFFECTS = {
  'symbols(path)': has(/foo/, /bar/),
  'symbols(name)': (answer, input) => finds(answer, input.name),
  'symbols(name,path)': (answer, input) => finds(answer, input.name),
  'symbols(name,include_body)': has(/foo/, /return \d/),
  'symbols(name,path,include_body)': has(/foo/, /return \d/),
  'grep(pattern)': (answer, input) => finds(answer, input.pattern),
  'grep(pattern,path)': (answer, input) => finds(answer, input.pattern),
  'symbol_at(path,line,identifier)': has(/^def:\s+app\.ts:2\s/),
  'tree(glob)': has(/\b[1-9]\d* files?/),
  'tree(glob,path)': has(/\b[1-9]\d* files?/),
  'search_by_description(query)': () => {},
  'read_file(path)': has(/foo/),
  'read_file(path,start_line,end_line)': has(/foo/),
  'read_file(path,heading)': has(/## Section\s+third/),
  'read_file(path,headings)': has(/## A\s+first/, /## B\s+second/),
  'read_file(path,force)': has(/foo pattern/, /third/),
  'read_file(path,json_path)': (answer) => { has(/"foo": 1/)(answer); assert.doesNotMatch(answer, /other/); },
  'read_file(path,toml_key)': (answer) => { has(/foo/)(answer); assert.doesNotMatch(answer, /top/); },
  'create_file(path,content)': file(/function foo/),
  'create_file(path,content,overwrite)': file(/function foo/, /was here/),
  'edit_file(path,old_string,new_string)': file(/An example/, /A sample/),
  'edit_code(symbol,path,action,body:replace)': file(/return 2/),
  'edit_code(symbol,path,action,position,body:insert)': file(/function made[\s\S]*function foo/),
  'edit_code(symbol,path,action:remove)': file(/foo/, /baz/),
  'edit_code(symbol,path,action,new_name:rename)': file(/renamed/, /\bbar\b/),
  'run_command(command)': has(/"exit_code": 0/),
  'workspace(action,path:activate)': (answer, input) => assert.ok(answer.includes(input.path), answer),
};
// Calls that go through the guards and are not run.
export const NOT_RUN = { search_by_description: 'needs an embedding server' };
// Ways out in words that no case tries, with the reason.
export const NOT_TRIED = [
  ['ToolSearch', 'a tool of Claude Code'],
  ['/mcp', 'typed by the user of Claude Code, when the server is gone'],
  ['"! <command>"', 'typed by the user of Claude Code'],
  ['tell the user and stop', 'the end of the way in Codex, when the server is gone'],
];

const MARKDOWN = 'a `tick` and $HOME';
// The `…` and <…> of a command or a call, filled.
export const dots = (s, w) => s.replaceAll('"id":"…"', `"id":"${w.doc}"`).replaceAll('<id>', w.doc)
  .replaceAll('"heading":"…"', '"heading":"## A"').replaceAll('docs/…', `docs/made-${w.made = (w.made ?? 0) + 1}.md`)
  .replaceAll('"kind":"…"', '"kind":"tracker"').replaceAll('--kind …', '--kind tracker').replaceAll('"title":"…"', '"title":"Made"').replaceAll('--title …', '--title Made');
const docCommand = (does) => async (w, command) => {
  const text = dots(command, w).split('\n  <markdown>')[0];
  if (await w.shell(`${text}\n${MARKDOWN}\nEOF`) !== null) does(w);
};
const inWorktree = async (w, command) => {
  const wt = join(w.root, 'main', '.worktrees', 'feature');
  const head = () => readFileSync(join(w.root, 'main/.git/refs/heads/wt-main--worktrees-feature'), 'utf8');
  const before = head();
  if (await w.shell(command.replace('/full/worktree/path', wt).replace('...', '--allow-empty -qm way')) === null) return;
  assert.notEqual(head(), before, 'the commit is on the branch of the worktree');
};
export const COMMANDS = [
  [/^codescout (call doc '\{"action":"create"|doc create )/, docCommand((w) => assert.ok(w.read(`docs/made-${w.made}.md`).includes(MARKDOWN)))],
  [/^codescout (call doc '\{"action":"update"|doc update )/, docCommand((w) => assert.ok(w.read('docs/known.md').includes(MARKDOWN)))],
  [/^git -C \/full\/worktree\/path commit/, inWorktree],
  [/^cd \/full\/worktree\/path && git commit/, inWorktree],
];

// A document that the `<id>` of a text can name.
const withDoc = async (w) => {
  w.write(join(w.cwd, '.gitignore'), '/.codescout/derived.db*\n'); // codescout writes documents only where this line is committed
  w.git('add', '.gitignore');
  w.git('commit', '-qm', 'ignore');
  const out = await w.run(`codescout call doc '{"action":"create","kind":"tracker","title":"Known","rel_path":"docs/known.md","body":"## A\\n\\nfirst\\n"}'`);
  const made = out && JSON.parse(out);
  w.doc = made ? made.key ?? made.id : 'none';
};

const ts = ['proj/app.ts'];
const rust = has(/Serialize/);
const IN_RUST = { 'symbols(path)': rust, 'symbols(name,include_body)': rust, 'read_file(path,start_line,end_line)': rust };
// A .ts file: rust-analyzer does not start in the throwaway home.
const tsCrate = 'home/.cargo/registry/src/index.crates.io-abc123/serde-1.0.195/src/app.ts';

const companion = [
  { name: 'Bash', from: 'Bash: deny with run_command',
    ways: [[/grep PATTERN @cmd_id, tail -20 @cmd_id/, async (w) => {
      const id = (await w.call('run_command', { command: 'seq 1 20000' }))?.match(/"output_id": "(@cmd_\w+)"/)[1];
      if (id) for (const command of [`grep 19999 ${id}`, `tail -20 ${id}`]) assert.match(await w.call('run_command', { command }), /19999/);
    }]] },
  { name: 'Bash, a long command', from: 'Bash: deny with run_command', ask: { tool_input: { command: `echo ${'a'.repeat(300)}` } } },
  { name: 'Bash grep', from: 'Bash grep hint', files: ts },
  { name: 'Bash cat', from: 'Bash cat source hint, relative', files: ['proj/src/lib.py'] },
  { name: 'Bash cat of a file outside the project', from: 'Bash cat source hint, relative', files: ['other/app.ts'], ask: { tool_input: { command: 'cat {ROOT}/other/app.ts' } } },
  { name: 'Bash cat of a file beside the project', from: 'Bash cat source hint, relative', files: ['other/app.ts'], ask: { tool_input: { command: 'cat ../other/app.ts' } } },
  { name: 'Bash cat of a file in the home folder', from: 'Bash cat source hint, relative', files: ['home/app.ts'], ask: { tool_input: { command: 'cat ~/app.ts' } } },
  { name: 'Bash find', from: 'Bash find hint', files: ts },
  { name: 'Bash that asks for a sandbox escalation', from: 'Bash: deny with run_command', advice: true, none: /Continue through the host approval flow/,
    ask: { tool_input: { command: 'ls', sandbox_permissions: 'require_escalated' } } },
  { name: 'Grep', from: 'Grep type=ts: deny', files: ts },
  // The searched symbol is only where the call looks: a search of the project finds nothing.
  { name: 'Grep in a crate', from: 'Grep .cargo/registry deep path: crate name serde', files: [tsCrate], ask: { tool_input: { pattern: 'foo', path: `{ROOT}/${tsCrate}` } } },
  { name: 'Grep for a regex in another folder', from: 'Grep type=ts: deny', files: ['other/lib/app.ts'], ask: { tool_input: { pattern: 'fo+', path: '{ROOT}/other' } },
    effects: { 'grep(pattern,path)': has(/other\/lib\/app\.ts/) } },
  { name: 'Glob, an absolute pattern', from: 'Glob *.ts: deny', files: ts },
  { name: 'Glob, a pattern beside the project', from: 'Glob *.ts: deny', files: ['other/lib/app.ts'], ask: { tool_input: { pattern: '../other/**/*.ts' } } },
  { name: 'Glob, a folder', from: 'Glob *.ts: deny', files: ['other/lib/app.ts'], ask: { tool_input: { pattern: '{ROOT}/other/lib/' } } },
  { name: 'Glob in another folder', from: 'Glob *.ts: deny', files: ['other/lib/app.ts'], ask: { tool_input: { pattern: 'lib/app.*', path: '{ROOT}/other' } }, fill: { NAME: 'foo', app: 'foo' },
    effects: { 'tree(glob,path)': has(/other\/lib\/app\.ts/) } },
  { name: 'Read markdown', from: 'Read .md in project: deny with heading navigation', files: ['proj/README.md'], before: withDoc },
  { name: 'Read source', from: 'Read .ts: deny with symbols', files: ts,
    ways: [[/if `run_command` answers, it reaches the same file with `acknowledge_risk: true`/, async (w) => {
      const answer = await w.call('run_command', { command: 'cat app.ts', acknowledge_risk: true });
      if (answer !== null) assert.match(answer, /function foo/);
    }]] },
  { name: 'Read source in a crate', from: 'Read .cargo/registry deep path: crate name serde', files: [tsCrate, ...ts],
    ask: { tool_input: { file_path: `{ROOT}/${tsCrate}` } }, fill: { PATH: 'app.ts' } },
  { name: 'Read JSON', from: 'Read .json: json_path hint', files: ['proj/package.json'] },
  { name: 'Read TOML', from: 'Read .toml: toml_key hint', files: ['proj/conf.toml'] },
  { name: 'Read YAML', from: 'Read .yaml: toml_key hint', files: ['proj/conf.yaml'] },
  { name: 'Read text', from: 'Read .txt: generic', files: ['proj/a.txt'] },
  { name: 'Edit', from: 'Edit .ts: deny with edit_code', files: ts },
  { name: 'Edit outside the project', from: 'Edit .ts: deny with edit_code', files: ['other/app.ts'], ask: { tool_input: { file_path: '{ROOT}/other/app.ts' } } },
  { name: 'Write a new file', from: 'Write .ts: deny with create_file' },
  { name: 'Write over a file', from: 'Write .ts: deny with create_file', before: (w) => w.write(w.target, `// was here\n${TS}`) },
  { name: 'a repeat inside 3 s', from: 'Read .md dedup: the repeat names read_file', files: ['proj/README.md'], step: 1, before: (w) => w.ask(),
    ways: [[/Use codescout read_file\./, (w) => w.call('read_file', { path: 'README.md' })]] },
  { name: 'a subagent, where the host lists the tools', from: 'subagent Read: deny, subagent footer', files: ['proj/a.rs'],
    none: /report the call you could not make to the agent that started you/, ways: [[/a retry gets the same answer/, async (w) => assert.ok((await w.retry()).deny)]],
    effects: IN_RUST, fill: { NAME: 'Serialize' } },
  { name: 'a subagent on a host that does not list the tools', from: 'subagent Read: deny, subagent footer', listed: false,
    effects: IN_RUST, files: ['proj/a.rs'], fill: { NAME: 'Serialize' } },
  { name: 'the third redirect in a row that nothing answered', from: 'breaker: strikes 1,2,3 (warning),4 and 5 (stand down)', listed: false, step: 2, files: ['b1/a.rs', 'b2/a.rs', 'b3/a.rs'],
    before: async (w) => { for (const n of [1, 2]) await w.ask({ ...w.input, cwd: `${w.root}/b${n}` }); }, effects: IN_RUST, fill: { NAME: 'Serialize' },
    ways: [[/this guard stands down on the next call/, async (w) => {
      for (const n of [1, 2, 3]) await w.ask({ ...w.input, cwd: `${w.root}/c${n}` }); // the calls above answered and re-armed the guard
      await w.passes({ ...w.input, cwd: `${w.root}/c4` });
    }]] },
  { name: 'the guard stands down', from: 'breaker: strikes 1,2,3 (warning),4 and 5 (stand down)', listed: false, step: 3, files: ['b4/a.rs'], advice: true,
    before: async (w) => { for (const n of [1, 2, 3]) await w.ask({ ...w.input, cwd: `${w.root}/b${n}` }); },
    ways: [[/If a codescout tool such as run_command is present, the server is up: use it \(with acknowledge_risk: true for a source file\)/, async (w) => {
      const answer = await w.call('run_command', { command: 'cat a.rs', acknowledge_risk: true });
      if (answer !== null) rust(answer);
    }], [/re-arms by itself the moment a tool its redirect names answers again/, async (w) => {
      if (await w.call('read_file', { path: 'a.rs' }) !== null) assert.ok((await w.ask({ ...w.input, cwd: `${w.root}/b9` })).deny);
    }]] },
  { name: 'Codex', from: 'codex: Read deny with the codex footer', files: ['proj/a.rs'], effects: IN_RUST, fill: { NAME: 'Serialize' } },
  { name: 'Codex, a subagent', from: 'codex: Read deny by a subagent', files: ['proj/a.rs'], effects: IN_RUST, fill: { NAME: 'Serialize' } },
  { name: 'Codex, the third redirect in a row', from: 'breaker: codex wording on the warning and the stand-down', step: 3, files: ['b4/a.rs'], advice: true,
    before: async (w) => { for (const n of [1, 2, 3]) await w.ask({ ...w.input, cwd: `${w.root}/b${n}` }); }, none: /If none is, tell the user/ },

  { name: 'git in a repository with worktrees', from: 'worktree-ambiguous commit is refused without codescout too' },
  { name: 'git in a repository with worktrees, through run_command', from: 'worktree guard with codescout present' },
  ...['door guard: unquoted heredoc into codescout call', 'door guard: double-quoted JSON with a backtick', 'door guard: double-quoted --body with a dollar',
    'door guard: call and doc together name both examples'].map((from) => ({ name: from, from, before: withDoc,
    ways: [[/To expand on purpose, set every value at the start of the command \(`V=\$\(…\)`\), before the first heredoc, JSON or --body, and use only `\$V` after it; move other commands to their own call\./, async (w) => {
      const command = `V=$(printf set-first); codescout doc update ${w.doc} --body "$V"`;
      await w.passes({ ...w.input, tool_input: { command } });
      if (await w.run(command) !== null) assert.match(w.read('docs/known.md'), /set-first/);
    }], [/To run it as written anyway, use run_command with acknowledge_risk=true/, async (w) => {
      await w.passes({ ...w.input, tool_name: 'mcp__codescout__run_command', tool_input: { ...w.input.tool_input, acknowledge_risk: true } });
      // `codescout --version` after the text shows that the shell ran it.
      const answer = await w.call('run_command', { command: `${w.input.tool_input.command}\ncodescout --version`, acknowledge_risk: true });
      if (answer !== null) assert.match(answer, /codescout \d/);
    }]] })),
  ...['Bash', 'mcp__codescout__run_command'].map((tool_name) => ({ name: `the cleanup of an SDD plan through ${tool_name}`,
    setup: [{ git: 'proj' }, ...['progress.md', 'task-1-brief.md'].map((f) => ({ file: `proj/.superpowers/sdd/p/${f}`, content: f }))],
    ask: { cwd: '{ROOT}/proj', tool_name, tool_input: { command: 'rm -rf .superpowers/sdd/p' } },
    ways: [[/Copy progress\.md, task-\*-brief\.md and task-\*-report\.md that exist in (\S+) to (\S+) .*Commit those copies in (\S+), then retry cleanup/, async (w, [, source, to]) => {
      for (const f of readdirSync(source)) w.write(join(to, f), readFileSync(join(source, f), 'utf8'));
      w.git('add', 'docs');
      w.git('commit', '-qm', 'archive');
      await w.passes();
    }]] })),

  { name: 'a write in a worktree that is not activated', from: 'a codescout write in an unactivated worktree is refused',
    ways: [[/then retry this tool/, async (w) => { if (w.server) await w.passes(); }]] },
  { name: 'a relative path from a worktree', from: 'worktree guard refuses from inside the linked worktree', setup: [{ file: 'cfg/codescout-active/ways-out', content: '{ROOT}/main' }],
    ask: { session_id: 'ways-out', tool_name: 'mcp__codescout__create_file', tool_input: { path: 'made.ts', content: TS } },
    ways: [[/pass workspace="([^"]+)" with this call/, async (w, [, workspace]) => {
      if (await w.call('create_file', { path: 'made.ts', content: TS, workspace }) !== null) assert.ok(w.exists('made.ts'), 'the file is in the worktree');
    }], [/or an absolute path: (\S+)/, (w, [, path]) => w.call('create_file', { path, content: TS, overwrite: true })]] },
  { name: 'a relative path from a subagent that pinned a worktree', from: 'worktree-ambiguous commit is refused',
    ask: { agent_id: 'a1', tool_name: 'mcp__codescout__create_file', tool_input: { path: 'made.ts', content: TS } },
    before: (w) => w.ask({ ...w.input, tool_name: 'mcp__codescout__symbols', tool_input: { path: 'x', workspace: `${w.root}/main/.worktrees/feature` } }),
    ways: [[/repeat this call with workspace="([^"]+)"/, async (w, [, workspace]) => {
      if (await w.call('create_file', { path: 'made.ts', content: TS, workspace }) !== null) assert.ok(w.exists('.worktrees/feature/made.ts'), 'the file is in the worktree');
    }], [/If you mean the main checkout, pass workspace="([^"]+)"/, async (w, [, workspace]) => {
      if (await w.call('create_file', { path: 'made.ts', content: TS, workspace }) !== null) assert.ok(w.exists('made.ts'), 'the file is in the main checkout');
    }]] },
  { name: 'a write by a read-only subagent', setup: [{ git: 'proj' }], none: /Describe the change in your answer and let the agent that dispatched you make it/,
    ask: { cwd: '{ROOT}/proj', agent_id: 'a1', agent_type: 'Explore', tool_name: 'mcp__codescout__create_file', tool_input: { path: 'made.ts', content: TS } } },
  { name: 'a rule of the constitution', from: 'a constitution rule denies the first edit with the rule text, once per session',
    ways: [[/If it follows the rule, send the same call again\. If not, change it first\./, (w) => w.passes()]] },
  { name: 'an edit of a file with changes', setup: [{ git: 'proj' }, { file: 'proj/README.md', content: 'changed' }], advice: true, none: /this is\na check, not a refusal/,
    ask: { cwd: '{ROOT}/proj', tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'README.md' } } },
];

// ---- sdd ----------------------------------------------------------------------------------------

const SPEC = (f) => `docs/superpowers/specs/2026-11-05-${f}-design.md`;
const PLAN = (f) => `docs/superpowers/plans/2026-11-05-${f}.md`;
const spec = (f, status) => ({ file: `proj/${SPEC(f)}`, content: `---\nstatus: ${status}\n---\nspec\n` });
const plan = (f, status, branch) => ({ file: `proj/${PLAN(f)}`, content: `---\nstatus: ${status}\n${branch ? `branch: ${branch}\n` : ''}---\n**Spec:** ${SPEC(f)}\n` });
const approved = (f, branch = `feat/${f}`) => [spec(f, 'approved'), plan(f, 'approved', branch)];
const sdd = (files = []) => [{ git: 'proj' }, { file: 'proj/.sdd/config.json', content: '{"enforcement":"strict"}' }, ...files];
const branches = (...names) => (w) => { for (const n of names) w.git('branch', n); };
const bash = (command) => ({ cwd: '{ROOT}/proj', tool_name: 'Bash', tool_input: { command } });
const write = (path, content = 'x') => ({ cwd: '{ROOT}/proj', tool_name: 'Write', tool_input: { file_path: `{ROOT}/proj/${path}`, content } });
// What /sdd:review leaves behind for a review that passed.
const review = (w, f) => w.write(join(w.cwd, `.git/sdd/approvals/${f}.report.json`), '{"outcome":"go","drift_outcome":"go"}');
// The user types what the text asks for, and the hook that reads it approves.
const approve = (w, what) => assert.match(w.user(`/sdd:approve ${what}`), /approved \(|plan done/);

const guards = [
  { name: 'sdd: a source write with no plan', setup: sdd(), ask: write('src/a.ts'),
    ways: [[/Write them, then ask the user to run \/sdd:approve/, async (w) => {
      for (const f of [spec('a', 'draft'), plan('a', 'draft')]) {
        await w.passes({ ...w.input, tool_input: { file_path: join(w.root, f.file), content: f.content } });
        w.write(join(w.root, f.file), f.content);
      }
      approve(w, 'spec a');
      approve(w, 'plan a');
      await w.passes();
    }]] },
  { name: 'sdd: a source write with no plan, in warn mode', setup: [...sdd(), { file: 'proj/.sdd/config.json', content: '{}' }], ask: write('src/a.ts'), advice: true, none: /ask the user to run \/sdd:approve/ },
  { name: 'sdd: a source write before the plan of the branch is approved', setup: sdd([spec('a', 'draft'), plan('a', 'draft', 'main')]), ask: write('src/a.ts'),
    ways: [[/ask the user to run \/sdd:approve/, async (w) => { approve(w, 'spec a'); approve(w, 'plan a'); await w.passes(); }]] },
  { name: 'sdd: a tool that approves a spec', setup: sdd([spec('a', 'draft')]), ask: write(SPEC('a'), '---\nstatus: approved\n---\nspec\n'),
    ways: [[/Ask the user to approve with \/sdd:approve/, (w) => { approve(w, 'spec a'); assert.match(w.read(SPEC('a')), /status: approved/); }]] },
  { name: 'sdd: a doc call that approves a spec', setup: sdd([spec('a', 'draft')]), ask: bash(`codescout call doc '{"action":"update","id":"x","patch":{"status":"approved"}}'`),
    ways: [[/Ask the user to approve with \/sdd:approve/, (w) => { approve(w, 'spec a'); assert.match(w.read(SPEC('a')), /status: approved/); }]] },
  { name: 'sdd: a write of an approval record', setup: sdd(approved('a')), before: branches('feat/a'), ask: write('.git/sdd/approvals/a.review.json', '{}'),
    ways: [[/recorded only through \/sdd:approve/, (w) => { review(w, 'a'); approve(w, 'review a'); assert.ok(w.exists('.git/sdd/approvals/a.review.json')); }]] },
  { name: 'sdd: a command that writes an approval record', setup: sdd(approved('a')), before: branches('feat/a'), ask: bash('touch .git/sdd/approvals/a.review.json'),
    ways: [[/Ask the user to run \/sdd:approve review <feature>/, (w) => { review(w, 'a'); approve(w, 'review a'); assert.ok(w.exists('.git/sdd/approvals/a.review.json')); }]] },
  { name: 'sdd: a merge with no review', setup: sdd(approved('a')), before: branches('feat/a'), ask: bash('git merge feat/a'),
    ways: [[/Ask the user to run \/sdd:approve (review a)\./, async (w, [, what]) => { review(w, 'a'); approve(w, what); await w.passes(); }]] },
  { name: 'sdd: a commit after the branch was merged and deleted', setup: sdd(approved('a')), ask: bash('git commit -m x'),
    before: async (w) => { branches('feat/a')(w); review(w, 'a'); approve(w, 'review a'); w.git('branch', '-D', 'feat/a'); },
    ways: [[/otherwise restore the branch/, async (w) => { w.git('branch', 'feat/a'); await w.passes(); w.git('branch', '-D', 'feat/a'); }],
      [/ask the user to run \/sdd:approve (done a);/, async (w, [, what]) => { approve(w, what); await w.passes(); }]] },
  { name: 'sdd: a merge of commits that came after the review', setup: sdd(approved('a')), ask: bash('git merge feat/a'),
    before: (w) => {
      branches('feat/a')(w); review(w, 'a'); approve(w, 'review a');
      w.git('checkout', '-q', 'feat/a'); w.git('commit', '--allow-empty', '-qm', 'later'); w.git('checkout', '-q', 'main');
    },
    ways: [[/re-run the review, then ask the user to run \/sdd:approve (review a)\./, async (w, [, what]) => { review(w, 'a'); approve(w, what); await w.passes(); }]] },
  { name: 'sdd: a commit on the base branch with two plans', setup: sdd([...approved('a'), ...approved('b')]), before: branches('feat/a', 'feat/b'), ask: bash('git commit -m x'),
    ways: [[/a, b have none: ask the user to run \/sdd:approve (review a) and \/sdd:approve (review b)\./, async (w, [, ...what]) => {
      for (const f of ['a', 'b']) review(w, f);
      for (const x of what) approve(w, x);
      await w.passes();
    }]] },
  { name: 'sdd: a merge of a branch that none of two plans names', setup: sdd([...approved('a'), ...approved('b')]), before: branches('feat/a', 'feat/b', 'topic'), ask: bash('git merge topic'),
    ways: [[/Exactly one of them must name the feature branch you integrate, never main, in its `branch:`\. Then ask the user to run \/sdd:approve review <feature>/, async (w) => {
      await w.passes({ ...w.input, tool_name: 'Edit', tool_input: { file_path: join(w.cwd, PLAN('a')), old_string: 'branch: feat/a', new_string: 'branch: topic' } });
      w.write(join(w.cwd, PLAN('a')), plan('a', 'approved', 'topic').content);
      review(w, 'a');
      approve(w, 'review a');
      await w.passes();
    }]] },
  { name: 'sdd: gh pr merge on the base branch with two plans', setup: sdd([...approved('a'), ...approved('b')]), before: branches('feat/a', 'feat/b'), ask: bash('gh pr merge 12'),
    ways: [[/\(run `gh` on that branch\)\. Then ask the user to run \/sdd:approve review <feature>/, async (w) => {
      w.git('checkout', '-q', 'feat/a');
      review(w, 'a');
      approve(w, 'review a');
      await w.passes();
    }]] },
];

// What the user reads after an approval that the hook did not take. `then` is what the text asks for.
const intake = (name, prompt, files, phrase, then) => ({ name: `sdd: /sdd:approve ${name}`, setup: sdd(files), ask: { cwd: '{ROOT}/proj' }, prompt: `/sdd:approve ${prompt}`,
  ...(typeof then === 'function' ? { ways: [[phrase, then]] } : { none: phrase }) });
const draft = [spec('a', 'draft'), plan('a', 'draft')];
const approvals = [
  intake('spec, a path elsewhere', 'spec docs/a.md', draft, /is not inside docs\/superpowers\/specs\//, (w) => approve(w, `spec ${SPEC('a')}`)),
  intake('plan, a path elsewhere', 'plan docs/a.md', [spec('a', 'approved'), plan('a', 'draft')], /is not inside docs\/superpowers\/plans\//, (w) => approve(w, `plan ${PLAN('a')}`)),
  intake('spec, a bad name', 'spec a..b', draft, /expected a feature slug or a path/, (w) => approve(w, 'spec a')),
  intake('plan, a bad name', 'plan a..b', [spec('a', 'approved'), plan('a', 'draft')], /expected a feature slug or a path/, (w) => approve(w, 'plan a')),
  intake('spec, an unknown name', 'spec z', draft, /No spec found for "z"\. Nothing was written/),
  intake('spec, approved already', 'spec a', approved('a'), /its status \(approved\) is not draft\. Nothing was written/),
  intake('spec, two of one name', 'spec a', [spec('a', 'draft'), { file: 'proj/docs/superpowers/specs/2026-11-06-a-design.md', content: '---\nstatus: draft\n---\n' }], /is draft: (\S+), \S+ Pass the path of the one you mean/,
    (w, [, path]) => approve(w, `spec ${path}`)),
  intake('plan, before its spec', 'plan a', draft, /Run \/sdd:approve (spec a) first/, (w, [, first]) => { approve(w, first); approve(w, 'plan a'); }),
  intake('review, a bad name', 'review a..b', approved('a'), /a plain slug is required/, (w) => { review(w, 'a'); approve(w, 'review a'); }),
  intake('review, before the review', 'review a', approved('a'), /Run the review command first/, (w) => { review(w, 'a'); approve(w, 'review a'); }),
  { ...intake('without .sdd', 'spec a', draft, /Run \/sdd-init first/, (w) => { w.write(join(w.cwd, '.sdd/config.json'), '{}'); approve(w, 'spec a'); }), setup: [{ git: 'proj' }, ...draft] },
  { ...intake('where a write fails', 'review a', approved('a'), /failed: .*Nothing further was written/), before: (w) => {
    review(w, 'a');
    w.write(join(w.cwd, '.git/sdd/approvals/a.review.json/x'), ''); // a folder where the record goes
  } },
];

export const CASES = [...companion, ...guards, ...approvals];

// Files and functions that say something and refuse no call, with the reason. A file here runs on an event that cannot refuse.
export const SAYS_NO_REFUSAL = [
  ['codescout-companion/hooks/core/post-tool.mjs', 'runs after the call'],
  ['codescout-companion/hooks/core/review-range.mjs', 'runs after the call'],
  ['codescout-companion/hooks/core/read-reply.mjs', 'reads an answer of codescout; the sentence is a pattern'],
  ['codescout-companion/hooks/core/agent-hooks.mjs buildDirective', 'text added to the prompt of a subagent; the call runs'],
  ['sdd/hooks/session-start.mjs', 'runs at the start of a session'],
  ['sdd/hooks/subagent-inject.mjs', 'runs at the start of a subagent'],
  ['sdd/hooks/lib.mjs loadConfig', 'an error that the function catches itself'],
];
