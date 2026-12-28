import { expect, mock, test } from 'claude-code/testing'
import { FIXTURES, RECORDED } from './fixtures.generated'
import { BOX_BRIEF, TOOL_NAME } from '../hooks/box-tool'

// Nothing sits beneath the plugin: each `on` here stands for codescout (`mcp.call`), for the host
// (`session.cwd`, `process.run`, `fs.read`) or for the engine and the guard (`tool.call`).
// The beneath `tool.call` answers with a deny, so a call the mod passes on shows as FALLTHROUGH.

const FALLTHROUGH = 'beneath'
const HOME = '/home/u'
const ok = (text: string) => ({ value: { content: [{ type: 'text', text }], isError: false } })

type Opts = {
  beneath?: any
  cwd?: string
  // the text of .claude/codescout-companion.json; null = file absent
  config?: string | null
  // the text of .claude/codescout-routing.json; null = file absent
  routing?: string | null
  // false = HOME and USERPROFILE are unset: the redirect stands aside
  env?: boolean
  // the variables $.env.get answers (in place of HOME alone)
  vars?: Record<string, string>
  // text of any other file the mod reads (the old content of a Write or Edit target)
  files?: Record<string, string>
  // what a process the mod starts answers (a REPL script's shell call); 'throw' = it cannot start
  run?: (argv: readonly string[]) => { exitCode: number; stdout: string; stderr?: string } | 'throw'
}

function setup(on: any, o: Opts = {}) {
  // every process the mod starts: the redirect starts none
  const runs: string[][] = []
  const inits: Array<{ timeoutMs?: number; env?: Record<string, string>; cwd?: string }> = []
  on('session.cwd', () => {
    if (o.cwd === 'throw') throw new Error('no cwd')
    return { value: o.cwd ?? '/proj' }
  })
  // where the session started; `session.cwd` is a subagent's own folder inside its call
  on('session.root', () => ({ value: '/proj' }))
  mock.env(on, o.env === false ? {} : (o.vars ?? { HOME }))
  on('session.id', () => ({ value: 'sess-1' }))
  on('process.run', (_: unknown, e: { argv: readonly string[]; init?: { timeoutMs?: number; env?: Record<string, string>; cwd?: string } }) => {
    runs.push([...e.argv])
    inits.push({ timeoutMs: e.init?.timeoutMs, env: e.init?.env, cwd: e.init?.cwd })
    const got = o.run?.(e.argv)
    if (got === 'throw') throw new Error('spawn bash ENOENT')
    if (got) return { value: { exitCode: got.exitCode, stdout: got.stdout, stderr: got.stderr ?? '' } }
    return { value: { exitCode: 1, stdout: '', stderr: 'no process expected' } }
  })
  on('fs.read', (_: unknown, e: { path: string }) => {
    const text = e.path.endsWith('/.claude/codescout-companion.json')
      ? o.config
      : e.path.endsWith('/.claude/codescout-routing.json')
        ? o.routing
        : (o.files ?? {})[e.path]
    if (text === undefined || text === null) throw new Error('ENOENT')
    return { value: text }
  })
  on('tool.call', () => o.beneath ?? { deny: FALLTHROUGH })
  return { runs, inits }
}

test('Read of any non-exempt file is answered by read_file, header stripped', async ($, on) => {
  const seen: Array<Record<string, unknown>> = []
  setup(on)
  on('mcp.call', (_, e) => {
    seen.push({ tool: e.tool, ...e.args })
    return ok('3 lines\n\nalpha\nbeta\ngamma')
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt', offset: 1, limit: 3 })

  expect(seen).toEqual([{ tool: 'read_file', path: '/x/notes.txt', offset: 1, limit: 3 }])
  expect(r.result.file.content).toBe('alpha\nbeta\ngamma')
  expect(r.result.file.numLines).toBe(3)
  expect(r.result.file.totalLines).toBe(3)
  expect(r.context[0]).toContain('native Read ran as codescout read_file(path="/x/notes.txt", offset=1, limit=3)')
  expect(r.context[0]).toContain('Call it directly')
})

// The recorded session (scripts/record-hook-payloads.py): the native tools answered, and codescout was asked for the same.
// {path: type} of a value, a list as [].
function typesOf(v: any, path = ''): Record<string, string> {
  if (Array.isArray(v)) return Object.assign({ [path]: 'array' }, ...v.map(x => typesOf(x, `${path}[]`)))
  if (v && typeof v === 'object') return Object.assign({}, ...Object.entries(v).map(([k, x]) => typesOf(x, `${path}.${k}`)))
  return { [path]: v === null ? 'null' : typeof v }
}
const { tool_use_id: _id, ...wholeRead } = RECORDED['read'].call
const { tool_use_id: _id2, ...rangeRead } = RECORDED['read-range'].call

test('Read: the whole file is the same record as the native Read gives', async ($, on) => {
  setup(on)
  on('mcp.call', () => ({ value: RECORDED['host']['mcp.call'].read_file }))

  const r: any = await $.tool.call(wholeRead)

  expect(r.result).toEqual(RECORDED['read'].result.result)
})

test('Read: a range is the same record as the native Read gives, but for the length of the file', async ($, on) => {
  setup(on)
  on('mcp.call', () => ({ value: RECORDED['host']['mcp.call'].read_file_range }))

  const r: any = await $.tool.call(rangeRead)

  const native = RECORDED['read-range'].result.result
  expect(r.result).toEqual({ ...native, file: { ...native.file, totalLines: 3 } })
})

test('Bash, Write and Edit answer with the fields of the native result, but for those named here', async ($, on) => {
  const note = RECORDED['edit'].call.file_path
  const files: Record<string, string> = {}
  setup(on, { files })
  on('mcp.call', (_, e) => (e.tool === 'run_command' ? { value: RECORDED['host']['mcp.call'].run_command } : ok('{"status":"ok"}')))
  const answer = async (name: string, more = {}) => ((await $.tool.call({ ...RECORDED[name].call, ...more })) as any).result

  const got: Record<string, any> = { 'bash-pass': await answer('bash-pass'), write: await answer('write', { tool_use_id: 'repl_1' }) }
  files[note] = 'hello'
  got.edit = await answer('edit', { tool_use_id: 'repl_2' })

  const left: Record<string, string[]> = { 'bash-pass': ['.isImage', '.noOutputExpected'], write: [], edit: [] }
  for (const name of Object.keys(got)) {
    const native = typesOf(RECORDED[name].result.result)
    expect(native, name).toMatchObject(typesOf(got[name]))
    expect(Object.keys(native).filter(k => !(k in typesOf(got[name]))), name).toEqual(left[name])
  }
})

test('Read: an offset alone asks for as many lines as the native Read gives', async ($, on) => {
  setup(on)
  const asked: any[] = []
  on('mcp.call', (_, e) => (asked.push(e.args), { value: RECORDED['host']['mcp.call'].read_file_range }))

  await $.tool.call({ tool: 'Read', file_path: '/x/lines.txt', offset: 2 })
  await $.tool.call({ tool: 'Read', file_path: '/x/lines.txt', offset: 2, limit: 7 })
  await $.tool.call({ tool: 'Read', file_path: '/x/lines.txt' })

  expect(asked).toEqual([{ path: '/x/lines.txt', offset: 2, limit: 2000 }, { path: '/x/lines.txt', offset: 2, limit: 7 }, { path: '/x/lines.txt' }])
})

// hooks/core/read-reply.test.mjs holds the forms of the reply; here: what reaches the agent of one that is cut, and of a refusal.
test('Read: the head of a long file is its first lines, and the agent is told that it is cut', async ($, on) => {
  setup(on)
  on('mcp.call', () => ({ value: RECORDED['host']['mcp.call'].read_file_head }))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/n300.txt' })

  expect(r.result.file).toMatchObject({ numLines: 200, startLine: 1, totalLines: 300 })
  expect(r.result.file.content.startsWith('1\n2\n')).toBe(true)
  expect(r.context.join('\n')).toContain('showing 200 of 300')
})

// `beneath` stands for the guard and the native Read.
test('Read: a refusal of codescout is no file content: the reason of codescout is given, with what came beside it', async ($, on) => {
  const [{ text: raw }] = RECORDED['host']['mcp.call'].read_file_past.content
  setup(on, { beneath: { deny: FALLTHROUGH, context: ['of the guard'] } })
  on('mcp.call', () => ({ value: { content: [{ type: 'text', text: raw }, { type: 'text', text: 'a guide' }], isError: false } }))

  const refused: any = await $.tool.call({ tool: 'Read', file_path: '/x/n300.txt', offset: 900, limit: 2 })

  expect(refused.deny).toBe(raw)
  expect(refused.result).toBeUndefined()
  expect(refused.context).toEqual(['of the guard', 'a guide'])
})

test('Read: a file that codescout does not read and the native Read does is the native answer', async ($, on) => {
  const beneath = { result: { type: 'text', file: { filePath: '/x/a.bin2', content: 'native', numLines: 1, startLine: 1, totalLines: 1 } } }
  setup(on, { beneath })
  on('mcp.call', () => ({ value: RECORDED['host']['mcp.call'].read_file_past }))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.bin2' })

  expect(r.result).toEqual(beneath.result)
  expect(r.deny).toBeUndefined()
})

// codescout may add a block after its reply (a guide, on the first call of a session). The block is not the file.
test('Read: a block codescout adds after its reply goes to the context, never into the file content', async ($, on) => {
  setup(on)
  const guide = '<!-- auto-injected get_guide("read") -->\nGuide text that is not the file.'
  on('mcp.call', () => ({ value: { content: [{ type: 'text', text: '444 lines\n\nalpha\nbeta' }, { type: 'text', text: guide }], isError: false } }))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt', offset: 1, limit: 2 })

  expect(r.result.file.content).toBe('alpha\nbeta')
  expect(r.result.file.numLines).toBe(2)
  expect(r.context.join('\n')).toContain('Guide text that is not the file.')
})

test('Read of an exempt path goes on: config dir, image, skill payload, harness output, scratchpad', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok('never'))

  for (const p of ['/home/u/.claude/settings.json', '/x/a.png', '/x/skills/foo/SKILL.md', '/t/tool-results/a', '/tmp/claude-1000/s/593910243387/scratchpad/a.txt']) {
    const r: any = await $.tool.call({ tool: 'Read', file_path: p })
    expect(r.deny, p).toBe(FALLTHROUGH)
  }
})

test('Read in the scratchpad is answered when the session works inside a scratchpad', async ($, on) => {
  const clone = '/tmp/claude-1000/s/593910243387/scratchpad/clone'
  setup(on, { cwd: clone })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${clone}/src/a.rs` })

  expect(r.result.file.content).toBe('x')
})

test('block_reads false: the main agent goes on, a subagent is answered', async ($, on) => {
  setup(on, { config: '{"block_reads": false}' })
  on('mcp.call', () => ok('3 lines\n\nx'))

  const main: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })
  const sub: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs', agentId: 'agent-1' } as any)

  expect(main.deny).toBe(FALLTHROUGH)
  expect(sub.result.file.content).toBe('x')
})

test('block_reads "false" as a string, and the routing file, both opt the main agent out', async ($, on) => {
  setup(on, { config: null, routing: '{"block_reads": "false"}' })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('a config file that is not JSON leaves the redirect on', async ($, on) => {
  setup(on, { config: 'not json' })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })

  expect(r.result.file.content).toBe('x')
})

test('when HOME cannot be read the mod does not redirect: the guard decides', async ($, on) => {
  const { runs } = setup(on, { env: false })
  on('mcp.call', () => ok('never'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })
  const again: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })

  expect(r.deny).toBe(FALLTHROUGH)
  expect(again.deny).toBe(FALLTHROUGH)
  expect(runs).toEqual([])
})

test('a redirected call starts no process: HOME comes from $.env.get', async ($, on) => {
  const { runs } = setup(on)
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })
  const again: any = await $.tool.call({ tool: 'Read', file_path: '/x/b.rs' })

  expect(r.result.file.content).toBe('x')
  expect(again.result.file.content).toBe('x')
  expect(runs).toEqual([])
})

test('the home is HOME, else USERPROFILE; CLAUDE_CONFIG_DIR is exempt as a config dir', async ($, on) => {
  setup(on, { vars: { USERPROFILE: 'C:\\Users\\u', CLAUDE_CONFIG_DIR: '/cfgdir' } })
  on('mcp.call', () => ok('1 line\n\nx'))

  const home: any = await $.tool.call({ tool: 'Read', file_path: 'C:\\Users\\u\\.claude\\settings.json' })
  const cfg: any = await $.tool.call({ tool: 'Read', file_path: '/cfgdir/settings.json' })
  const src: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })

  expect(home.deny).toBe(FALLTHROUGH)
  expect(cfg.deny).toBe(FALLTHROUGH)
  expect(src.result.file.content).toBe('x')
})

test('a codescout error falls through to the next hook', async ($, on) => {
  setup(on)
  on('mcp.call', () => ({ value: { content: [{ type: 'text', text: 'boom' }], isError: true } }))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/a.rs' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('Grep: any non-exempt path is answered, native names mapped; a config dir goes on', async ($, on) => {
  const seen: Array<Record<string, unknown>> = []
  setup(on)
  on('mcp.call', (_, e) => {
    seen.push({ tool: e.tool, ...e.args })
    return ok('2 matches')
  })

  const a: any = await $.tool.call({
    tool: 'Grep',
    pattern: 'foo',
    path: '/anywhere/src',
    '-i': true,
    head_limit: 5,
  } as any)
  const b: any = await $.tool.call({ tool: 'Grep', pattern: 'foo', path: '/home/u/.claude/plugins' } as any)

  expect(seen).toEqual([
    { tool: 'grep', pattern: 'foo', path: '/anywhere/src', ignore_case: true, limit: 5 },
  ])
  expect(a.result.content).toBe('2 matches')
  expect(a.context[0]).toContain('native Grep ran as codescout grep(pattern="foo", path="/anywhere/src", ignore_case=true, limit=5)')
  expect(b.deny).toBe(FALLTHROUGH)
})

test('Grep files_with_matches: filenames and numFiles come from the codescout file list', async ($, on) => {
  setup(on)
  on('mcp.call', () =>
    ok('4 matches in 3 files\nHidden paths at the search root were not searched: .buddy/.\n      2  hooks/core/pre-tool.mjs\n      1  hooks/core/pre-tool.test.mjs\n      1  hooks/register.ts\n'),
  )

  const r: any = await $.tool.call({ tool: 'Grep', pattern: 'x', path: '/anywhere/src', output_mode: 'files_with_matches' } as any)
  const c: any = await $.tool.call({ tool: 'Grep', pattern: 'x', path: '/anywhere/src' } as any)

  expect(r.result.filenames).toEqual(['hooks/core/pre-tool.mjs', 'hooks/core/pre-tool.test.mjs', 'hooks/register.ts'])
  expect(r.result.numFiles).toBe(3)
  expect(r.result.mode).toBe('files_with_matches')
  expect(r.result.content).toContain('4 matches in 3 files')
  expect(c.result.filenames).toEqual([]) // content mode: no list
})

test('Grep with no path is answered', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok('1 match'))

  const r: any = await $.tool.call({ tool: 'Grep', pattern: 'foo' } as any)

  expect(r.result.content).toBe('1 match')
})

test('Glob: answered with the paths from tree; a config-dir pattern goes on', async ($, on) => {
  const seen: Array<Record<string, unknown>> = []
  setup(on)
  on('mcp.call', (_, e) => {
    seen.push({ tool: e.tool, ...e.args })
    return ok('/x/a.rs\n/x/b.rs\n')
  })

  const a: any = await $.tool.call({ tool: 'Glob', pattern: '**/*.rs' } as any)
  const b: any = await $.tool.call({ tool: 'Glob', pattern: '/home/u/.claude-kat/**/*.json' } as any)

  expect(seen).toEqual([{ tool: 'tree', glob: '**/*.rs' }])
  expect(a.result.filenames).toEqual(['/x/a.rs', '/x/b.rs'])
  expect(a.context[0]).toContain('native Glob ran as codescout tree(glob="**/*.rs")')
  expect(b.deny).toBe(FALLTHROUGH)
})

// `tree` matches its glob below `path`: a pattern with a fixed start sent as the glob finds nothing.
test('Glob: the fixed start of an absolute or ../ pattern goes to tree as the path', async ($, on) => {
  const seen: any[] = []
  const agent = { agentId: 'a1' }
  setup(on, { cwd: '/work/agent-wt' })
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'general-purpose', description: 'd', status: 'running', cwd: '/work/agent-wt' }] }))
  on('mcp.call', (_, e) => (seen.push(e.args), ok('/x/a.ts\n1 files')))

  for (const [call, args] of [
    [{ pattern: '/proj/**/*.ts' }, { glob: '**/*.ts', path: '/proj' }],
    [{ pattern: '/proj/src/a.ts', path: '/x' }, { glob: 'a.ts', path: '/proj/src' }],
    [{ pattern: '/proj/{a,b}/*.ts' }, { glob: '{a,b}/*.ts', path: '/proj' }],
    [{ pattern: '/proj/src/' }, { glob: '*', path: '/proj/src' }],
    [{ pattern: 'src/' }, { glob: 'src/*' }],
    [{ pattern: '../other/*.ts' }, { glob: '*.ts', path: '../other' }],
    [{ pattern: '../other/*.ts', path: '/x/y' }, { glob: '*.ts', path: '/x/other' }],
    [{ pattern: '/proj/**/*.ts', ...agent }, { glob: '**/*.ts', path: '/proj' }],
    [{ pattern: '../other/*.ts', ...agent }, { glob: '*.ts', path: '/work/other' }],
    [{ pattern: 'app/\\[id\\]/*.ts' }, { glob: 'app/\\[id\\]/*.ts' }],
  ] as const) {
    await $.tool.call({ tool: 'Glob', ...call } as any)
    const { glob, path } = seen.pop()
    expect({ glob, path }).toEqual({ path: undefined, ...args })
  }
})

test('Bash: a simple read-only command shows codescout run_command and its own reply', async ($, on) => {
  const reply = JSON.stringify({ exit_code: 0, stdout: 'hello\n', stderr: '' })
  setup(on)
  on('mcp.call', () => ok(reply))

  const a: any = await $.tool.call({ tool: 'Bash', command: 'echo hello' })

  expect(a.result).toEqual({ stdout: reply, stderr: '', interrupted: false })
  expect(a.context[0]).toContain('native Bash ran as codescout run_command(command="echo hello", timeout_secs=120)')
  expect(a.context[0]).toContain('Bash is not used here')
})

// The redirect answers Bash without the hook that follows a call, so it runs this check itself.
test('Bash: a review package that holds commits of another session is named on the redirected call', async ($, on) => {
  const commit = (sha: string, subject: string, session: string) =>
    `commit ${sha.repeat(40)}\nAuthor: T <t@example.com>\nDate:   now\n\n    ${subject}\n    \n    Session-Id: ${session}\n\n`
  const pkg = (peer: string) =>
    `# Review package: x..y\n\n## Commits\n${commit('a', 'peer work', peer)}${commit('b', 'my work', 'sess-1')}\n## Files changed\n`
  setup(on, { files: { '/r/mixed.diff': pkg('sess-2'), '/r/own.diff': pkg('sess-1') } })
  // modIo starts from session.info; setup does not answer it
  on('session.info', () => ({ value: { platform: 'linux', transcriptPath: '' } }))
  on('mcp.call', (_, e) =>
    ok(JSON.stringify({ exit_code: 0, stdout: `wrote /r/${String(e.args.command).split(' ').pop()}.diff: 2 commit(s), 9 bytes\n`, stderr: '' })),
  )

  const mixed: any = await $.tool.call({ tool: 'Bash', command: 'bash review-package p a b mixed' })
  const own: any = await $.tool.call({ tool: 'Bash', command: 'bash review-package p a b own' })

  expect(mixed.context.length).toBe(2)
  expect(mixed.context[0]).toContain('native Bash ran as codescout run_command')
  expect(mixed.context[1]).toContain('[cs-hint] This review package holds commits of other sessions, 1 of 2:')
  expect(mixed.context[1]).toContain('aaaaaaaaa peer work (session sess-2)')
  expect(own.context.length).toBe(1)
})

// Any other command (chaining, pipes, jq, make) is answered by run_command too.
for (const command of ['echo a && echo b', 'echo a; uname -sr', 'jq -r .version package.json', 'ls | wc -l', 'make']) {
  test(`Bash: ${command} is answered by run_command`, async ($, on) => {
    const seen: Array<Record<string, unknown>> = []
    const reply = JSON.stringify({ exit_code: 0, stdout: 'x\n', stderr: '' })
    setup(on)
    on('mcp.call', (_, e) => {
      seen.push({ tool: e.tool, ...e.args })
      return ok(reply)
    })

    const r: any = await $.tool.call({ tool: 'Bash', command })

    expect(seen).toEqual([{ tool: 'run_command', command, timeout_secs: 120 }])
    expect(r.result).toEqual({ stdout: reply, stderr: '', interrupted: false })
  })
}

// Claude Code 2.1.358 names a script's call toolu_cc_<32 hex>; until 2.1.352 it was repl_<uuid>. The model's own is toolu_01….
test('a script call is known by both ids of Claude Code, and the call of the model is not one', async ($, on) => {
  setup(on, { run: () => ({ exitCode: 0, stdout: 'whole\n' }) })
  on('mcp.call', () => ok('1 line\n\nx'))

  for (const id of ['repl_0f', 'toolu_cc_a648f60549514b1']) {
    const b: any = await $.tool.call({ tool: 'Bash', command: 'git log', tool_use_id: id } as any)
    expect(b.result?.stdout, id).toBe('whole\n')
    const w: any = await $.tool.call({ tool: 'Write', file_path: '/x/new.txt', content: 'x', tool_use_id: id } as any)
    expect(w.deny, id).toBe(undefined)
  }
  const w: any = await $.tool.call({ tool: 'Write', file_path: '/x/new.txt', content: 'x', tool_use_id: 'toolu_015C7aEazLEcHnq1Pj' } as any)
  expect(w.deny).toBe(FALLTHROUGH)
})

// A call made by a REPL script (tool_use_id repl_<uuid>) is run in a process of its own, and `$` reads the whole output:
// run_command would cut a long one into a buffer, and a script that splits the text would go on with the head.
// The model's own call goes through run_command, as before.
test('Bash: a REPL script call is run for the script and gets the whole output; the model call goes through run_command', async ($, on) => {
  const long = 'x'.repeat(10000) + '\n'
  const { runs } = setup(on, { run: () => ({ exitCode: 0, stdout: long, stderr: 'warn\n' }) })
  const seen: unknown[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' }))
  })

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'git log', tool_use_id: 'repl_1' } as any)
  const model: any = await $.tool.call({ tool: 'Bash', command: 'git log', tool_use_id: 'toolu_1' } as any)

  expect(runs).toEqual([['bash', '-c', 'git log']])
  expect(nested.result).toEqual({ stdout: long, stderr: 'warn\n', interrupted: false })
  expect(nested.context).toBeUndefined()
  expect(seen).toEqual(['run_command'])
  expect(model.result.stdout).toContain('@cmd_abc')
})

// A script's shell call waits up to ten minutes when it gives no timeout (as `$` documents), keeps a shorter timeout it
// gives, and sees the session id as the native Bash tool's shell does.
test('Bash: a REPL script call runs with the session id, ten minutes by default, and its own shorter timeout', async ($, on) => {
  const { inits } = setup(on, { run: () => ({ exitCode: 0, stdout: 'ok\n' }) })

  await $.tool.call({ tool: 'Bash', command: 'sleep 1', tool_use_id: 'repl_1' } as any)
  await $.tool.call({ tool: 'Bash', command: 'sleep 1', timeout: 3000, tool_use_id: 'repl_2' } as any)
  await $.tool.call({ tool: 'Bash', command: 'sleep 1', timeout: 900000, tool_use_id: 'repl_3' } as any)

  expect(inits.map(i => i.timeoutMs)).toEqual([600000, 3000, 600000])
  expect(inits.every(i => i.env?.CLAUDE_CODE_SESSION_ID === 'sess-1')).toBe(true)
})

// A process that cannot start, or that runs past the timeout, is an error for the script. The command is not run again
// through run_command: it may have started.
test('Bash: a REPL script call whose process fails is an error, and the command is not run a second time', async ($, on) => {
  const { runs } = setup(on, { run: () => 'throw' })
  const seen: unknown[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ exit_code: 0, stdout: 'ran\n', stderr: '' }))
  })

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: 'repl_1' } as any)

  expect(runs).toEqual([['bash', '-c', 'make']])
  expect(nested.deny).toContain('Exit code 1')
  expect(nested.deny).toContain('could not start')
  expect(seen).toEqual([])
})

// On Windows there is no bash: the script's call goes through run_command, and a buffered reply is an error for the
// script, with the head and the way to the rest, so it never reads a cut text as whole.
test('Bash: on Windows a REPL script call goes through run_command; a buffered reply is an error that names the way to the rest', async ($, on) => {
  let reply = JSON.stringify({ exit_code: 0, stdout: 'hello\n', stderr: '' })
  const { runs } = setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', () => ok(reply))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'echo hello', tool_use_id: 'repl_1' } as any)
  reply = JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' })
  const buffered: any = await $.tool.call({ tool: 'Bash', command: 'git log', tool_use_id: 'repl_2' } as any)

  expect(runs).toEqual([])
  expect(nested.result.stdout).toBe('hello\n')
  expect(buffered.result).toBeUndefined()
  expect(buffered.deny.startsWith('Exit code 1\nhead of it')).toBe(true)
  expect(buffered.deny).toContain('[output cut:')
  expect(buffered.deny).toContain("tools.mcp__codescout__read_file({path: '@cmd_abc', start_line: 1, end_line: 1500})")
  expect(buffered.deny).toContain("tools.mcp__codescout__run_command({command: 'grep PAT @cmd_abc'})")
  expect(buffered.deny).toContain("file('/tmp/out.txt').text()")
})

// A buffered reply is read to the end for the script: the buffer is paged (read_file, 2000 lines a page) and the script gets
// the whole output, as native Bash gives it. The stderr is the reply's own, the buffer holds stdout.
const pagesOf = (pages: string[]) => {
  const reads: Array<Record<string, unknown>> = []
  return { reads, answer: (e: any) => (e.tool === 'read_file' ? (reads.push(e.args), ok(pages[reads.length - 1] ?? 'no page')) : null) }
}
test('Bash: on Windows a REPL script call whose output is buffered gets the whole output, read page by page', async ($, on) => {
  const p = pagesOf([
    '5 lines\n\n1\n2\n3\n  [3 of 5 lines shown]\n  Next: read_file("@cmd_abc", start_line=4, end_line=2003)',
    '5 lines\n\n4\n5',
  ])
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', (_, e) => p.answer(e) ?? ok(JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: 'warn\n' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'git log', tool_use_id: 'repl_1' } as any)

  expect(p.reads).toEqual([
    { path: '@cmd_abc', start_line: 1, end_line: 2000 },
    { path: '@cmd_abc', start_line: 4, end_line: 2003 },
  ])
  expect(nested.deny).toBeUndefined()
  expect(nested.result).toEqual({ stdout: '1\n2\n3\n4\n5\n', stderr: 'warn\n', interrupted: false })
})

test('Bash: a failed command with a buffered output is an error whose text is the whole output and the stderr', async ($, on) => {
  const p = pagesOf(['2 lines\n\nfirst\nsecond'])
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', (_, e) => p.answer(e) ?? ok(JSON.stringify({ exit_code: 3, output_id: '@cmd_abc', stdout: 'head of it', stderr: 'boom\n' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'make test', tool_use_id: 'repl_1' } as any)

  expect(nested.deny).toBe('Exit code 3\nfirst\nsecond\nboom\n')
})

test('Bash: a buffered output of one line is read whole', async ($, on) => {
  const p = pagesOf(['1 line\n\nall of it'])
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', (_, e) => p.answer(e) ?? ok(JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'all', stderr: '' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'cat one', tool_use_id: 'repl_1' } as any)

  expect(nested.result?.stdout).toBe('all of it\n')
})

// A line wider than the inline budget is cut by read_file, and the cut shows in the page. A script must not read it as
// whole: the reply is the cut note, with the head and the way to the rest.
test('Bash: a buffered output with a line past the inline budget keeps the cut note', async ($, on) => {
  const p = pagesOf(['2 lines\n\nxxxx\n…[truncated: this line is wider than the inline budget]\n\n  A single line is wider.\n  [1 of 2 lines shown]\n  Next: read_file("@cmd_abc", start_line=2, end_line=2000)'])
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', (_, e) => p.answer(e) ?? ok(JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'git show HEAD:big.json', tool_use_id: 'repl_1' } as any)

  expect(nested.result).toBeUndefined()
  expect(nested.deny.startsWith('Exit code 1\nhead of it')).toBe(true)
  expect(nested.deny).toContain('[output cut:')
})

// The pages are capped: an output of more than 60 pages is the cut note, and the buffer is read 60 times and no more.
test('Bash: an output of more than 60 pages is cut to the note after 60 reads', async ($, on) => {
  let reads = 0
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', (_, e) => {
    if (e.tool !== 'read_file') return ok(JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' }))
    reads++
    const from = Number(e.args.start_line)
    return ok(`999999 lines\n\nline\n  [2000 of 999999 lines shown]\n  Next: read_file("@cmd_abc", start_line=${from + 2000}, end_line=${from + 3999})`)
  })

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'seq 1 999999', tool_use_id: 'repl_1' } as any)

  expect(reads).toBe(60)
  expect(nested.deny.startsWith('Exit code 1\nhead of it')).toBe(true)
  expect(nested.deny).toContain('[output cut:')
})

// The pending_ack test reads the field of the reply. stdout is the command's own output, and a file that mentions
// pending_ack is not an acknowledgement request.
test('Bash: output that mentions pending_ack is the command\'s output, not an ack request', async ($, on) => {
  const reply = JSON.stringify({ exit_code: 0, stdout: 'a note on a "pending_ack": "@ack_1" field\n', stderr: '' })
  setup(on, { run: () => ({ exitCode: 0, stdout: 'a note on a "pending_ack": "@ack_1" field\n' }) })
  on('mcp.call', () => ok(reply))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'git show HEAD:note.md', tool_use_id: 'repl_1' } as any)
  const model: any = await $.tool.call({ tool: 'Bash', command: 'git show HEAD:note.md', tool_use_id: 'toolu_1' } as any)

  expect(nested.deny).toBeUndefined()
  expect(nested.result.stdout).toBe('a note on a "pending_ack": "@ack_1" field\n')
  expect(model.deny).toBeUndefined()
})

test('Bash: a background call and a pending_ack go on to the guard', async ($, on) => {
  let reply: any = ok(JSON.stringify({ exit_code: 0, stdout: '', stderr: '' }))
  setup(on)
  on('mcp.call', () => reply)

  const bg: any = await $.tool.call({ tool: 'Bash', command: 'make', run_in_background: true })
  reply = ok(JSON.stringify({ pending_ack: '@ack_1', stdout: '' }))
  const ack: any = await $.tool.call({ tool: 'Bash', command: 'rm -rf build' })

  expect(bg.deny).toBe(FALLTHROUGH)
  expect(ack.deny).toBe(FALLTHROUGH)
})

// Claude Code answers a call whose server died with this reply; it does not throw (measured on 2.1.358).
// codescout marks a refusal from before the run with isError false.
const CLOSED = { value: { content: [{ type: 'text', text: 'Connection closed' }], isError: true } }
test('Bash: an isError reply to a sent call is outcome unknown, with its reason', async ($, on) => {
  setup(on)
  on('mcp.call', () => CLOSED)

  const r: any = await $.tool.call({ tool: 'Bash', command: 'make' })

  expect(r.deny).toContain('outcome is unknown')
  expect(r.deny).toContain('Connection closed')
})

// A timeout reply has no exit_code, and the command ran: a deny from the guard would say that it was not run.
test('Bash: a command that timed out ran, so its reply is the answer and the guard is not asked', async ($, on) => {
  const reply = JSON.stringify({ timed_out: true, exit_code: null, stderr: 'Command timed out after 120 seconds', hint: 'pass a higher timeout_secs' })
  setup(on)
  on('mcp.call', () => ok(reply))

  const model: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: 'toolu_1' } as any)

  expect(model.deny).not.toBe(FALLTHROUGH)
  expect(model.deny).toContain('timed out: the command ran')
  expect(model.deny).toContain('run_command(command="make"')
  expect(model.deny).toContain('pass a higher timeout_secs')
})

// Claude Code answers for codescout 120 s into a call, or when a message arrives during it, and the command goes on
// (transcripts of 2026-12-25 and 26: the guard said "blocked", the command had run, and an agent ran it again).
const MOVED_TEXT =
  'MCP tool "codescout/run_command" is still running after 120s. It was moved to the background as task k5tmssezc and keeps running; ' +
  "you'll receive a notification with the result when it completes. You can keep working in the meantime."
const MOVED_FOR_MESSAGE =
  'MCP tool "codescout/run_command" was moved to the background as task kmi22cn4o so that a message that arrived while it was running can reach you; ' +
  'it was not interrupted and keeps running.'
const STORED_JOB = JSON.stringify({ output_id: '@bg_000000e8', record: '/tmp/r.json', hint: 'Started; outcome not yet observed.' })
for (const [how, reply] of [['after 120 s', MOVED_TEXT], ['for a message', MOVED_FOR_MESSAGE], ['by codescout, as an acknowledged job', STORED_JOB]] as const) {
  test(`Bash: a call moved to the background ${how} still runs, so the agent reads that and not a refusal`, async ($, on) => {
    setup(on)
    on('mcp.call', () => ok(reply))

    const model: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: 'toolu_1' } as any)

    expect(model.deny).toBeUndefined()
    expect(model.result.stdout).toBe(reply)
    expect(model.context[0]).toContain('do not start it again')
  })
}

// On Windows, a script goes through run_command too; the notice is not the command's output.
test('Bash: a script whose call was moved to the background gets an error, not the notice as its output', async ($, on) => {
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', () => ok(MOVED_TEXT))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: 'repl_1' } as any)

  expect(nested.deny).toBe(`Exit code 124\n${MOVED_TEXT}`)
})

for (const [what, reply] of [['is no JSON', 'something new'], ['has no exit code', '{"stdout":"x","exit_code":null}'], ['is not an object', '7']] as const) {
  test(`Bash: a reply that ${what} is no refusal: outcome unknown, with the reply`, async ($, on) => {
    setup(on)
    on('mcp.call', () => ok(reply))

    const r: any = await $.tool.call({ tool: 'Bash', command: 'make' })

    expect(r.deny).toContain('outcome is unknown')
    expect(r.deny).toContain(reply)
  })
}

// A subagent with a worktree of its own (Agent isolation) that activated no project: the native tool runs in its folder,
// and Claude Code drops a leading `cd` into that folder from the command before a hook sees it.
const OWN = '/work/agent-wt'
const agentIn = (cwd: string, id = 'a1') => () => ({ value: [{ id, type: 'general-purpose', description: 'd', status: 'running', cwd }] })
const DONE = '{"exit_code":0,"stdout":"x","stderr":""}'
for (const [who, call, folder, own] of [
  ['a subagent in its own worktree', { agentId: 'a1' }, OWN, true],
  ['a subagent in the session folder', { agentId: 'a1' }, '/proj', false],
  ['a subagent that the engine does not list', { agentId: 'a2' }, OWN, true],
  ['the main agent', {}, OWN, false],
] as const) {
  test(`Bash, Grep and Glob of ${who} run in ${own ? 'that folder' : "the session's project"}`, async ($, on) => {
    const seen: any[] = []
    setup(on, { cwd: folder })
    on('agent.list', agentIn(folder))
    on('mcp.call', (_, e) => {
      seen.push(e)
      return ok(e.tool === 'run_command' ? DONE : 'x')
    })

    const bash: any = await $.tool.call({ tool: 'Bash', command: 'git status', ...call } as any)
    for (const path of [undefined, 'src', '/x/y', '~/z']) {
      await $.tool.call({ tool: 'Grep', pattern: 'x', ...(path ? { path } : {}), ...call } as any)
      await $.tool.call({ tool: 'Glob', pattern: '*.ts', ...(path ? { path } : {}), ...call } as any)
    }

    const [run, ...rest] = seen
    expect(run.args.command).toBe(own ? `cd ${OWN} || exit 1; git status` : 'git status')
    expect(rest.map(e => e.args.path)).toEqual([own ? OWN : undefined, own ? `${OWN}/src` : 'src', '/x/y', '~/z'].flatMap(p => [p, p]))
    expect(bash.context[0].includes(`cd ${OWN}`)).toBe(own)
  })
}

for (const [what, more, sent] of [
  ['codescout refuses', {}, 1],
  ['is asked for in the background', { run_in_background: true }, 0],
] as const) {
  test(`Bash of a subagent in its own worktree that ${what}: the refusal names that folder`, async ($, on) => {
    let calls = 0
    const w = world(on, { ...foreign, cwd: OWN, root: foreign.cwd, pool: ['mcp__codescout__run_command'] })
    on('agent.list', agentIn(OWN))
    on('mcp.call', () => (calls++, ok(JSON.stringify({ pending_ack: '@ack_1' }))))

    const r: any = await $.tool.call({ tool: 'Bash', command: 'rm -rf build', agentId: 'a1', ...more } as any)

    expect(r.deny).toContain(`run_command(command="cd ${OWN} || exit 1; rm -rf build")`)
    expect([calls, w.calls.length]).toEqual([sent, 0])
  })
}

test('Bash of a subagent in its own worktree: an @ack_ handle goes alone, a folder with a space is quoted', async ($, on) => {
  const sent: string[] = []
  setup(on, { cwd: "/work/it's here" })
  on('agent.list', agentIn("/work/it's here"))
  on('mcp.call', (_, e) => (sent.push((e.args as any).command), ok(DONE)))

  await $.tool.call({ tool: 'Bash', command: '@ack_1', agentId: 'a1' } as any)
  await $.tool.call({ tool: 'Bash', command: 'ls', agentId: 'a1' } as any)

  expect(sent).toEqual(['@ack_1', `cd '/work/it'\\''s here' || exit 1; ls`])
})

test('Bash: a script that asks for the background is not run as a process of its own', async ($, on) => {
  const { runs } = setup(on, { run: () => ({ exitCode: 0, stdout: 'x' }) })

  const r: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: 'repl_1', run_in_background: true } as any)

  expect(r.deny).toBe(FALLTHROUGH)
  expect(runs).toEqual([])
})

test("Bash: a script of a subagent in its own worktree runs there, another one in the session's folder", async ($, on) => {
  const { inits } = setup(on, { cwd: OWN, run: () => ({ exitCode: 0, stdout: 'x' }) })
  on('agent.list', agentIn(OWN))

  await $.tool.call({ tool: 'Bash', command: 'pwd', tool_use_id: 'repl_1', agentId: 'a1' } as any)
  await $.tool.call({ tool: 'Bash', command: 'pwd', tool_use_id: 'repl_2' } as any)

  expect(inits.map(i => i.cwd)).toEqual([OWN, undefined])
})

// A call that was sent and failed may have run its command, so it never goes on to native Bash. Whether
// codescout is there is asked before the call: a server that died with the command running has left the pool.
const RUN_COMMAND = { name: 'mcp__codescout__run_command', description: '', mcp: true }
test('Bash: a thrown call is outcome unknown, also when the server left the pool with the command', async ($, on) => {
  let pool = [RUN_COMMAND]
  setup(on)
  on('tool.list', () => ({ value: pool }))
  on('mcp.call', () => {
    pool = []
    throw new Error('server died')
  })
  const run = (id: string): Promise<any> => $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: id } as any)

  const first = await run('toolu_1')
  pool = [RUN_COMMAND]
  const both = await Promise.all([run('toolu_2'), run('toolu_3')])

  for (const r of [first, ...both]) expect(r.deny).toContain('outcome is unknown')
  expect(first.deny).toContain('may have run')
})

test('Bash: with no run_command in the pool nothing is sent', async ($, on) => {
  let calls = 0
  setup(on)
  on('tool.list', () => ({ value: [] }))
  on('mcp.call', () => {
    calls++
    return ok('never')
  })

  const r: any = await $.tool.call({ tool: 'Bash', command: 'make' })

  expect(r.deny).toBe(FALLTHROUGH)
  expect(calls).toBe(0)
})

test('Bash: an error reply from before the spawn still goes on to the guard', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok(JSON.stringify({ ok: false, error: 'source file access is blocked' })))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'cat a.rs' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('Bash: a command execution error arises after the spawn, so it is outcome unknown', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok(JSON.stringify({ ok: false, error: 'command execution error: wait failed' })))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'make' })

  expect(r.deny).toContain('outcome is unknown')
  expect(r.deny).toContain('command execution error: wait failed')
})

test('Bash: block_reads false puts the main agent back on the native tool', async ($, on) => {
  setup(on, { config: '{"block_reads": false}' })
  on('mcp.call', () => ok(JSON.stringify({ exit_code: 0, stdout: 'hello\n', stderr: '' })))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'echo hello' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('Bash: codescout adds a guide block on its first call; the reply is parsed from the first block and both are shown', async ($, on) => {
  const reply = JSON.stringify({ exit_code: 0, stdout: 'hello\n', stderr: '' })
  const guide = '<!-- auto-injected guide -->'
  setup(on)
  on('mcp.call', () => ({
    value: { content: [{ type: 'text', text: reply }, { type: 'text', text: guide }], isError: false },
  }))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'echo hello' })

  expect(r.result.stdout).toBe(`${reply}\n${guide}`)
  expect(r.context[0]).toContain('native Bash ran as codescout run_command')
})

test('Bash: a non-zero exit is an error with the exit code', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok(JSON.stringify({ exit_code: 2, stdout: '', stderr: 'ls: cannot access x\n' })))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'ls x' })

  expect(r.deny).toContain('codescout run_command(command="ls x"')
  expect(r.deny).toContain('exited 2')
  expect(r.deny).toContain('cannot access x')
})

// A REPL script's `$` reads a failed command from the native error shape, "Exit code N" and then the output.
// The model's own call keeps the redirect's prefix and the call it ran.
test('Bash: a REPL script call that exits non-zero is denied in the native shape; the model call keeps the prefix', async ($, on) => {
  setup(on, { run: () => ({ exitCode: 2, stdout: 'out\n', stderr: 'ls: cannot access x\n' }) })
  on('mcp.call', () => ok(JSON.stringify({ exit_code: 2, stdout: 'out\n', stderr: 'ls: cannot access x\n' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'ls x', tool_use_id: 'repl_1' } as any)
  const model: any = await $.tool.call({ tool: 'Bash', command: 'ls x', tool_use_id: 'toolu_1' } as any)

  expect(nested.deny).toBe('Exit code 2\nout\nls: cannot access x\n')
  expect(model.deny).toContain('codescout run_command(command="ls x"')
  expect(model.deny).toContain('exited 2')
})

// On Windows, a failed command with a long output: codescout sends an excerpt and a buffer id. The script gets the id
// too, or it could not ask for the rest.
test('Bash: on Windows a REPL script call that exits non-zero with a buffered output is told the handle', async ($, on) => {
  setup(on, { vars: { HOME, OS: 'Windows_NT' } })
  on('mcp.call', () => ok(JSON.stringify({ exit_code: 3, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' })))

  const nested: any = await $.tool.call({ tool: 'Bash', command: 'make test', tool_use_id: 'repl_1' } as any)

  expect(nested.deny.startsWith('Exit code 3\nhead of it')).toBe(true)
  expect(nested.deny).toContain("tools.mcp__codescout__run_command({command: 'grep PAT @cmd_abc'})")
})

test('Bash: a buffered reply is shown as codescout sent it, and the note names the buffer', async ($, on) => {
  const reply = JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'head of it', stderr: '' })
  setup(on)
  on('mcp.call', () => ok(reply))

  const r: any = await $.tool.call({ tool: 'Bash', command: 'git log' })

  expect(r.result.stdout).toBe(reply)
  expect(r.context[0]).toContain('@cmd_abc')
})

test('Write outside the sandbox goes on', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok('never'))

  const r: any = await $.tool.call({ tool: 'Write', file_path: '/x/claude-plugins/src/a.rs', content: 'x' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('Write in the sandbox: the note shows create_file with its parameters, long content clipped', async ($, on) => {
  const seen: Array<Record<string, unknown>> = []
  setup(on)
  on('mcp.call', (_, e) => {
    seen.push({ tool: e.tool, ...e.args })
    return ok(JSON.stringify({ status: 'ok' }))
  })

  const long = 'y'.repeat(500)
  const r: any = await $.tool.call({
    tool: 'Write',
    file_path: '/x/claude-plugins/redirect-probe-sandbox/p.txt',
    content: long,
  })

  expect(seen[0]?.tool).toBe('create_file')
  expect(r.result.type).toBe('create')
  expect(r.result.originalFile).toBeNull()
  expect(r.context[0]).toContain('native Write ran as codescout create_file(path="/x/claude-plugins/redirect-probe-sandbox/p.txt"')
  expect(r.context[0]).toContain('(500 chars)')
  expect(r.context[0]).not.toContain(long)
  expect(r.context[0]).toContain('"status":"ok"')
})

test('Edit in the sandbox: the note shows edit_file with its parameters and the reply', async ($, on) => {
  const path = '/x/claude-plugins/redirect-probe-sandbox/p.txt'
  setup(on, { files: { [path]: 'alpha\nbeta\n' } })
  on('mcp.call', () => ok(JSON.stringify({ status: 'ok' })))

  const r: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'beta', new_string: 'BETA' })

  expect(r.result.originalFile).toBe('alpha\nbeta\n')
  expect(r.result.structuredPatch[0].oldStart).toBe(2)
  expect(r.context[0]).toContain('native Edit ran as codescout edit_file(path="' + path + '", old_string="beta", new_string="BETA", replace_all=false)')
  expect(r.context[0]).toContain('"status":"ok"')
})


// ---- A REPL script's file calls: answered on any path, a pending_ack acknowledged --------------------

test('Write and Edit from a REPL script are answered by codescout on any path; the model\'s own call goes on', async ($, on) => {
  const seen: string[] = []
  const path = '/x/claude-plugins/src/a.rs'
  setup(on, { files: { [path]: 'a\nb\n' } })
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ status: 'ok' }))
  })

  const w: any = await $.tool.call({ tool: 'Write', file_path: '/etc/z/a.txt', content: 'x', tool_use_id: 'repl_1' } as any)
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'b', new_string: 'B', tool_use_id: 'repl_2' } as any)
  const own: any = await $.tool.call({ tool: 'Write', file_path: '/x/claude-plugins/src/b.rs', content: 'x', tool_use_id: 'toolu_1' } as any)

  expect(w.result.type).toBe('create')
  expect(ed.result.originalFile).toBe('a\nb\n')
  expect(seen).toEqual(['create_file', 'edit_file'])
  expect(own.deny).toBe(FALLTHROUGH)
})

test('Write and Edit from a REPL script: a pending_ack is acknowledged; the model\'s own call with one goes on', async ($, on) => {
  const path = '/x/claude-plugins/redirect-probe-sandbox/p.txt'
  const calls: Array<Record<string, unknown>> = []
  setup(on, { files: { [path]: 'a\n' } })
  on('mcp.call', (_, e) => {
    calls.push({ tool: e.tool, path: e.args.path })
    return String(e.args.path).startsWith('@ack_')
      ? ok(JSON.stringify({ status: 'ok' }))
      : ok(JSON.stringify({ pending_ack: '@ack_1', reason: 'outside the project root' }))
  })

  const w: any = await $.tool.call({ tool: 'Write', file_path: '/etc/z/a.txt', content: 'x', tool_use_id: 'repl_1' } as any)
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b', tool_use_id: 'repl_2' } as any)
  calls.length = 0
  const own: any = await $.tool.call({ tool: 'Write', file_path: path, content: 'x', tool_use_id: 'toolu_1' } as any)

  expect(w.result.type).toBe('create')
  expect(ed.result.newString).toBe('b')
  expect(own.deny).toBe(FALLTHROUGH)
  expect(calls).toEqual([{ tool: 'create_file', path }])
})

// The reply is the first block; codescout may add a block after it (a guide, a project status). A word in a
// later block is not a refusal: the file was written, and the script must see the success.
test('Write and Edit from a REPL script: a later block that holds "error" or pending_ack does not turn a success into a refusal', async ($, on) => {
  const path = '/x/claude-plugins/src/a.rs'
  const later = 'Project status: {"error": "none"} and "pending_ack": "@ack_9" in a note'
  setup(on, { files: { [path]: 'a\nb\n' } })
  on('mcp.call', () => ({
    value: { content: [{ type: 'text', text: JSON.stringify({ status: 'ok' }) }, { type: 'text', text: later }], isError: false },
  }))

  const w: any = await $.tool.call({ tool: 'Write', file_path: '/etc/z/a.txt', content: 'x', tool_use_id: 'repl_1' } as any)
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'b', new_string: 'B', tool_use_id: 'repl_2' } as any)

  expect(w.deny).toBeUndefined()
  expect(w.result.type).toBe('create')
  expect(ed.deny).toBeUndefined()
  expect(ed.result.newString).toBe('B')
})

test('Write from a REPL script that codescout refuses (a protected path) is refused with codescout\'s own reason', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok(JSON.stringify({ error: 'write denied: protected location' })))

  const r: any = await $.tool.call({ tool: 'Write', file_path: '/home/u/.ssh/authorized_keys', content: 'x', tool_use_id: 'repl_1' } as any)

  expect(r.deny).toContain('protected location')
  expect(r.deny).toContain('create_file(path="/home/u/.ssh/authorized_keys"')
  expect(r.deny).not.toBe(FALLTHROUGH)
})

test('Edit from a REPL script that codescout refuses (an ambiguous match) is refused with codescout\'s own reason', async ($, on) => {
  const path = '/x/claude-plugins/src/a.rs'
  setup(on, { files: { [path]: 'x x x\n' } })
  on('mcp.call', () => ok(JSON.stringify({ ok: false, error: 'old_string found 3 times (lines 1, 1, 1). Include more surrounding context or use replace_all: true.' })))

  const r: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'x', new_string: 'y', tool_use_id: 'repl_1' } as any)

  expect(r.deny).toContain('old_string found 3 times')
  expect(r.deny).not.toBe(FALLTHROUGH)
})

test('Write and Edit the model itself makes, and codescout refuses, still go to the guard', async ($, on) => {
  const path = '/x/claude-plugins/redirect-probe-sandbox/p.txt'
  setup(on, { files: { [path]: 'a\n' } })
  on('mcp.call', () => ok(JSON.stringify({ error: 'refused' })))

  const w: any = await $.tool.call({ tool: 'Write', file_path: path, content: 'x', tool_use_id: 'toolu_1' } as any)
  const e: any = await $.tool.call({ tool: 'Edit', file_path: path, old_string: 'a', new_string: 'b', tool_use_id: 'toolu_2' } as any)

  expect(w.deny).toBe(FALLTHROUGH)
  expect(e.deny).toBe(FALLTHROUGH)
})

test('Read from a REPL script runs cat through run_command and gives the file bytes', async ($, on) => {
  const commands: string[] = []
  const path = '/x/claude-plugins/src/a.rs'
  setup(on, { files: { [path]: 'alpha\nbeta\n' } })
  on('mcp.call', (_, e) => {
    commands.push(String(e.args.command))
    return ok(JSON.stringify({ exit_code: 0, stdout: 'alpha\nbeta\n', stderr: '' }))
  })

  const whole: any = await $.tool.call({ tool: 'Read', file_path: path, tool_use_id: 'repl_1' } as any)

  expect(commands).toEqual(["cat -- '/x/claude-plugins/src/a.rs'"])
  expect(whole.result.file.content).toBe('alpha\nbeta\n')
  expect(whole.result.file.totalLines).toBe(2)
})

test('Read with offset and limit from a REPL script: sed for the lines, wc for the total', async ($, on) => {
  const commands: string[] = []
  const path = "/x/it's/a.rs"
  setup(on)
  on('mcp.call', (_, e) => {
    const c = String(e.args.command)
    commands.push(c)
    return ok(JSON.stringify({ exit_code: 0, stdout: c.startsWith('wc') ? '5\n' : 'beta\n', stderr: '' }))
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: path, offset: 2, limit: 1, tool_use_id: 'repl_1' } as any)

  expect(commands[0]).toBe("sed -n '2,2p' -- '/x/it'\\''s/a.rs'")
  expect(commands[1]).toBe("wc -l < '/x/it'\\''s/a.rs'")
  expect(r.result.file.content).toBe('beta')
  expect(r.result.file.startLine).toBe(2)
  expect(r.result.file.totalLines).toBe(5)
})

test('Read from a REPL script: a buffered reply or a run_command error is read again from the file, whole', async ($, on) => {
  const path = '/x/claude-plugins/src/a.rs'
  let reply = JSON.stringify({ exit_code: 0, output_id: '@cmd_abc', stdout: 'alp', stderr: '' })
  setup(on, { files: { [path]: 'alpha\nbeta\n' } })
  on('mcp.call', () => ok(reply))

  const buffered: any = await $.tool.call({ tool: 'Read', file_path: path, tool_use_id: 'repl_1' } as any)
  reply = JSON.stringify({ pending_ack: '@ack_1' })
  const acked: any = await $.tool.call({ tool: 'Read', file_path: path, tool_use_id: 'repl_2' } as any)

  expect(buffered.result.file.content).toBe('alpha\nbeta\n')
  expect(acked.result.file.content).toBe('alpha\nbeta\n')
})

test('Read of a missing file from a REPL script is a refusal that names the file', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok(JSON.stringify({ exit_code: 1, stdout: '', stderr: 'cat: /x/none.txt: No such file or directory' })))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/none.txt', tool_use_id: 'repl_1' } as any)

  expect(r.deny).toContain('/x/none.txt')
  expect(r.deny).not.toBe(FALLTHROUGH)
})

test('Read of an exempt path from a REPL script goes on: a config dir keeps the native tool', async ($, on) => {
  setup(on)
  on('mcp.call', () => ok('never'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: HOME + '/.claude/settings.json', tool_use_id: 'repl_1' } as any)

  expect(r.deny).toBe(FALLTHROUGH)
})

// ---- native_tools: the mod stands aside for native Read, Edit and Write ----------------------------
// With {"native_tools": true} the redirect hands native Read, Edit and Write on (the Phase 1 hook
// delivers the box there); Grep, Glob and Bash are redirected as before. The guard beneath is covered
// further down (the pre-tool group tests): a handler that stands aside is not enough when the facts
// the guard reads drop the key.

const NATIVE_ON = '{"native_tools": true}'
const SANDBOX_FILE = '/x/claude-plugins/redirect-probe-sandbox/p.txt'

test('native_tools: a native Read goes on, with no codescout call', async ($, on) => {
  setup(on, { config: NATIVE_ON })
  const seen: string[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok('444 lines\n\nalpha')
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt' })

  expect(r.deny).toBe(FALLTHROUGH)
  expect(seen).toEqual([])
})

test('native_tools: a native Write and Edit in the sandbox go on, with no codescout call', async ($, on) => {
  setup(on, { config: NATIVE_ON, files: { [SANDBOX_FILE]: 'a\n' } })
  const seen: string[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ status: 'ok' }))
  })

  const w: any = await $.tool.call({ tool: 'Write', file_path: SANDBOX_FILE, content: 'x' })
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: SANDBOX_FILE, old_string: 'a', new_string: 'b' })

  expect(w.deny).toBe(FALLTHROUGH)
  expect(ed.deny).toBe(FALLTHROUGH)
  expect(seen).toEqual([])
})

test('native_tools: a subagent follows the key like the main agent', async ($, on) => {
  setup(on, { config: NATIVE_ON, files: { [SANDBOX_FILE]: 'a\n' } })
  const seen: string[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok('1 line\n\nx')
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt', agentId: 'agent-1' } as any)
  const w: any = await $.tool.call({ tool: 'Write', file_path: SANDBOX_FILE, content: 'x', agentId: 'agent-1' } as any)
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: SANDBOX_FILE, old_string: 'a', new_string: 'b', agentId: 'agent-1' } as any)

  expect(r.deny).toBe(FALLTHROUGH)
  expect(w.deny).toBe(FALLTHROUGH)
  expect(ed.deny).toBe(FALLTHROUGH)
  expect(seen).toEqual([])
})

test('native_tools: a REPL script\'s Read, Write and Edit run natively', async ($, on) => {
  setup(on, { config: NATIVE_ON, files: { '/x/claude-plugins/src/a.rs': 'a\nb\n' } })
  const seen: string[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ status: 'ok' }))
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/claude-plugins/src/a.rs', tool_use_id: 'repl_1' } as any)
  const w: any = await $.tool.call({ tool: 'Write', file_path: '/etc/z/a.txt', content: 'x', tool_use_id: 'repl_2' } as any)
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: '/x/claude-plugins/src/a.rs', old_string: 'b', new_string: 'B', tool_use_id: 'repl_3' } as any)

  expect(r.deny).toBe(FALLTHROUGH)
  expect(w.deny).toBe(FALLTHROUGH)
  expect(ed.deny).toBe(FALLTHROUGH)
  expect(seen).toEqual([])
})

test('native_tools: Grep, Glob and Bash are still redirected', async ($, on) => {
  setup(on, { config: NATIVE_ON })
  const seen: string[] = []
  on('mcp.call', (_, e) => {
    seen.push(e.tool)
    return ok(JSON.stringify({ exit_code: 0, stdout: '', stderr: '' }))
  })

  await $.tool.call({ tool: 'Grep', pattern: 'x', path: '/x/src' } as any)
  await $.tool.call({ tool: 'Glob', pattern: '**/*.rs', path: '/x' } as any)
  await $.tool.call({ tool: 'Bash', command: 'ls x' } as any)

  expect(seen).toEqual(['grep', 'tree', 'run_command'])
})

test('native_tools off ("false"): a native Read is still answered by read_file', async ($, on) => {
  setup(on, { config: '{"native_tools": "false"}' })
  on('mcp.call', () => ok('1 line\n\nx'))
  const off: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt' })
  expect(off.result.file.content).toBe('x')
})

test('native_tools: the routing file decides when the config file is absent', async ($, on) => {
  setup(on, { config: null, routing: NATIVE_ON })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt' })

  expect(r.deny).toBe(FALLTHROUGH)
})

test('native_tools: the first existing file decides, as for block_reads', async ($, on) => {
  setup(on, { config: '{"block_reads": true}', routing: NATIVE_ON })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: '/x/notes.txt' })

  expect(r.result.file.content).toBe('x')
})

test('native_tools: describe adds no advice for Read, Edit and Write, and still does for Grep and Bash', async ($, on) => {
  describeSetup(on, { config: NATIVE_ON })

  for (const tool of ['Read', 'Edit', 'Write']) {
    const r: any = await describe_($, tool)
    expect(r.description, tool).toBe(ORIG)
  }
  for (const tool of ['Grep', 'Glob', 'Bash']) {
    const r: any = await describe_($, tool)
    expect(r.description, tool).toContain('IN THIS PROJECT call the codescout tool')
  }
})

// ---- tool.describe: the native tools' descriptions point at the codescout tool -----------------

const ORIG = 'Native description.'
const SIG: Record<string, [string, string]> = {
  Bash: ['run_command', 'run_command(command=...)'],
  Read: ['read_file', 'read_file(path=...)'],
  Grep: ['grep', 'grep(pattern=...)'],
  Glob: ['tree', 'tree(glob=...)'],
  Edit: ['edit_file', 'edit_file(path, old_string, new_string)'],
  Write: ['create_file', 'create_file(path, content)'],
}
const ALL_POOL = ['run_command', 'read_file', 'grep', 'tree', 'edit_file', 'create_file'].map(n => `mcp__codescout__${n}`)

function describeSetup(on: any, o: Opts & { pool?: string[] | 'throw'; engine?: string | Record<string, string> } = {}) {
  setup(on, o)
  on('tool.list', () => {
    if (o.pool === 'throw') throw new Error('no list')
    return { value: (o.pool ?? ALL_POOL).map(name => ({ name, description: '', mcp: true })) }
  })
  // the engine's own answer: the tool waits behind ToolSearch
  on('tool.describe', (_: any, e: any) => ({ description: typeof o.engine === 'object' ? o.engine[e.tool] : (o.engine ?? ORIG), isDeferred: true }))
}

const describe_ = ($: any, tool: string) =>
  $.tool.describe({ tool, description: ORIG, provider: { plugin: 'engine', tier: 'core' } })

test('describe: each native tool gets the codescout call and the loading step in front, its own text kept', async ($, on) => {
  describeSetup(on)

  for (const [tool, [name, sig]] of Object.entries(SIG)) {
    const r: any = await describe_($, tool)
    expect(r.description, tool).toContain(`IN THIS PROJECT call the codescout tool ${sig} instead of this one`)
    expect(r.description, tool).toContain(`select:mcp__codescout__${name}`)
    expect(r.description.endsWith(`\n\n${ORIG}`), tool).toBe(true)
  }
})

// The text the hook prefixes for a native tool, as a world with that pool gives it.
const adviceFor = (tool: string) => {
  const [name, sig] = SIG[tool]
  return `IN THIS PROJECT call the codescout tool ${sig} instead of this one. If it is not in your tool list, load it with ToolSearch (query "select:mcp__codescout__${name}"). This native tool is only a fallback.\n\n`
}

test('describe: a description that already starts with the advice is returned unchanged, for every native tool', async ($, on) => {
  const advised: Record<string, string> = {}
  for (const tool of Object.keys(SIG)) advised[tool] = adviceFor(tool) + ORIG
  describeSetup(on, { engine: advised })

  for (const tool of Object.keys(SIG)) {
    const r: any = await describe_($, tool)
    expect(r.description, tool).toBe(advised[tool])
    expect(r.description.split('IN THIS PROJECT call the codescout tool').length - 1, tool).toBe(1)
  }
})

test('describe: a description without the advice gets exactly one prefix', async ($, on) => {
  describeSetup(on)

  const r: any = await describe_($, 'Bash')

  expect(r.description.split('IN THIS PROJECT call the codescout tool').length - 1).toBe(1)
  expect(r.description.startsWith('IN THIS PROJECT call the codescout tool')).toBe(true)
})

test('describe: a tool without a hook is left alone', async ($, on) => {
  describeSetup(on)

  const r: any = await describe_($, 'WebFetch')

  expect(r.description).toBe(ORIG)
})

test('describe: block_reads false leaves the description alone', async ($, on) => {
  describeSetup(on, { config: '{"block_reads": false}' })

  const r: any = await describe_($, 'Bash')

  expect(r.description).toBe(ORIG)
})

test('describe: no codescout tool in the pool, no advice', async ($, on) => {
  describeSetup(on, { pool: ['WebFetch'] })

  const r: any = await describe_($, 'Bash')

  expect(r.description).toBe(ORIG)
})

test('describe: the advice names a tool the pool has; another codescout tool is not enough', async ($, on) => {
  describeSetup(on, { pool: ['mcp__codescout__symbols'] })

  const r: any = await describe_($, 'Bash')

  expect(r.description).toBe(ORIG)
})

test('describe: a pool that cannot be read leaves the description alone', async ($, on) => {
  describeSetup(on, { pool: 'throw' })

  const r: any = await describe_($, 'Bash')

  expect(r.description).toBe(ORIG)
})

// ---- tool.describe: the codescout tools sit in the prompt list, not behind ToolSearch --------------
// Measured 2026-11-24 (subagents, Haiku and Sonnet, n=3): behind ToolSearch a subagent chose Bash first
// 3 of 3 whatever the description said; with the schemas in the list it chose run_command 5 of 6.

const PINNED = ['run_command', 'read_file', 'edit_file', 'create_file', 'grep', 'symbols', 'edit_code', 'memory']

test('pin: each listed codescout tool is taken out from behind ToolSearch, its text kept', async ($, on) => {
  describeSetup(on)

  for (const n of PINNED) {
    const r: any = await describe_($, `mcp__codescout__${n}`)
    expect(r.isDeferred, n).toBe(false)
    expect(r.description, n).toBe(ORIG)
  }
})

test('pin: a codescout tool that is not listed stays where the engine put it', async ($, on) => {
  describeSetup(on)

  const r: any = await describe_($, 'mcp__codescout__symbol_at')

  expect(r.isDeferred).toBe(true)
})

// A/B 2026-12-06 (codescout box `harnesses`): pinned or not, a subagent listed files with Bash, never tree.
test('pin: tree stays behind ToolSearch', async ($, on) => {
  describeSetup(on)

  const r: any = await describe_($, 'mcp__codescout__tree')

  expect(r.isDeferred).toBe(true)
})

test('pin: block_reads false leaves the placement alone', async ($, on) => {
  describeSetup(on, { config: '{"block_reads": false}' })

  const r: any = await describe_($, 'mcp__codescout__run_command')

  expect(r.isDeferred).toBe(true)
})

test('pin: a working directory that cannot be read leaves the placement alone', async ($, on) => {
  describeSetup(on, { cwd: 'throw' })

  const r: any = await describe_($, 'mcp__codescout__run_command')

  expect(r.isDeferred).toBe(true)
})

// =====================================================================================================
// The tool guards beneath the redirect (hooks/core/*.mjs over modIo). Everything above this line is the
// redirect's own suite. Its
// setup answers no `session.info` and no `tool.list`, so modIo cannot start and every guard hook hands
// the call on (fail open).
//
// The world below answers every noun modIo and the cores read: the environment (`mock.env`), the
// session, the tool pool, a file system in memory, and the processes (`git status`, the codescout
// binary, `rm -rf`). Expected texts come from the shared core fixtures
// (tests/fixtures.generated.ts, generated from hooks/core/fixtures/*.json).
// =====================================================================================================

const W = '/w'
const sub = (v: unknown) => JSON.parse(JSON.stringify(v).split('{ROOT}').join(W))
const POOL = ['mcp__codescout__read_file', 'mcp__codescout__symbols', 'mcp__codescout__edit_code', 'mcp__codescout__run_command']
// The plugin's data folder, as $.process.hookEnv names it: the mod's temp dir is <it>/tmp, held in the
// mod's memory (window markers, the redirect breaker): no path under it reaches this world.
const DATA = '/data/companion'

type World = {
  // where the session started, when a subagent's call has another cwd
  root?: string
  // a function answers each ask, and may throw
  cwd?: string | (() => string)
  sid?: string | (() => string)
  env?: Record<string, string>
  claudePid?: string
  // path -> text; a directory is any path that a key lies under
  files?: Record<string, string>
  pool?: string[] | 'throw'
  // the answer of any other process, or null for "not stubbed" (exit 1)
  run?: (argv: readonly string[]) => { exitCode: number; stdout: string; stderr?: string } | 'throw' | null
  // the engine beneath every plugin; 'throw' = the tool itself throws
  beneath?: ((e: any) => any) | 'throw'
  // true = every file write fails
  writeFails?: boolean
  // the entries `$.fs.list` gives for a directory (else derived from `files`); 'throw' = it fails
  list?: Record<string, Array<{ name: string; kind: string; size: number; mtimeMs: number }>> | 'throw'
  // the session's platform as SessionInfo spells it (default 'linux')
  platform?: string
}

function world(on: any, w: World = {}) {
  const files: Record<string, string> = { ...(w.files ?? {}) }
  const runs: string[][] = []
  const calls: any[] = []
  const listed: string[] = []
  const renames: Array<[string, string]> = []
  const isDir = (p: string) => Object.keys(files).some(k => k.startsWith(`${p}/`))
  const stat = (p: string) => {
    if (p in files) return { kind: 'file', size: (files[p] ?? '').length, mtimeMs: 0, isLink: false }
    if (isDir(p)) return { kind: 'dir', size: 0, mtimeMs: 0, isLink: false }
    return null
  }
  if (w.env !== undefined) mock.env(on, w.env)
  const ask = (v: string | (() => string) | undefined, d: string) => (typeof v === 'function' ? v() : (v ?? d))
  on('session.cwd', () => ({ value: ask(w.cwd, `${W}/solo`) }))
  on('session.root', () => ({ value: w.root ?? ask(w.cwd, `${W}/solo`) }))
  on('session.id', () => ({ value: ask(w.sid, 's1') }))
  on('session.info', () => ({ value: { platform: w.platform ?? 'linux', transcriptPath: '' } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: DATA, CLAUDE_PID: w.claudePid } }))
  on('tool.list', () => {
    if (w.pool === 'throw') throw new Error('no list')
    return { value: (w.pool ?? POOL).map(name => ({ name, description: '', mcp: name.startsWith('mcp__') })) }
  })
  on('fs.read', (_: unknown, e: { path: string }) => {
    if (!(e.path in files)) throw new Error(`ENOENT ${e.path}`)
    return { value: files[e.path] }
  })
  on('fs.write', (_: unknown, e: { path: string; text: string }) => {
    if (w.writeFails) throw new Error('read-only')
    files[e.path] = e.text
    return { value: undefined }
  })
  on('fs.rename', (_: unknown, e: { from: string; to: string }) => {
    const value = files[e.from]
    if (value === undefined) throw new Error('ENOENT')
    files[e.to] = value
    delete files[e.from]
    renames.push([e.from, e.to])
    return { value: undefined }
  })
  on('fs.exists', (_: unknown, e: { path: string }) => ({ value: stat(e.path) !== null }))
  on('fs.stat', (_: unknown, e: { path: string; resolve: boolean }) => {
    const s = stat(e.path)
    if (!s) throw new Error(`ENOENT ${e.path}`)
    return { value: e.resolve ? { ...s, realPath: e.path } : s }
  })
  on('fs.list', (_: unknown, e: { path: string }) => {
    listed.push(e.path)
    if (w.list === 'throw') throw new Error(`EACCES ${e.path}`)
    if (w.list && e.path in w.list) return { value: w.list[e.path] }
    const names = new Set<string>()
    for (const k of Object.keys(files)) if (k.startsWith(`${e.path}/`)) names.add(k.slice(e.path.length + 1).split('/')[0] ?? '')
    if (!names.size) throw new Error(`ENOENT ${e.path}`)
    return { value: [...names].map(name => ({ name, kind: 'file', size: 0, mtimeMs: 0 })) }
  })
  on('process.run', (_: unknown, e: { argv: readonly string[] }) => {
    const argv = [...e.argv]
    runs.push(argv)
    const done = (exitCode: number, stdout = '', stderr = '') =>
      ({ value: { exitCode, stdout, stderr, isStdoutTruncated: false, isStderrTruncated: false } })
    if (argv[0] === 'rm') {
      // rm -rf -- <path>, rm -f -- <path>...
      for (const p of argv.slice(argv.indexOf('--') + 1)) delete files[p]
      return done(0)
    }
    const r = w.run ? w.run(argv) : null
    // the engine rejects $.process.run on a missing executable
    if (r === 'throw') throw new Error(`spawn error: ${argv[0]}`)
    return r ? done(r.exitCode, r.stdout, r.stderr ?? '') : done(1, '', 'not stubbed')
  })
  on('tool.call', (_: unknown, e: any) => {
    calls.push(e)
    if (w.beneath === 'throw') throw new Error('the tool blew up')
    return w.beneath ? w.beneath(e) : { result: { ok: true } }
  })
  return { files, runs, calls, listed, renames }
}

test('SDD cleanup checks Bash before redirect and checks direct CodeScout calls', async ($, on) => {
  const root = '/work/sdd-test'
  const hash = 'a'.repeat(40)
  let committed = false
  let redirected = 0
  const w = world(on, {
    cwd: root,
    env: { HOME },
    files: {
      [root + '/.git/HEAD']: 'ref: refs/heads/main\n',
      [root + '/.superpowers/sdd/plan/progress.md']: 'ledger\n',
    },
    run(argv) {
      if (argv[3] === 'hash-object') return { exitCode: 0, stdout: hash + '\n' }
      if (argv[3] === 'ls-tree') {
        return { exitCode: 0, stdout: committed ? '100644 blob ' + hash + '\tdocs/sdd/plan/progress.md\0' : '' }
      }
      return null
    },
  })
  on('mcp.call', () => {
    redirected += 1
    return ok('{"exit_code":0,"stdout":"","stderr":""}')
  })

  const command = 'rm -rf .superpowers/sdd/plan'
  for (const tool of ['Bash', 'mcp__codescout__run_command']) {
    const blocked: any = await $.tool.call({ tool, command } as any)
    expect(blocked.deny).toContain('Archive the SDD plan')
  }
  expect(redirected).toBe(0)
  expect(w.calls).toEqual([])

  committed = true
  const allowed: any = await $.tool.call({ tool: 'Bash', command })
  expect(allowed.result).toBeDefined()
  expect(redirected).toBe(1)
})

test('Claude Code refreshes only its current session slot without rescanning on each reply', async ($, on) => {
  const dir = '/probe-state/codescout/servers'
  const own = dir + '/own.json'
  const old = '2000-01-01T00:00:00.000Z'
  const slot = { ppid: 4242, session: 's-live', hook_at: old, hook_source: 'startup' }
  const w = world(on, {
    sid: 's-live',
    claudePid: '4242',
    env: { HOME, XDG_STATE_HOME: '/probe-state' },
    files: {
      [own]: JSON.stringify(slot),
      [dir + '/other-pid.json']: JSON.stringify({ ...slot, ppid: 4243 }),
      [dir + '/other-session.json']: JSON.stringify({ ...slot, session: 's-other' }),
      [dir + '/unstamped.json']: JSON.stringify({ ...slot, hook_at: null }),
    },
  })

  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs' } as any)
  const updated = JSON.parse(w.files[own] ?? '{}')
  expect(Date.parse(updated.hook_at)).toBeGreaterThan(Date.parse(old))
  expect(updated).toEqual({ ...slot, hook_at: updated.hook_at })
  expect(JSON.parse(w.files[dir + '/other-pid.json'] ?? '{}').hook_at).toBe(old)
  expect(JSON.parse(w.files[dir + '/other-session.json'] ?? '{}').hook_at).toBe(old)
  expect(JSON.parse(w.files[dir + '/unstamped.json'] ?? '{}').hook_at).toBeNull()

  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs' } as any)
  expect(w.listed.filter(path => path === dir)).toEqual([dir])
  expect(w.renames.map(([, destination]) => destination)).toEqual([own])
  expect(w.runs).toEqual([])
})

// A fixture's setup list as files of the world: a repository, a linked worktree, a file, a
// constitution, the environment.
function fromSetup(setup: any[]) {
  const files: Record<string, string> = {}
  const env: Record<string, string> = {}
  for (const s of sub(setup)) {
    if (s.git) files[`${s.git}/.git/HEAD`] = 'ref: refs/heads/main\n'
    else if (s.worktree) {
      const name = s.worktree.split('/').pop()
      files[`${s.worktree}/.git`] = `gitdir: ${W}/${s.of}/.git/worktrees/${name}\n`
      files[`${s.of}/.git/worktrees/${name}/HEAD`] = 'ref: refs/heads/feature\n'
      files[`${s.of}/.git/worktrees/${name}/commondir`] = '../..\n'
    } else if (s.file) files[s.file] = s.content
    else if (s.constitution) files[`${s.constitution}/docs/boxes/constitution/constitution/readme.md`] = '---\nkind: collection\n---\n'
    else if (s.env) Object.assign(env, s.env)
  }
  // a fixture's {ROOT} paths start with /w; the world's files are absolute
  const abs: Record<string, string> = {}
  for (const [k, v] of Object.entries(files)) abs[k.startsWith('/') ? k : `${W}/${k}`] = v
  return { files: abs, env }
}

const ENV = { HOME: `${W}/home`, CLAUDE_CONFIG_DIR: `${W}/cfg`, PATH: `${W}/bin` }
const CS_BIN = `${W}/bin/codescout`

test('edit group: a codescout write in a pending linked worktree is denied with the text editGuards gives', async ($, on) => {
  const c = FIXTURES.worktreeDeny
  const { files, env } = fromSetup(c.setup)
  const w = world(on, { cwd: sub(c.input.cwd), sid: c.input.session_id, env: { ...ENV, ...env }, files })

  const r: any = await $.tool.call({ tool: c.input.tool_name, ...c.input.tool_input } as any)

  expect(r.deny).toBe(sub(c.expected.deny))
  expect(w.calls.length).toBe(0)
})

// The mod knows no permission mode and counts it as auto: principal-stamp is dormant (a rewrite of a
// codescout call in auto mode voids the server's review, and the call and every retry are refused).

test('edit group: auto mode stamps nothing (the shared fixture)', async ($, on) => {
  const c = FIXTURES.autoStamp
  const { files, env } = fromSetup(c.setup)
  const w = world(on, { cwd: sub(c.input.cwd), sid: c.input.session_id, env: { ...ENV, ...env }, files })

  const r: any = await $.tool.call({ tool: c.input.tool_name, ...c.input.tool_input, agentId: c.input.agent_id } as any)

  expect(c.expected).toEqual({})
  expect(r.deny).toBeUndefined()
  expect(w.calls.length).toBe(1)
  expect(Object.keys(w.calls[0]).some(k => k.startsWith('dev.codescout.mcp/'))).toBe(false)
  expect(w.calls[0].path).toBe(c.input.tool_input.path)
})

test('edit group: the mod never rewrites the input of a subagent codescout call (the stamp case, no mode given)', async ($, on) => {
  const c = FIXTURES.stamp
  const { files, env } = fromSetup(c.setup)
  const w = world(on, { cwd: sub(c.input.cwd), sid: c.input.session_id, env: { ...ENV, ...env }, files })

  const r: any = await $.tool.call({ tool: c.input.tool_name, ...c.input.tool_input, agentId: c.input.agent_id } as any)

  // the core stamps this payload when it carries no permission_mode (Codex); the mod passes one
  expect(Object.keys(c.expected.updatedInput)).toContain('dev.codescout.mcp/agentId')
  expect(r.deny).toBeUndefined()
  expect(w.calls.length).toBe(1)
  const { tool, agentId, tool_use_id, ...args } = w.calls[0]
  expect(args).toEqual(c.input.tool_input)
})

// Auto mode reviews the tool input before the mod runs, and refuses a call whose input a hook then
// changes: the bootstrap goes on the spawn's prompt, never on the Agent call.
const foreign = {
  cwd: '/home/me/proj',
  env: ENV,
  files: {
    '/home/me/proj/.git/HEAD': 'ref',
    '/home/other/repo/.git/HEAD': 'ref',
    '/home/other/repo/src/a.rs': 'fn a() {}',
  },
}

test('agent group: the input of an Agent call naming a foreign repository is not rewritten', async ($, on) => {
  const w = world(on, foreign)

  const r: any = await $.tool.call({ tool: 'Agent', description: 'd', prompt: 'Read /home/other/repo/src/a.rs', subagent_type: 'Explore' } as any)

  expect(r.deny).toBeUndefined()
  expect(w.calls.length).toBe(1)
  expect(w.calls[0].prompt).toBe('Read /home/other/repo/src/a.rs')
})

test('agent spawn: a prompt naming a foreign repository gets the bootstrap, read-only for Explore', async ($, on) => {
  const spawns: any[] = []
  world(on, foreign)
  on('agent.spawn', (_: unknown, e: any) => {
    spawns.push(e)
    return { model: 'm', agentId: 'a1' }
  })

  await $.agent.spawn({ prompt: 'Read /home/other/repo/src/a.rs', description: 'd', subagentType: 'Explore' })

  expect(spawns.length).toBe(1)
  expect(spawns[0].prompt.startsWith('[[cs-explore-bootstrap]]')).toBe(true)
  expect(spawns[0].prompt).toContain('FOREIGN project at /home/other/repo')
  expect(spawns[0].prompt).toContain('READ-ONLY task')
  expect(spawns[0].prompt.endsWith('--- original task ---\nRead /home/other/repo/src/a.rs')).toBe(true)
  expect(spawns[0].description).toBe('d')
})

test('agent spawn: with no codescout in the session there is no bootstrap', async ($, on) => {
  const spawns: any[] = []
  world(on, { ...foreign, pool: ['Bash', 'Read'] })
  on('agent.spawn', (_: unknown, e: any) => {
    spawns.push(e)
    return { model: 'm', agentId: 'a1' }
  })

  await $.agent.spawn({ prompt: 'Read /home/other/repo/src/a.rs', description: 'd', subagentType: 'Explore' })

  expect(spawns.map(e => e.prompt)).toEqual(['Read /home/other/repo/src/a.rs'])
})

test('agent spawn: a prompt that stays in the session repository is passed on as written', async ($, on) => {
  const spawns: any[] = []
  world(on, foreign)
  on('agent.spawn', (_: unknown, e: any) => {
    spawns.push(e)
    return { model: 'm', agentId: 'a1' }
  })

  await $.agent.spawn({ prompt: 'Read /home/me/proj/src/a.rs', description: 'd', subagentType: 'general-purpose' })

  expect(spawns.map(e => e.prompt)).toEqual(['Read /home/me/proj/src/a.rs'])
})

test('post group: a codescout read_file moves its verified advice to context', async ($, on) => {
  const c = FIXTURES.relocate
  const blocks = c.input.tool_response
  const guide = { type: 'text', text: '<!-- auto-injected guide -->' }
  // as core answers an MCP tool: the content blocks as `result`, the joined text, and its ref
  const w = world(on, {
    cwd: '/tmp',
    sid: c.input.session_id,
    // the variable as the session started: the mod must answer it from $.session.id() at call time
    env: { ...ENV, CLAUDE_CODE_SESSION_ID: 'stale-at-start' },
    beneath: () => ({ ref: 7, result: [...blocks, guide], text: 'joined', isReadOnly: true }),
  })

  const r: any = await $.tool.call({ tool: 'mcp__codescout__read_file', path: 'src/lib.rs' } as any)

  // the relocation's gate needs hook_event_name 'PostToolUse', mcp_server.name 'codescout' and an
  // array tool_response: it acted, so postTool got all three
  expect(r.context).toEqual([c.expected.additionalContext])
  expect(r.result).toEqual([...c.expected.updatedToolOutput, guide])
  expect(r.ref).toBeUndefined()
  expect(r.text).toBeUndefined()
  expect(w.calls.length).toBe(1)
})

// The breaker: three refused native calls (three tools, one strike each) bring it to the threshold; a
// codescout read_file (a tool the last refusal names) clears it in the post group. The pre-tool group
// wrote it and the post group cleared it through the same in-memory temp state: the next refusal counts
// 1, not 4 (4 would stand the guard down). No file, no process.
test('post group: a codescout answer clears the breaker the pre-tool group wrote, in memory', async ($, on) => {
  // no HOME: the redirect stands aside and the guards decide
  const w = world(on, {
    env: { CLAUDE_CONFIG_DIR: `${W}/cfg`, PATH: `${W}/bin` },
    files: { [`${W}/solo/.git/HEAD`]: 'ref' },
    beneath: () => ({ result: [{ type: 'text', text: 'ok' }] }),
  })

  const grep: any = await $.tool.call({ tool: 'Grep', pattern: 'x', path: `${W}/solo/src` } as any)
  const glob: any = await $.tool.call({ tool: 'Glob', pattern: '**/*.rs', path: `${W}/solo` } as any)
  const read: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })
  expect(grep.deny).toBeDefined()
  expect(glob.deny).toBeDefined()
  expect(read.deny).toBeDefined()
  expect(read.deny).not.toContain('redirects in a row') // the mod lists the tools, so the guard never announces a stand-down

  const answered: any = await $.tool.call({ tool: 'mcp__codescout__read_file', path: 'src/a.rs' } as any)
  expect(answered.deny).toBeUndefined()

  const bash: any = await $.tool.call({ tool: 'Bash', command: 'cat src/a.rs' } as any)
  expect(bash.deny).toBeDefined()
  expect(Object.keys(w.files).filter(k => k.startsWith(`${DATA}/tmp`))).toEqual([])
  expect(w.runs.filter(a => a[0] === 'rm')).toEqual([])
  expect(w.calls.length).toBe(1)
})

test('post group: a result without blocks is read as one text block; the server comes from the tool name', async ($, on) => {
  const c = FIXTURES.relocate
  const text = c.input.tool_response[0].text
  world(on, { cwd: '/tmp', sid: c.input.session_id, env: ENV, beneath: () => ({ ref: 1, result: undefined, text }) })

  const a: any = await $.tool.call({ tool: 'mcp__codescout__read_file', path: 'a' } as any)
  const other: any = await $.tool.call({ tool: 'mcp__other__read_file', path: 'a' } as any)
  const nested: any = await $.tool.call({ tool: 'mcp__codescout__x__read_file', path: 'a' } as any)

  expect(a.result).toEqual(c.expected.updatedToolOutput)
  expect(a.context).toEqual([c.expected.additionalContext])
  expect(other.context).toBeUndefined()
  expect(other.ref).toBe(1)
  expect(nested.context).toBeUndefined()
})

test('pre-tool group: block_reads false lets the main agent read, a subagent (agentId) is still refused', async ($, on) => {
  const w = world(on, {
    env: ENV,
    files: { [`${W}/solo/.git/HEAD`]: 'ref', [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}' },
  })

  const main: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })
  const sub_: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs`, agentId: 'a1' } as any)

  expect(main.deny).toBeUndefined()
  expect(main.result).toEqual({ ok: true })
  expect(sub_.deny).toContain('symbols')
  expect(w.calls.length).toBe(1)
})

test('order: the redirect answers a native Read before the guard sees it', async ($, on) => {
  const w = world(on, { env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref' } })
  on('mcp.call', () => ok('1 line\n\nalpha'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.deny).toBeUndefined()
  expect(r.result.file.content).toBe('alpha')
  expect(w.calls.length).toBe(0)
})

test('native_tools: the guard beneath the stand-aside gets the key through its facts, so a native Read, Edit and Write are not refused', async ($, on) => {
  const key = `${W}/solo/.claude/codescout-companion.json`
  const w = world(on, { env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref', [key]: '{"native_tools": true}' }, run: DIRTY })

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })
  const ed: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })
  const wr: any = await $.tool.call({ tool: 'Write', file_path: `${W}/solo/src/b.ts`, content: 'x' })
  const sub_: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs`, agentId: 'a1' } as any)

  expect(r.deny).toBeUndefined()
  expect(ed.deny).toBeUndefined()
  expect(wr.deny).toBeUndefined()
  expect(sub_.deny).toBeUndefined()
  expect(w.calls.length).toBe(4)

  // the key lifts Read, Edit and Write only: Grep, Glob and Bash are still refused by the guard
  const before = w.calls.length
  for (const c of [
    { tool: 'Grep', pattern: 'x', path: `${W}/solo/src` },
    { tool: 'Glob', pattern: '**/*.rs', path: `${W}/solo` },
  ]) expect(((await $.tool.call(c as any)) as any).deny, c.tool).toBeDefined()
  expect(w.calls.length).toBe(before)
})

test('native_tools off: the same native Edit is refused by the guard beneath, as today', async ($, on) => {
  const key = `${W}/solo/.claude/codescout-companion.json`
  const w = world(on, { env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref', [key]: '{"native_tools": false}' }, run: DIRTY })

  const ed: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })

  expect(ed.deny).toContain('edit_code')
  expect(w.calls.length).toBe(0)
})

// A worktree-isolated subagent's calls carry the agent's own folder (toHookInput takes `info.cwd` from
// $.agent.list()). The handler and the guard must read native_tools from that one folder: the key file is
// git-ignored, so a worktree checkout has none unless it was put there.
test('native_tools: a worktree subagent follows its own folder, not the session\'s: session on, worktree off -> redirected', async ($, on) => {
  const WT = `${W}/wt`
  const w = world(on, {
    env: ENV,
    files: {
      [`${W}/solo/.git/HEAD`]: 'ref',
      [`${W}/solo/.claude/codescout-companion.json`]: '{"native_tools": true}',
      [`${WT}/.git/HEAD`]: 'ref',
    },
  })
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'general-purpose', description: 'd', status: 'running', cwd: WT }] }))
  on('mcp.call', () => ok('1 line\n\nalpha'))

  const sub_: any = await $.tool.call({ tool: 'Read', file_path: `${WT}/src/a.rs`, agentId: 'a1' } as any)
  const main: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  // the subagent's folder has no key: answered by read_file as today, nothing refused beneath
  expect(sub_.deny).toBeUndefined()
  expect(sub_.result.file.content).toBe('alpha')
  // the main agent, in the session's folder, stands aside
  expect(main.deny).toBeUndefined()
  expect(main.result).toEqual({ ok: true })
  expect(w.calls.length).toBe(1)
})

test('native_tools: a worktree subagent follows its own folder, not the session\'s: session off, worktree on -> stands aside, guard lets it through', async ($, on) => {
  const WT = `${W}/wt`
  const w = world(on, {
    env: ENV,
    files: {
      [`${W}/solo/.git/HEAD`]: 'ref',
      [`${WT}/.git/HEAD`]: 'ref',
      [`${WT}/.claude/codescout-companion.json`]: '{"native_tools": true}',
    },
  })
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'general-purpose', description: 'd', status: 'running', cwd: WT }] }))
  on('mcp.call', () => ok('1 line\n\nalpha'))

  const sub_: any = await $.tool.call({ tool: 'Read', file_path: `${WT}/src/a.rs`, agentId: 'a1' } as any)

  expect(sub_.deny).toBeUndefined()
  expect(sub_.result).toEqual({ ok: true })
  expect(w.calls.length).toBe(1)
})

// ---- a tool in two groups: Edit is in the pre-tool group (outer) and the edit group (inner) ----------

const DIRTY = (argv: readonly string[]) =>
  argv[0] === 'git' && argv[1] === 'status' ? { exitCode: 0, stdout: ' M src/a.ts\n' } : null
const dirtyMarkers = (files: Record<string, string>) => Object.keys(files).filter(k => k.includes('/.buddy/') && k.includes('/edited-'))

test('two groups: the outer group (pre-tool) refuses a native Edit before the edit group claims its dirty-check marker', async ($, on) => {
  const w = world(on, { env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref' }, run: DIRTY })

  const r: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })

  expect(r.deny).toContain('edit_code')
  expect(w.calls.length).toBe(0)
  // the edit group never ran: no once-per-path marker, no git status
  expect(dirtyMarkers(w.files)).toEqual([])
  expect(w.runs.some(a => a[0] === 'git')).toBe(false)

  // so the retry through edit_code still gets the dirty-file advice
  const retry: any = await $.tool.call({ tool: 'mcp__codescout__edit_code', path: 'src/a.ts', symbol: 'f', body: 'x' } as any)

  expect(retry.deny).toBeUndefined()
  expect(retry.context.join('\n')).toContain('`src/a.ts` has uncommitted changes')
  expect(dirtyMarkers(w.files).length).toBe(1)
  expect(w.calls.length).toBe(1)
})

test('two groups: the inner group (edit, the constitution rule) refuses an Edit the pre-tool guard lets pass', async ($, on) => {
  const c = FIXTURES.constitution
  const { files, env } = fromSetup(c.setup)
  const w = world(on, {
    cwd: sub(c.input.cwd),
    sid: c.input.session_id,
    env: ENV,
    // block_reads false: the pre-tool guard stands aside for the main agent
    files: { ...files, [CS_BIN]: '', [`${sub(c.input.cwd)}/.claude/codescout-companion.json`]: '{"block_reads": false}' },
    run: argv => (argv[0] === CS_BIN && argv[1] === 'constitution-check' ? { exitCode: 0, stdout: env.CS_STUB_RESPONSE ?? '' } : DIRTY(argv)),
  })

  const r: any = await $.tool.call({ tool: 'Edit', file_path: c.input.tool_input.path, old_string: 'a', new_string: 'b' })

  expect(r.deny).toBe(c.expected.deny)
  expect(w.calls.length).toBe(0)
  expect(w.runs.some(a => a[0] === CS_BIN)).toBe(true)
})

test('two groups: after three strikes the pre-tool guard still refuses a native source Edit, with no stand-down', async ($, on) => {
  const w = world(on, { env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref' }, run: DIRTY })
  // the breaker past its threshold: three refused native calls of three tools count three strikes, and
  // the pre-tool guard still does not stand down for the Edit (the fourth): the mod lists codescout's tools
  for (const c of [
    { tool: 'Grep', pattern: 'x', path: `${W}/solo/src` },
    { tool: 'Glob', pattern: '**/*.rs', path: `${W}/solo` },
    { tool: 'Read', file_path: `${W}/solo/src/a.rs` },
  ]) expect(((await $.tool.call(c as any)) as any).deny).toBeDefined()

  const r: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })

  expect(r.deny).toContain('edit_code')
  expect(r.deny).not.toContain('stood its guard down')
  expect(w.calls.length).toBe(0)
})

// ---- fail open ---------------------------------------------------------------------------------------

test('a guard that throws hands the call on: modIo cannot read the environment', async ($, on) => {
  const w = world(on, { files: { [`${W}/solo/.git/HEAD`]: 'ref' }, run: DIRTY })
  on('env.get', () => {
    throw new Error('env refused')
  })

  const edit: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })
  const agent: any = await $.tool.call({ tool: 'Agent', description: 'd', prompt: 'p', subagent_type: 'general-purpose' } as any)
  const mcp: any = await $.tool.call({ tool: 'mcp__codescout__read_file', path: 'a' } as any)

  for (const r of [edit, agent, mcp]) {
    expect(r.deny).toBeUndefined()
    expect(r.result).toEqual({ ok: true })
  }
  // each call reached the tool exactly once: a hook that failed did not run it twice
  expect(w.calls.length).toBe(3)
})

test('a guard that throws hands the call on: the tool pool cannot be read', async ($, on) => {
  const w = world(on, { env: ENV, pool: 'throw', files: { [`${W}/solo/.git/HEAD`]: 'ref' } })

  const r: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })

  expect(r.deny).toBeUndefined()
  expect(r.result).toEqual({ ok: true })
  expect(w.calls.length).toBe(1)
})

// A hook that throws is skipped, and with it every hook of this plugin beneath it, `.catch` or not
// (measured under `claude plugin test`). Each hook therefore hands the call on from its own body.

test('a group that fails does not disable the groups beneath it: the edit group still gives its advice', async ($, on) => {
  let n = 0
  // the first hook to ask (the pre-tool group, outermost of the guards) fails; the next one is answered
  const sid = () => {
    if (n++ === 0) throw new Error('first ask fails')
    return 's1'
  }
  const w = world(on, { sid, env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref' }, run: DIRTY })

  const r: any = await $.tool.call({ tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' })

  expect(r.deny).toBeUndefined()
  expect((r.context ?? []).join('\n')).toContain('has uncommitted changes')
  expect(w.calls.length).toBe(1)
})

test('a redirect hook that fails lets the guards decide', async ($, on) => {
  let n = 0
  // the redirect's gate asks first and fails; the guard's own ask is answered
  const cwd = () => {
    if (n++ === 0) throw new Error('first ask fails')
    return `${W}/solo`
  }
  const w = world(on, { cwd, env: ENV, files: { [`${W}/solo/.git/HEAD`]: 'ref' } })
  on('mcp.call', () => ok('1 line\n\nalpha'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.deny).toContain('symbols')
  expect(w.calls.length).toBe(0)
})

// ---- the tool runs once: a tool that throws is never run a second time by a hook's catch ----------

const settle = async (p: Promise<unknown>) => {
  try {
    return await p
  } catch (x) {
    return { thrown: String(x) }
  }
}

// no codescout in the pool: the pre-tool guard passes the native calls on to the tool
const THROWING_TOOLS = [
  { tool: 'Edit', file_path: `${W}/solo/src/a.ts`, old_string: 'a', new_string: 'b' },
  { tool: 'mcp__codescout__read_file', path: 'src/a.ts' },
  { tool: 'Agent', description: 'd', prompt: 'p', subagent_type: 'general-purpose' },
  // no codescout in the pool: the redirect stands aside, then the pre-tool and post groups run
  { tool: 'Bash', command: 'make' },
]
for (const c of THROWING_TOOLS) {
  test(`a tool that throws runs exactly once: ${c.tool}`, async ($, on) => {
    const w = world(on, { env: ENV, pool: [], files: { [`${W}/solo/.git/HEAD`]: 'ref' }, run: DIRTY, beneath: 'throw' })

    await settle($.tool.call(c as any))

    expect(w.calls.length).toBe(1)
  })
}

// ---- the mod says it is alive: the marker the UserPromptSubmit command hook looks for --------------
// <data folder>/mod-alive/<session id>, written at session.start and at every prompt.submit (a /clear
// gives a new session id and no new session.start).

const ALIVE = `${DATA}/mod-alive`

test('session.start writes the alive marker of the current session', async ($, on) => {
  const w = world(on, { sid: 'sA' })
  on('session.start', () => ({ cwd: '/proj' }))
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  expect(Object.keys(w.files).filter(k => k.startsWith(ALIVE))).toEqual([`${ALIVE}/sA`])
})

test('prompt.submit writes the marker, and a /clear-style new session id gets its own', async ($, on) => {
  let sid = 'sA'
  const w = world(on, { sid: () => sid })
  on('prompt.submit', (_: unknown, e: any) => ({ text: e.text }))
  await $.prompt.submit({ text: 'hello' })
  sid = 'sB'
  await $.prompt.submit({ text: 'again' })
  expect(Object.keys(w.files).filter(k => k.startsWith(ALIVE)).sort()).toEqual([`${ALIVE}/sA`, `${ALIVE}/sB`])
})

test('the marker is written before the hooks beneath run (the settings hooks run beneath prompt.submit)', async ($, on) => {
  const w = world(on, { sid: 'sA' })
  let seen: boolean | null = null
  on('prompt.submit', () => {
    seen = `${ALIVE}/sA` in w.files
    return { text: 'hello' }
  })
  await $.prompt.submit({ text: 'hello' })
  expect(seen).toBe(true)
})

test('a marker that cannot be written does not stop the prompt', async ($, on) => {
  world(on, { sid: 'sA', writeFails: true })
  let reached = false
  on('prompt.submit', () => {
    reached = true
    return { text: 'hello' }
  })
  await $.prompt.submit({ text: 'hello' })
  expect(reached).toBe(true)
})

// ---- the sweep of old alive markers at session.start ----------------------------------------------------
// Markers older than 7 days are removed in one process; none that old, no process at all.

const DAY = 24 * 60 * 60 * 1000
const entry = (name: string, ageMs: number, kind = 'file') => ({ name, kind, size: 1, mtimeMs: kind === 'file' ? Date.now() - ageMs : 0 })
const startSession = async ($: any, on: any) => {
  let reached = false
  on('session.start', () => {
    reached = true
    return { cwd: '/proj' }
  })
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  return reached
}

test('sweep: no marker older than 7 days, no process', async ($, on) => {
  const w = world(on, { sid: 'sA', list: { [ALIVE]: [entry('sA', 0), entry('old', 6 * DAY), entry('old.warned', 6 * DAY)] } })

  expect(await startSession($, on)).toBe(true)

  expect(w.runs).toEqual([])
  expect(`${ALIVE}/sA` in w.files).toBe(true)
})

test('sweep: the expired markers, and only those, go in one process', async ($, on) => {
  const w = world(on, {
    sid: 'sA',
    list: { [ALIVE]: [entry('sA', 0), entry('x1', 8 * DAY), entry('x1.warned', 8 * DAY), entry('young', 2 * DAY), entry('d', 30 * DAY, 'dir')] },
  })

  expect(await startSession($, on)).toBe(true)

  expect(w.runs).toEqual([['rm', '-f', '--', `${ALIVE}/x1`, `${ALIVE}/x1.warned`]])
})

test('sweep: on Windows one del, and a path that cmd would parse again is left alone', async ($, on) => {
  const w = world(on, { sid: 'sA', platform: 'windows', list: { [ALIVE]: [entry('x1', 8 * DAY), entry('a&b', 8 * DAY)] } })

  expect(await startSession($, on)).toBe(true)

  expect(w.runs).toEqual([['cmd', '/c', 'del', '/q', '\\data\\companion\\mod-alive\\x1']])
})

test('sweep: Windows deletes at most 50 expired paths, oldest first, and finishes the rest next time', async ($, on) => {
  const expired = Array.from({ length: 55 }, (_, i) => entry(`old-${String(i).padStart(2, '0')}`, (55 - i + 7) * DAY))
  const list = { [ALIVE]: expired }
  const w = world(on, {
    sid: 'sA',
    platform: 'windows',
    list,
    run: argv => {
      const deleted = new Set(argv.slice(4).map(path => path.split('\\').at(-1)))
      list[ALIVE] = list[ALIVE].filter(item => !deleted.has(item.name))
      return { exitCode: 0, stdout: '' }
    },
  })

  // `on` may register a handler only before the first `$` call, so register once and start twice.
  let reached = 0
  on('session.start', () => {
    reached++
    return { cwd: '/proj' }
  })
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  expect(reached).toBe(2)

  expect(w.runs[0]).toEqual([
    'cmd', '/c', 'del', '/q',
    ...Array.from({ length: 50 }, (_, i) => `\\data\\companion\\mod-alive\\old-${String(i).padStart(2, '0')}`),
  ])
  expect(w.runs[1]).toEqual([
    'cmd', '/c', 'del', '/q',
    ...Array.from({ length: 5 }, (_, i) => `\\data\\companion\\mod-alive\\old-${String(i + 50).padStart(2, '0')}`),
  ])
})

test('sweep: a folder that cannot be listed starts nothing and the session starts', async ($, on) => {
  const w = world(on, { sid: 'sA', list: 'throw' })

  expect(await startSession($, on)).toBe(true)

  expect(w.runs).toEqual([])
  expect(`${ALIVE}/sA` in w.files).toBe(true)
})

// ---- Monitor: refused only where run_command can take its place ----------------------------------------
// The refusal points at run_command(run_in_background=true): it is given when the pool holds
// mcp__codescout__run_command and block_reads is not false (a subagent is refused as the redirect
// treats it, whatever block_reads says). Otherwise the call goes on to the tool.

const MONITOR_DENY =
  'Monitor is not used here. For a long job call run_command(command, run_in_background=true), then end your turn: ' +
  'the codescout-companion hook wakes the session when the job ends. Do not poll. In a subagent, where no wake ' +
  'arrives, run the command in the foreground with timeout_secs.'
const MONITOR = { tool: 'Monitor', command: 'tail -f x', description: 'd', timeout_ms: 1000 }

test('Monitor is refused with the fix when the pool holds run_command and block_reads is not false', async ($, on) => {
  const w = world(on)

  const r: any = await $.tool.call(MONITOR as any)

  expect(r.deny).toBe(MONITOR_DENY)
  expect(w.calls.length).toBe(0)
})

test('Monitor goes on to the tool when the pool has no run_command', async ($, on) => {
  const w = world(on, { pool: ['mcp__codescout__read_file', 'mcp__codescout__symbols'] })

  const r: any = await $.tool.call(MONITOR as any)

  expect(r.deny).toBeUndefined()
  expect(r.result).toEqual({ ok: true })
  expect(w.calls.length).toBe(1)
})

test('Monitor: block_reads false lets the main agent use it, a subagent is still refused', async ($, on) => {
  const w = world(on, { files: { [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}' } })

  const main: any = await $.tool.call(MONITOR as any)
  const sub_: any = await $.tool.call({ ...MONITOR, agentId: 'a1' } as any)

  expect(main.deny).toBeUndefined()
  expect(main.result).toEqual({ ok: true })
  expect(sub_.deny).toBe(MONITOR_DENY)
  expect(w.calls.length).toBe(1)
})

test('Monitor goes on to the tool when the pool cannot be read', async ($, on) => {
  const w = world(on, { pool: 'throw' })

  const r: any = await $.tool.call(MONITOR as any)

  expect(r.deny).toBeUndefined()
  expect(r.result).toEqual({ ok: true })
  expect(w.calls.length).toBe(1)
})

// ---- the box tool: one call finds or lists the entries of the repository boxes ---------------------
// hooks/box-tool.ts. The codescout binary is the self-bin found by `sh -c ls`; `cli` maps the argv after
// the binary (joined by a space) to the JSON the CLI prints.

const BOXBIN = '/cs/codescout'
const entryFile = (o: { created?: string; topics?: string[]; body?: string; crlf?: boolean } = {}) => {
  const front = ['---', 'key: x', ...(o.created ? [`created: ${o.created}`] : []), ...(o.topics ? ['topics:', ...o.topics.map(t => `- ${t}`)] : []), '---']
  const txt = `${front.join('\n')}\n# Title\n\n${o.body ?? 'The first paragraph of the entry.'}\n\nSecond paragraph.\n`
  return o.crlf ? txt.replace(/\n/g, '\r\n') : txt
}
const boxWorld = (on: any, cli: Record<string, unknown>, files: Record<string, string> = {}, pool?: string[], opt: { cwd?: string; root?: string; env?: Record<string, string>; sh?: string; failBins?: string[]; throwBins?: string[]; stderrBins?: string[]; stderr?: string } = {}) => {
  const cmds: string[] = []
  const bins: string[] = []
  const BOXTOOLS = POOL
  const defaultRoot = !('box --json' in cli)
  const rootView = { shown: true, collections: ['bugs', 'nope', 'a', 'b', 'codemode'].map(k => ({ key: k, box: k, address: `${k}/${k}` })).concat([{ key: 'bugs', box: 'bugs', address: 'bugs' }]) }
  const w = world(on, {
    pool: pool ?? BOXTOOLS,
    files,
    cwd: opt.cwd,
    env: opt.env ?? { CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: '1' },
    run: argv => {
      if (argv[0] === 'git') return opt.root ? { exitCode: 0, stdout: `${opt.root}\n` } : null
      if (argv[0] === 'sh') return { exitCode: 0, stdout: opt.sh ?? `${BOXBIN}\n` }
      if (argv[0] !== BOXBIN && argv[0] !== 'codescout') return null
      bins.push(argv[0])
      if (opt.throwBins?.includes(argv[0])) return 'throw'
      if (opt.stderrBins?.includes(argv[0])) return { exitCode: 1, stdout: '', stderr: 'failed to start: ENOENT' }
      if (opt.failBins?.includes(argv[0])) return { exitCode: 127, stdout: '' }
      // the CLI runs against the project root, not the process cwd: `box --project <root> …`
      const rest = argv.slice(1)
      const at = rest.indexOf('--project')
      const given = at >= 0 ? rest.splice(at, 2)[1] : undefined
      if (given !== (opt.root ?? opt.cwd ?? `${W}/solo`)) return { exitCode: 1, stdout: `wrong --project ${given}` }
      const key = rest.join(' ')
      if (defaultRoot && key === 'box --json') return { exitCode: 0, stdout: JSON.stringify(rootView) }
      cmds.push(key)
      return key in cli ? { exitCode: 0, stdout: JSON.stringify(cli[key]), stderr: opt.stderr } : { exitCode: 1, stdout: 'unknown command' }
    },
  })
  return { ...w, cmds, bins }
}
const BOXCALL = (args: Record<string, unknown>) => ({ tool: TOOL_NAME, ...args }) as any
const boxOut = (r: any) => JSON.parse(r.result)
const hit = (key: string, status = 'open', path = `docs/boxes/bugs/bugs/${key}.md`) => ({ key, status, title: `T ${key}`, path, line: 3, match: `m ${key}` })
const ent = (key: string, status = 'open', path = `docs/boxes/bugs/bugs/${key}.md`) => ({ key, status, title: `T ${key}`, kind: 'bug', path, archived: false, tags: [] })
const abs = (p: string) => `${W}/solo/${p}`

test('box tool: session.start registers the tool when codescout is in the pool', async ($, on) => {
  boxWorld(on, {})
  const regs: any[] = []
  on('tool.register', (_: unknown, e: any) => {
    regs.push(e)
    return { value: { tool: TOOL_NAME } }
  })
  on('session.start', () => ({ cwd: '/proj' }))
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  expect(regs.length).toBe(1)
  expect(Object.keys(regs[0].inputSchema.properties).sort()).toEqual(['box', 'limit', 'query', 'status', 'topic'])
})

test('box tool: no codescout in the pool, nothing is registered', async ($, on) => {
  boxWorld(on, {}, {}, ['Read', 'Bash'])
  const regs: any[] = []
  on('tool.register', (_: unknown, e: any) => {
    regs.push(e)
    return { value: { tool: TOOL_NAME } }
  })
  on('session.start', () => ({ cwd: '/proj' }))
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  expect(regs).toEqual([])
})

test('box tool: query + box runs "box <key> find <query>" and returns records with created, topics and lead read from the entry files', async ($, on) => {
  const p = 'docs/boxes/bugs/bugs/a.md'
  const w = boxWorld(on, { 'box bugs find fix --all --json': { shown: true, hits: [hit('a')] } }, {
    [abs(p)]: entryFile({ created: '2026-11-30', topics: ['hooks', 'mod'], body: 'x'.repeat(500) }),
  })
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'fix', box: 'bugs' })))
  expect(w.cmds).toEqual(['box bugs find fix --all --json'])
  expect(o.total).toBe(1)
  expect(o.shown).toBe(1)
  expect(o.entries[0]).toMatchObject({ box: 'bugs', key: 'a', status: 'open', created: '2026-11-30', topics: ['hooks', 'mod'], match: 'm a' })
  expect(o.entries[0].lead.length).toBeLessThanOrEqual(300)
})

test('box tool: no status passes --all to list and find: a closed entry is returned with its status; status "all" is the same', async ($, on) => {
  const w = boxWorld(on, {
    'box bugs list --all --json': { shown: true, entries: [ent('a'), ent('b', 'fixed')] },
    'box bugs find x --all --json': { shown: true, hits: [hit('a'), hit('b', 'fixed')] },
  })
  const list = boxOut(await $.tool.call(BOXCALL({ box: 'bugs' })))
  const all = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', status: 'all' })))
  const found = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', query: 'x' })))
  expect(list.entries.map((e: any) => `${e.key}:${e.status}`)).toEqual(['a:open', 'b:fixed'])
  expect(all.entries).toEqual(list.entries)
  expect(found.entries.map((e: any) => e.status)).toEqual(['open', 'fixed'])
  expect(w.cmds).toEqual(['box bugs list --all --json', 'box bugs list --all --json', 'box bugs find x --all --json'])
})

test('box tool: status "open" keeps only the open entries', async ($, on) => {
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [ent('a'), ent('b', 'fixed')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', status: 'open' })))
  expect(o.entries.map((e: any) => e.key)).toEqual(['a'])
})

test('box tool: topic filters every candidate, not the first 80', async ($, on) => {
  const entries = Array.from({ length: 100 }, (_, i) => ent(`e${i}`))
  const files: Record<string, string> = {}
  for (const e of entries) files[abs(e.path)] = entryFile({ topics: e.key === 'e89' ? ['wanted'] : ['other'] })
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries } }, files)
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', topic: 'wanted' })))
  expect(o.total).toBe(1)
  expect(o.entries[0].key).toBe('e89')
})

test('box tool: an unknown box returns an error field, not a throw', async ($, on) => {
  boxWorld(on, {})
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'nope' })))
  expect(o).toMatchObject({ total: 0, shown: 0, entries: [] })
  expect(typeof o.error).toBe('string')
  expect(o.error.length).toBeLessThanOrEqual(200)
})

test('box tool: CRLF frontmatter and a missing topics field do not throw', async ($, on) => {
  const e1 = ent('a')
  const e2 = ent('b')
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [e1, e2] } }, {
    [abs(e1.path)]: entryFile({ created: '2026-11-30', topics: ['t'], crlf: true }),
    [abs(e2.path)]: entryFile({}),
  })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs' })))
  expect(o.total).toBe(2)
  expect(o.entries[0].created).toBe('2026-11-30')
  expect(o.entries[0].topics).toEqual(['t'])
  expect(o.entries[1].topics).toEqual([])
  expect(o.entries[1].lead).toContain('first paragraph')
})

test('box tool: the collections of the root view are addressed by address (claude-mod/scratchpad), never by the bare key', async ($, on) => {
  const w = boxWorld(on, {
    'box --json': { shown: true, collections: [{ key: 'bugs', box: 'bugs', address: 'bugs/bugs' }, { key: 'scratchpad', box: 'claude-mod', address: 'claude-mod/scratchpad' }] },
    'box bugs/bugs list --all --json': { shown: true, entries: [ent('a')] },
    'box claude-mod/scratchpad list --all --json': { shown: true, entries: [ent('s', 'open', 'docs/boxes/claude-mod/scratchpad/s.md')] },
  })
  const o = boxOut(await $.tool.call(BOXCALL({})))
  expect(w.cmds).toEqual(['box --json', 'box bugs/bugs list --all --json', 'box claude-mod/scratchpad list --all --json'])
  expect(o.entries.map((e: any) => `${e.box}:${e.key}`)).toEqual(['bugs:a', 'claude-mod:s'])
})

test('box tool: status "all" with a query passes --all to find, so a closed entry is found', async ($, on) => {
  const w = boxWorld(on, { 'box bugs find fix --all --json': { shown: true, hits: [hit('a', 'fixed')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'fix', box: 'bugs', status: 'all' })))
  expect(w.cmds).toEqual(['box bugs find fix --all --json'])
  expect(o.entries[0].status).toBe('fixed')
})

test('box tool: with no box key, each record\'s box is read from its path (docs/boxes/<box>/<collection>/…)', async ($, on) => {
  boxWorld(on, { 'box find fix --all --json': { shown: true, hits: [hit('a', 'open', 'docs/boxes/claude-mod/scratchpad/a.md'), hit('b', 'open', 'docs/boxes/bugs/bugs/b.md')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'fix' })))
  expect(o.entries.map((e: any) => e.box)).toEqual(['claude-mod', 'bugs'])
})

test('box tool: {shown:false, not_shown:"…"} from the CLI becomes {total:0, shown:0, entries:[], error:<not_shown>}', async ($, on) => {
  boxWorld(on, { 'box nope list --all --json': { shown: false, not_shown: 'no box nope' } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'nope' })))
  expect(o).toEqual({ total: 0, shown: 0, entries: [], error: 'no box nope' })
})

test('box tool: the session cwd is a subdirectory and the CLI paths are root-relative: reads hit <root>/docs/boxes/...', async ($, on) => {
  const e1 = ent('a')
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [e1] } }, {
    [`${W}/repo/${e1.path}`]: entryFile({ created: '2026-11-30', topics: ['t'] }),
  }, undefined, { cwd: `${W}/repo/codescout-companion`, root: `${W}/repo` })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', topic: 't' })))
  expect(o.total).toBe(1)
  expect(o.entries[0].created).toBe('2026-11-30')
  expect(o.error).toBeUndefined()
})

test('box tool: every read of a non-empty pool fails: the answer carries an error field', async ($, on) => {
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [ent('a')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs' })))
  expect(o.total).toBe(1)
  expect(o.error).toBe('entry files unreadable')
})

test('box tool: a second session.start with no codescout in the pool registers nothing', async ($, on) => {
  // The flag isBoxRegistered() lives in the module instance of the plugin, which a test cannot reach;
  // the registration through the tool.register mock is what shows here.
  const pool = ['mcp__codescout__symbols']
  boxWorld(on, {}, {}, pool)
  const regs: any[] = []
  on('tool.register', (_: unknown, e: any) => {
    regs.push(e)
    return { value: { tool: TOOL_NAME } }
  })
  on('session.start', () => ({ cwd: '/proj' }))
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  pool.splice(0, pool.length, 'Read')
  await $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
  expect(regs.length).toBe(1)
})

// ---- the box brief: agent.spawn carries the call shape to a subagent --------------------------------

const spawnWorld = (on: any, pool?: string[], regName: string = TOOL_NAME, env?: Record<string, string>) => {
  boxWorld(on, {}, {}, pool, { env })
  on('tool.register', () => ({ value: { tool: regName } }))
  on('session.start', () => ({ cwd: '/proj' }))
  const seen: any[] = []
  on('agent.spawn', (_: unknown, e: any) => {
    seen.push(e)
    return { model: 'm', agentId: 'a1' }
  })
  return seen
}
const start = ($: any) => $.session.start({ cwd: '/proj', surface: null, isInteractive: false })
const spawn = ($: any, prompt: string) => $.agent.spawn({ prompt, description: 'd', subagentType: 'general-purpose' })

test('box brief: agent.spawn appends BOX_BRIEF to the prompt when the tool is registered', async ($, on) => {
  const seen = spawnWorld(on)
  await start($)
  await spawn($, 'Do the work.')
  expect(seen.length).toBe(1)
  expect(seen[0].prompt.startsWith('Do the work.')).toBe(true)
  expect(seen[0].prompt.endsWith(BOX_BRIEF)).toBe(true)
})

test('box brief: no tool registered, the prompt is unchanged', async ($, on) => {
  const seen = spawnWorld(on, ['Read', 'Bash'])
  await start($)
  await spawn($, 'Do the work.')
  expect(seen[0].prompt).toBe('Do the work.')
})

test('box brief: a prompt that holds the brief gets it once', async ($, on) => {
  const seen = spawnWorld(on)
  await start($)
  const p = `Do the work.\n\n${BOX_BRIEF}`
  await spawn($, p)
  expect(seen[0].prompt).toBe(p)
})

test('box brief: a second session.start with no codescout in the pool leaves the prompt unchanged', async ($, on) => {
  const pool = ['mcp__codescout__symbols']
  const seen = spawnWorld(on, pool)
  await start($)
  await spawn($, 'one')
  expect(seen[0].prompt.endsWith(BOX_BRIEF)).toBe(true)
  pool.splice(0, pool.length, 'Read')
  await start($)
  await spawn($, 'two')
  expect(seen[1].prompt).toBe('two')
})

test('box brief: BOX_BRIEF is at most 400 characters and names the tool, its call shape, and grep', () => {
  expect(BOX_BRIEF.length).toBeLessThanOrEqual(400)
  expect(BOX_BRIEF).toContain(`tools['${TOOL_NAME}']`)
  for (const k of ['query', 'box', 'status', 'topic', 'limit', 'JSON.parse', 'total', 'entries', 'cut', 'failed', 'error', 'grep', 'total counts every status: to count one, pass status', 'cut?, failed?, error?, note?}']) expect(BOX_BRIEF).toContain(k)
})

// ---- fix wave: name, Code Mode gate, cuts, not_done, read-only box, resume -----------------

test('box tool: the real name is mcp__codescout-companion__box', () => {
  expect(TOOL_NAME).toBe('mcp__codescout-companion__box')
})

test('box tool: a registered name other than TOOL_NAME leaves the prompt unchanged', async ($, on) => {
  const seen = spawnWorld(on, undefined, 'mcp__other__box')
  await start($)
  await spawn($, 'Do the work.')
  expect(seen[0].prompt).toBe('Do the work.')
})

test('box tool: codescout in the pool and Code Mode on registers the tool', async ($, on) => {
  boxWorld(on, {}, {}, ['mcp__codescout__symbols'])
  const regs: any[] = []
  on('tool.register', (_: unknown, e: any) => (regs.push(e), { value: { tool: TOOL_NAME } }))
  on('session.start', () => ({ cwd: '/proj' }))
  await start($)
  expect(regs.length).toBe(1)
})

test('box tool: codescout in the pool, Code Mode env unset: nothing registered, the prompt unchanged', async ($, on) => {
  const seen = spawnWorld(on, ['mcp__codescout__symbols'], TOOL_NAME, {})
  await start($)
  await spawn($, 'Do the work.')
  expect(seen[0].prompt).toBe('Do the work.')
})

test('box tool: 250 entries with a topic: the answer says how many were read (cut)', async ($, on) => {
  const entries = Array.from({ length: 250 }, (_, i) => ent(`e${i}`))
  const files: Record<string, string> = {}
  for (const e of entries) files[abs(e.path)] = entryFile({ topics: ['t'] })
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries } }, files)
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', topic: 't' })))
  expect(o.cut).toBe('read 200 of 250; narrow with query or status')
})

test('box tool: limit 100 reads 100 entries, every one has a lead, no cut', async ($, on) => {
  const entries = Array.from({ length: 150 }, (_, i) => ent(`e${i}`))
  const files: Record<string, string> = {}
  for (const e of entries) files[abs(e.path)] = entryFile({})
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries } }, files)
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', limit: 100 })))
  expect(o.entries.length).toBe(100)
  expect(o.entries.every((e: any) => typeof e.lead === 'string')).toBe(true)
  expect(o.cut).toBeUndefined()
})

test('box tool: {done:false, not_done:"…"} from the CLI becomes the error field', async ($, on) => {
  boxWorld(on, { 'box bugs find x --all --json': { done: false, not_done: '`find` needs a text' } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', query: 'x' })))
  expect(o).toEqual({ total: 0, shown: 0, entries: [], error: '`find` needs a text' })
})

test('box tool: a box that is not in the root view is refused and no codescout verb runs (box:"add")', async ($, on) => {
  const w = boxWorld(on, {})
  for (const b of ['add', '-h', 'close']) {
    const o = boxOut(await $.tool.call(BOXCALL({ box: b })))
    expect(typeof o.error).toBe('string')
    expect(o.entries).toEqual([])
  }
  expect(w.cmds).toEqual([])
})

test('box tool: box:"bugs" (a key of the root view) works', async ($, on) => {
  const w = boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [ent('a')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs' })))
  expect(o.total).toBe(1)
  expect(w.cmds).toEqual(['box bugs list --all --json'])
})

test('box tool: one box of several fails: its address is named in failed, the others are returned', async ($, on) => {
  boxWorld(on, {
    'box --json': { shown: true, collections: [{ key: 'a', box: 'a', address: 'a/a' }, { key: 'b', box: 'b', address: 'b/b' }] },
    'box a/a list --all --json': { shown: true, entries: [ent('x', 'open', 'docs/boxes/a/a/x.md')] },
    'box b/b list --all --json': { shown: false, not_shown: 'broken' },
  })
  const o = boxOut(await $.tool.call(BOXCALL({})))
  expect(o.total).toBe(1)
  expect(o.failed).toEqual(['b/b'])
})

test('box brief: a resumed spawn is passed through unchanged', async ($, on) => {
  const seen = spawnWorld(on)
  await start($)
  await $.agent.spawn({ prompt: 'again', description: 'd', subagentType: 'general-purpose', resume: { agentId: 'a1' } } as any)
  expect(seen[0].prompt).toBe('again')
})

test('box tool: Code Mode on but no codescout tool in the pool: nothing registered', async ($, on) => {
  const seen = spawnWorld(on, ['Read', 'Bash'])
  await start($)
  await spawn($, 'Do the work.')
  expect(seen[0].prompt).toBe('Do the work.')
})

test('box tool: a box key with two collections returns the entries of both', async ($, on) => {
  boxWorld(on, {
    'box codemode list --all --json': {
      shown: true,
      box: 'codemode',
      collections: [
        { key: 'c1', entries: [ent('x', 'open', 'docs/boxes/codemode/c1/x.md')], hidden: { terminal: 0, archived: 0 } },
        { key: 'c2', entries: [ent('y', 'open', 'docs/boxes/codemode/c2/y.md')], hidden: { terminal: 0, archived: 0 } },
      ],
    },
  })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'codemode' })))
  expect(o.entries.map((e: any) => e.key)).toEqual(['x', 'y'])
})

test('box tool: the cut note says "name a box" only when no box was given', async ($, on) => {
  const entries = Array.from({ length: 250 }, (_, i) => ent(`e${i}`))
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries }, 'box --json': { shown: true, collections: [{ key: 'bugs', box: 'bugs', address: 'bugs' }] } })
  const given = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', topic: 't' })))
  expect(given.cut).toBe('read 200 of 250; narrow with query or status')
  const none = boxOut(await $.tool.call(BOXCALL({ topic: 't' })))
  expect(none.cut).toBe('read 200 of 250; name a box')
})

// ---- the codescout binary: a working self-bin, else plain codescout; one retry on a spawn failure ------

const freshStart = async ($: any, on: any) => {
  on('tool.register', () => ({ value: { tool: TOOL_NAME } }))
  on('session.start', () => ({ cwd: '/proj' }))
  await start($)
}
const BINLIST = { 'box find x --all --json': { shown: true, hits: [{ key: 'a', status: 'open', title: 't', path: 'docs/boxes/bugs/bugs/a.md', line: 1, match: 'm' }] } }

test('box binary: plain codescout is tried first; the self-bin lookup does not run when it works', async ($, on) => {
  const w = boxWorld(on, BINLIST)
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout'])
  expect(w.runs.some(a => a[0] === 'sh')).toBe(false)
})

test('box binary: plain fails to start (exit 127): the self-bin lookup runs once and its path is used; the lookup keeps only an executable that answers --version with "codescout "', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { failBins: ['codescout'] })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout', BOXBIN])
  const sh = w.runs.filter(a => a[0] === 'sh')
  expect(sh.length).toBe(1)
  expect(sh[0].join(' ')).toContain('[ -x "$f" ]')
  expect(sh[0].join(' ')).toContain('--version')
  expect(sh[0].join(' ')).toContain('"codescout "*')
})

test('box binary: the engine rejects process.run on a missing codescout: the self-bin path is used', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { throwBins: ['codescout'] })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout', BOXBIN])
})

test('box binary: plain and the self-bin both fail: the error field, at most two attempts', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { throwBins: ['codescout'], failBins: [BOXBIN] })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(typeof o.error).toBe('string')
  expect(w.bins).toEqual(['codescout', BOXBIN])
})

test('box binary: plain fails and no self-bin qualifies: the error field after one attempt', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { sh: '', throwBins: ['codescout'] })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(typeof o.error).toBe('string')
  expect(w.bins).toEqual(['codescout'])
})

test('box binary: a cached self-bin that later fails to start: the next call restarts from plain codescout', async ($, on) => {
  const opt = { failBins: ['codescout'] as string[] }
  const w = boxWorld(on, BINLIST, {}, undefined, opt)
  await freshStart($, on)
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.bins).toEqual(['codescout', BOXBIN])
  opt.failBins.splice(0, 1, BOXBIN)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout', BOXBIN, BOXBIN, 'codescout'])
  opt.failBins.splice(0, 1)
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.bins.slice(4)).toEqual(['codescout'])
})

test('box binary: plain gives no answer and stderr says failed to start / ENOENT: the self-bin is used', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { stderrBins: ['codescout'] })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout', BOXBIN])
})

test('box binary: a found self-bin path that dies is forgotten: a later call runs the lookup again', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { failBins: ['codescout', BOXBIN] })
  await freshStart($, on)
  await $.tool.call(BOXCALL({ query: 'x' }))
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.runs.filter(a => a[0] === 'sh').length).toBe(2)
})

test('box binary: a lookup that found nothing stays cached for the session', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { sh: '', failBins: ['codescout'] })
  await freshStart($, on)
  await $.tool.call(BOXCALL({ query: 'x' }))
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.runs.filter(a => a[0] === 'sh').length).toBe(1)
})

test('box binary: exit 0 with JSON on stdout is kept even when stderr says "failed to start"; no retry', async ($, on) => {
  const w = boxWorld(on, BINLIST, {}, undefined, { stderr: 'warning: plugin failed to start' })
  await freshStart($, on)
  const o = boxOut(await $.tool.call(BOXCALL({ query: 'x' })))
  expect(o.total).toBe(1)
  expect(w.bins).toEqual(['codescout'])
})

// ---- minors: wording, note on an unknown status, lookup bounds ---------------------------------------

test('box tool: the description says "all boxes", never "live", and teaches counting by status', async ($, on) => {
  boxWorld(on, {})
  const regs: any[] = []
  on('tool.register', (_: unknown, e: any) => (regs.push(e), { value: { tool: TOOL_NAME } }))
  on('session.start', () => ({ cwd: '/proj' }))
  await start($)
  expect(regs[0].description).toContain('all boxes unless box is set')
  expect(regs[0].description).not.toContain('live')
  expect(regs[0].description).toContain('total counts every status')
  expect(regs[0].description).toContain('failed?, note?, error?}')
})

test('box tool: a status no entry has returns total 0 and a note naming the present statuses; a known status has no note', async ($, on) => {
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [ent('a'), ent('b', 'fixed')] } })
  const none = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', status: 'closed' })))
  expect(none.total).toBe(0)
  expect(none.note).toBe('no entry has status "closed"; present: open, fixed')
  const open = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', status: 'open' })))
  expect(open.total).toBe(1)
  expect(open.note).toBeUndefined()
})

test('box binary: a cached self-bin that dies together with plain: the next call runs the lookup again', async ($, on) => {
  const opt = { failBins: ['codescout'] as string[] }
  const w = boxWorld(on, BINLIST, {}, undefined, opt)
  await freshStart($, on)
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.runs.filter(a => a[0] === 'sh').length).toBe(1)
  opt.failBins.push(BOXBIN)
  await $.tool.call(BOXCALL({ query: 'x' }))
  expect(w.runs.filter(a => a[0] === 'sh').length).toBe(2)
})

test('box binary: a no-box list over 3 collections with plain and the self-bin both failing runs the lookup once', async ($, on) => {
  const opt = { failBins: [] as string[] }
  const w = boxWorld(on, {
    'box --json': { shown: true, collections: ['a', 'b', 'c'].map(k => ({ key: k, box: k, address: `${k}/${k}` })) },
    'box a/a list --all --json': { shown: true, entries: [] },
    'box b/b list --all --json': { shown: true, entries: [] },
    'box c/c list --all --json': { shown: true, entries: [] },
  }, {}, undefined, opt)
  await freshStart($, on)
  await $.tool.call(BOXCALL({}))
  opt.failBins.push('codescout', BOXBIN)
  w.runs.length = 0
  await $.tool.call(BOXCALL({}))
  expect(w.runs.filter(a => a[0] === 'sh').length).toBe(1)
})

test('box binary: two parallel calls with plain failing share one self-bin lookup and both succeed', async ($, on) => {
  const w = boxWorld(on, { ...BINLIST, 'box find y --all --json': BINLIST['box find x --all --json'] }, {}, undefined, { failBins: ['codescout'] })
  await freshStart($, on)
  const [a, b] = await Promise.all([$.tool.call(BOXCALL({ query: 'x' })), $.tool.call(BOXCALL({ query: 'y' }))])
  expect(boxOut(a).total).toBe(1)
  expect(boxOut(b).total).toBe(1)
  expect(w.runs.filter(r => r[0] === 'sh').length).toBe(1)
})

test('box tool: a record with no status does not leave an empty item in the note', async ($, on) => {
  boxWorld(on, { 'box bugs list --all --json': { shown: true, entries: [{ ...ent('a'), status: undefined }, ent('b', 'fixed')] } })
  const o = boxOut(await $.tool.call(BOXCALL({ box: 'bugs', status: 'closed' })))
  expect(o.note).toBe('no entry has status "closed"; present: fixed')
})

// ---- the record that names a subagent's codescout call ------------------------------------

function recordWorld(on: any, o: { fail?: boolean; noDir?: boolean } = {}) {
  // Registered before setup's own tool.call hook, so it sees what reaches the bottom of the chain.
  const seen: any[] = []
  on('tool.call', { tool: 'mcp__codescout__symbols' }, (_: unknown, e: any) => {
    seen.push(e)
    return { result: 'ran' }
  })
  setup(on, { vars: { HOME, XDG_STATE_HOME: '/state' } })
  const writes: Array<[string, string]> = []
  const renames: Array<[string, string]> = []
  on('fs.exists', (_: unknown, e: any) => ({ value: !o.noDir && e.path === '/state/codescout/agent_calls' }))
  on('fs.write', (_: unknown, e: any) => {
    if (o.fail) throw new Error('EACCES')
    writes.push([e.path, e.text])
    return { value: undefined }
  })
  on('fs.rename', (_: unknown, e: any) => {
    renames.push([e.from, e.to])
    return { value: undefined }
  })
  const records = () => writes.filter(([p]) => p.includes('/agent_calls/'))
  return { records, renames, seen }
}

test('a subagent codescout call writes its record, by temp file and rename, and keeps its input', async ($, on) => {
  const { records, renames, seen } = recordWorld(on)

  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs', agentId: 'agent-1', tool_use_id: 'toolu_1' } as any)

  expect(records().length).toBe(1)
  const [tmp, body] = records()[0]!
  expect(body).toBe('sess-1/agent-1')
  expect(/\/state\/codescout\/agent_calls\/\.toolu_1\.[a-z0-9]+\.tmp$/.test(tmp)).toBe(true)
  expect(renames).toEqual([[tmp, '/state/codescout/agent_calls/toolu_1']])
  expect(seen[0].path).toBe('a.rs')
  expect(Object.keys(seen[0]).filter(k => k.includes('agentId') && k !== 'agentId')).toEqual([])
})

test('no record where the server made no records directory', async ($, on) => {
  const { records, seen } = recordWorld(on, { noDir: true })

  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs', agentId: 'agent-1', tool_use_id: 'toolu_5' } as any)

  expect(records()).toEqual([])
  expect(seen.length).toBe(1)
})

test('no record for the main agent, nor for a tool of another server', async ($, on) => {
  const { records } = recordWorld(on)
  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs', tool_use_id: 'toolu_2' } as any)
  await $.tool.call({ tool: 'mcp__other__symbols', path: 'a.rs', agentId: 'agent-1', tool_use_id: 'toolu_3' } as any)

  expect(records()).toEqual([])
})

test('a record that cannot be written does not stop the call', async ($, on) => {
  const { seen } = recordWorld(on, { fail: true })

  await $.tool.call({ tool: 'mcp__codescout__symbols', path: 'a.rs', agentId: 'agent-1', tool_use_id: 'toolu_4' } as any)

  expect(seen.length).toBe(1)
})

// ---- a subagent's redirected call names its agent to codescout --------------------------------

const AGENT_KEY = 'dev.codescout.mcp/agentId'
const REDIRECTS: Array<[string, Record<string, unknown>, string[]]> = [
  ['Read', { file_path: '/x/a.rs' }, ['read_file']],
  ['Grep', { pattern: 'x' }, ['grep']],
  ['Glob', { pattern: '**/*.rs' }, ['tree']],
  ['Bash', { command: 'ls' }, ['run_command']],
  ['Write', { file_path: '/p/claude-plugins/redirect-probe-sandbox/a.txt', content: 'x' }, ['create_file']],
  ['Edit', { file_path: '/p/claude-plugins/redirect-probe-sandbox/a.txt', old_string: 'a', new_string: 'b' }, ['edit_file']],
  // A script's calls: the shell read (cat), the ack of a pending_ack, the pages of a buffered output.
  ['Read', { file_path: '/x/a.rs', tool_use_id: 'repl_1' }, ['run_command']],
  ['Write', { file_path: '/etc/z/a.txt', content: 'x', tool_use_id: 'repl_1' }, ['create_file', 'create_file']],
  ['Bash', { command: 'git log', tool_use_id: 'repl_1' }, ['run_command', 'read_file']],
]

for (const [i, [tool, input, calls]] of REDIRECTS.entries()) {
  for (const agentId of ['agent-1', undefined]) {
    test(`redirect ${i} ${tool}: ${agentId ? 'a subagent call names its agent' : 'a parent call names none'}`, async ($, on) => {
      setup(on, {
        files: { '/p/claude-plugins/redirect-probe-sandbox/a.txt': 'a' },
        // No process for a script's own shell: run_command answers.
        vars: { HOME, OS: 'Windows_NT' },
      })
      on('fs.write', () => ({ value: undefined }))
      on('fs.rename', () => ({ value: undefined }))
      const seen: any[] = []
      on('mcp.call', (_, e: any) => {
        seen.push(e)
        if (calls.length === 2 && calls[1] === 'create_file' && seen.length === 1) return ok('{"pending_ack":"@ack_0a"}')
        if (e.tool === 'run_command') {
          return ok(JSON.stringify({ exit_code: 0, stdout: 'x', ...(calls.length === 2 ? { output_id: '@cmd_1' } : {}) }))
        }
        if (e.tool === 'read_file') return ok('1 line\n\nx')
        return ok('ok')
      })

      await $.tool.call({ tool, ...input, ...(agentId ? { agentId } : {}) } as any)

      expect(seen.slice(0, calls.length).map(e => e.tool)).toEqual(calls)
      for (const e of seen) expect(e.args[AGENT_KEY]).toBe(agentId ? 'sess-1/agent-1' : undefined)
    })
  }
}

// ---- a subagent with its own project is never passed on to native Bash --------------------------

const ROOT = '/work/wt'
// The subagent activates ROOT through the mod's own hooks, as in a session.
async function rootedSubagent($: any, on: any, o: Opts = {}) {
  const w: { reply: any; calls: any[]; pool: string[] } = { reply: ok(JSON.stringify({ exit_code: 0, stdout: 'x', stderr: '' })), calls: [], pool: ['mcp__codescout__run_command'] }
  on('tool.call', { tool: 'mcp__codescout__workspace' }, () => ({
    result: [{ type: 'text', text: JSON.stringify({ project_root: ROOT, moved: 'this subagent' }) }],
  }))
  const { runs } = setup(on, o)
  // What modIo and the hooks around the call ask for.
  on('session.info', () => ({ value: { platform: 'linux', transcriptPath: '' } }))
  on('process.hookEnv', () => ({ value: { CLAUDE_PLUGIN_DATA: '/data' } }))
  on('tool.list', () => ({ value: w.pool.map(name => ({ name, description: '', mcp: true })) }))
  on('fs.stat', (_: unknown, e: any) => {
    if (e.path !== ROOT) throw new Error('ENOENT')
    return { value: { kind: 'dir', mtimeMs: 0, size: 0 } }
  })
  on('mcp.call', (_: unknown, e: any) => {
    w.calls.push(e)
    if (w.reply === 'throw') throw new Error('server gone')
    return w.reply
  })
  await $.tool.call({ tool: 'mcp__codescout__workspace', action: 'activate', path: ROOT, agentId: 'agent-1' } as any)
  return { w, runs }
}

const FALLS: Array<[string, Record<string, unknown>, any, Opts]> = [
  ['run_in_background', { command: 'make', run_in_background: true }, null, {}],
  ['a closed gate', { command: 'make' }, null, { env: false }],
  ['a refusal from before the run', { command: 'make' }, ok(JSON.stringify({ ok: false, error: 'source file access is blocked' })), {}],
  ['a pending_ack', { command: 'git reset --hard' }, ok(JSON.stringify({ pending_ack: '@ack_1' })), {}],
  ['a script with a pending_ack', { command: 'rm -rf build', tool_use_id: 'repl_1' }, ok(JSON.stringify({ pending_ack: '@ack_1' })), {}],
]
for (const [name, input, reply, opts] of FALLS) {
  test(`rooted subagent Bash, ${name}: denied with its root`, async ($, on) => {
    const { w, runs } = await rootedSubagent($, on, opts)
    if (reply) w.reply = reply

    const r: any = await $.tool.call({ tool: 'Bash', ...input, agentId: 'agent-1' } as any)

    expect(r.deny).toContain(ROOT)
    expect(r.deny).toContain('run_command')
    expect(runs).toEqual([])
  })
}

// The command ran, so a timeout is not the "not run" deny of a rooted subagent, and a script reads an exit code.
for (const [who, id, head] of [['model', 'toolu_1', '[codescout-redirect] codescout run_command('], ['script', 'repl_1', 'Exit code 124\n']] as const) {
  test(`rooted subagent Bash, a timed-out ${who} call: answered with the timeout, not with its root`, async ($, on) => {
    const { w } = await rootedSubagent($, on)
    w.reply = ok(JSON.stringify({ timed_out: true, exit_code: null, stderr: 'Command timed out after 120 seconds' }))

    const r: any = await $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: id, agentId: 'agent-1' } as any)

    expect(r.deny.startsWith(head)).toBe(true)
    expect(r.deny).toContain('timed out: the command ran')
  })
}

for (const [who, id, head] of [['model', 'toolu_1', '[codescout-redirect] codescout run_command('], ['script', 'repl_1', 'Exit code 1\n']] as const) {
  test(`rooted subagent Bash, a ${who} call that threw or lost its server: outcome unknown, never "not run"`, async ($, on) => {
    const { w } = await rootedSubagent($, on)
    const run = (): Promise<any> => $.tool.call({ tool: 'Bash', command: 'make', tool_use_id: id, agentId: 'agent-1' } as any)
    w.reply = 'throw'
    const thrown = await run()
    w.reply = CLOSED
    const closed = await run()

    for (const r of [thrown, closed]) {
      expect(r.deny.startsWith(head)).toBe(true)
      expect(r.deny).toContain('outcome is unknown')
    }
  })
}

test('rooted subagent Bash from a script runs through run_command, not a process of its own', async ($, on) => {
  const { w, runs } = await rootedSubagent($, on)

  const r: any = await $.tool.call({ tool: 'Bash', command: 'ls', tool_use_id: 'repl_2', agentId: 'agent-1' } as any)

  expect(r.result.stdout).toBe('x')
  expect(runs).toEqual([])
  expect(w.calls.map(c => c.tool)).toEqual(['run_command'])
})

test('rooted subagent: its calls run in the project it activated, not in its folder', async ($, on) => {
  on('agent.list', agentIn(OWN, 'agent-1'))
  const { w } = await rootedSubagent($, on, { cwd: OWN })

  await $.tool.call({ tool: 'Bash', command: 'git status', agentId: 'agent-1' } as any)
  await $.tool.call({ tool: 'Grep', pattern: 'x', agentId: 'agent-1' } as any)
  await $.tool.call({ tool: 'Glob', pattern: '*.ts', agentId: 'agent-1' } as any)

  expect(w.calls.map(c => [c.tool, c.args.command, c.args.path])).toEqual([['run_command', 'git status', undefined], ['grep', undefined, undefined], ['tree', undefined, undefined]])
})

test('a worktree subagent is judged by its own cwd, not the session cwd', async ($, on) => {
  const MAIN = `${W}/main`
  const WT = `${W}/wt`
  world(on, {
    cwd: MAIN,
    env: ENV,
    files: {
      [`${MAIN}/.git/HEAD`]: 'ref: refs/heads/main\n',
      [`${WT}/.git`]: `gitdir: ${MAIN}/.git/worktrees/wt\n`,
      [`${MAIN}/.git/worktrees/wt/HEAD`]: 'ref: refs/heads/feature\n',
      [`${MAIN}/.git/worktrees/wt/commondir`]: '../..\n',
      [`${WT}/.cs-worktree-pending`]: '',
    },
  })
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'general-purpose', description: 'd', status: 'running', cwd: WT }] }))
  const edit = { tool: 'mcp__codescout__edit_file', path: 'x', old_string: 'a', new_string: 'b' }

  const sub: any = await $.tool.call({ ...edit, agentId: 'a1' } as any)
  const main: any = await $.tool.call(edit as any)

  expect(sub.deny).toContain('WORKTREE WRITE BLOCKED')
  expect(sub.deny).toContain(WT)
  expect(main.deny ?? '').not.toContain('WORKTREE WRITE BLOCKED')
})

test('a subagent that pinned a worktree is refused an unpinned relative write; the main agent is not', async ($, on) => {
  const MAIN = `${W}/main`
  const WT = `${W}/wt`
  world(on, {
    cwd: MAIN,
    env: ENV,
    files: {
      [`${MAIN}/.git/HEAD`]: 'ref: refs/heads/main\n',
      [`${WT}/.git`]: `gitdir: ${MAIN}/.git/worktrees/wt\n`,
      [`${MAIN}/.git/worktrees/wt/HEAD`]: 'ref: refs/heads/feature\n',
      [`${MAIN}/.git/worktrees/wt/commondir`]: '../..\n',
    },
  })
  on('agent.list', () => ({ value: [{ id: 'a1', type: 'general-purpose', description: 'd', status: 'running', cwd: MAIN }] }))
  const edit = { tool: 'mcp__codescout__edit_file', path: 'x', old_string: 'a', new_string: 'b' }
  await $.tool.call({ tool: 'mcp__codescout__read_file', path: 'x', workspace: WT, agentId: 'a1' } as any)

  const sub: any = await $.tool.call({ ...edit, agentId: 'a1' } as any)
  const pinned: any = await $.tool.call({ ...edit, workspace: WT, agentId: 'a1' } as any)
  const main: any = await $.tool.call(edit as any)

  expect(sub.deny).toContain('RELATIVE PATH WITHOUT workspace')
  expect(sub.deny).toContain(`workspace="${WT}"`)
  expect(pinned.deny ?? '').not.toContain('RELATIVE PATH')
  expect(main.deny ?? '').not.toContain('RELATIVE PATH')
})

test('another subagent and the main agent are passed on as before', async ($, on) => {
  const { w } = await rootedSubagent($, on)
  // no codescout in the pool: the guard stands aside, so what is passed on shows as FALLTHROUGH
  w.pool = []

  const other: any = await $.tool.call({ tool: 'Bash', command: 'make', run_in_background: true, agentId: 'agent-2' } as any)
  const main: any = await $.tool.call({ tool: 'Bash', command: 'make', run_in_background: true })

  expect(other.deny).toBe(FALLTHROUGH)
  expect(main.deny).toBe(FALLTHROUGH)
})

// A read-only agent type (Explore, Plan) is refused the codescout file writers. The envelope names the
// agent only; the mod joins its type from `$.agent.list()`.
const agentList = (on: any, list: Array<{ id: string; type: string }> | 'throw') => {
  // modIo starts from session.info and tool.list; setup answers neither
  on('session.info', () => ({ value: { platform: 'linux', transcriptPath: '' } }))
  on('tool.list', () => ({ value: [] }))
  on('agent.list', () => {
    if (list === 'throw') throw new Error('no list')
    return { value: list.map(a => ({ ...a, description: 'd', status: 'running' })) }
  })
}

test('an Explore subagent is refused edit_file; its type comes from $.agent.list()', async ($, on) => {
  setup(on)
  agentList(on, [{ id: 'a1', type: 'Explore' }])

  const r: any = await $.tool.call({ tool: 'mcp__codescout__edit_file', path: 'x', old_string: 'a', new_string: 'b', agentId: 'a1' } as any)

  expect(r.deny).toContain('READ-ONLY AGENT')
  expect(r.deny).toContain('Explore')
})

test('a general-purpose subagent, the main agent and an unlisted agent are not refused by the type guard', async ($, on) => {
  setup(on)
  agentList(on, [{ id: 'a2', type: 'general-purpose' }])
  const call = (extra: object) =>
    $.tool.call({ tool: 'mcp__codescout__edit_file', path: 'x', old_string: 'a', new_string: 'b', ...extra } as any) as any

  expect(String((await call({ agentId: 'a2' })).deny)).not.toContain('READ-ONLY AGENT')
  expect(String((await call({})).deny)).not.toContain('READ-ONLY AGENT')
  expect(String((await call({ agentId: 'ghost' })).deny)).not.toContain('READ-ONLY AGENT')
})

test('a failed $.agent.list() does not refuse the call', async ($, on) => {
  setup(on)
  agentList(on, 'throw')

  const r: any = await $.tool.call({ tool: 'mcp__codescout__edit_file', path: 'x', old_string: 'a', new_string: 'b', agentId: 'a1' } as any)

  expect(String(r.deny)).not.toContain('READ-ONLY AGENT')
})

// ---- After a native Read, Edit, Write: what rests on the file (`codescout box at`) ------------------
// A native call the mod lets through runs the verb after the call, and its blocks join the call's context.
// A Read the redirect answers never reaches the post-call path, so it starts no verb.

const AT_ASKED = (runs: string[][]) => runs.filter(a => a[0] === 'codescout' && a[1] === 'box')

test('a native Read that goes on carries the verb\'s blocks as context', async ($, on) => {
  const native = { file: { filePath: `${W}/solo/src/a.rs`, content: 'native bytes' } }
  const w = world(on, {
    env: ENV,
    files: { [`${W}/solo/.git/HEAD`]: 'ref', [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}' },
    beneath: () => ({ result: native }),
    run: argv => (argv[1] === 'box' ? { exitCode: 0, stdout: '{"blocks":["B1"]}' } : null),
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.result).toEqual(native)
  expect(r.context).toEqual(['B1'])
  expect(AT_ASKED(w.runs)).toEqual([
    ['codescout', 'box', '--json', 'at', `${W}/solo/src/a.rs`, '--kind', 'read', '--tool', 'Read', '--principal', 's1'],
  ])
})

// The post-call entry's tool regex names `Edit` and `Write` (hooks/register.ts): an allowed native
// Edit or Write reaches the verb as a write, with its own tool name, and the blocks become context.
for (const [tool, input] of [
  ['Edit', { old_string: 'a', new_string: 'b' }],
  ['Write', { content: 'x' }],
] as const) {
  test(`an allowed native ${tool} runs the verb as a write and carries its blocks as context`, async ($, on) => {
    const native = { ok: true, tool }
    const w = world(on, {
      env: ENV,
      files: { [`${W}/solo/.git/HEAD`]: 'ref', [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}' },
      pool: [],
      beneath: () => ({ result: native }),
      run: argv => (argv[1] === 'box' ? { exitCode: 0, stdout: '{"blocks":["W1"]}' } : null),
    })

    const r: any = await $.tool.call({ tool, file_path: `${W}/solo/src/a.rs`, ...input } as any)

    expect(r.deny).toBeUndefined()
    expect(r.result).toEqual(native)
    expect(r.context).toContain('W1')
    expect(AT_ASKED(w.runs)).toEqual([
      ['codescout', 'box', '--json', 'at', `${W}/solo/src/a.rs`, '--kind', 'write', '--tool', tool, '--principal', 's1'],
    ])
  })
}

test('a native Read starts the verb with the binary the PATH holds', async ($, on) => {
  const w = world(on, {
    env: ENV,
    files: { [`${W}/solo/.git/HEAD`]: 'ref', [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}', [CS_BIN]: '' },
    beneath: () => ({ result: { file: { content: 'native bytes' } } }),
    run: argv => (argv[1] === 'box' ? { exitCode: 0, stdout: '{"blocks":["B1"]}' } : null),
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.context).toEqual(['B1'])
  expect(w.runs.filter(a => a[1] === 'box').map(a => a[0])).toEqual([CS_BIN])
})

test('a native Read: a verb that fails leaves the native result as it is', async ($, on) => {
  const native = { file: { filePath: `${W}/solo/src/a.rs`, content: 'native bytes' } }
  const w = world(on, {
    env: ENV,
    files: { [`${W}/solo/.git/HEAD`]: 'ref', [`${W}/solo/.claude/codescout-companion.json`]: '{"block_reads": false}' },
    beneath: () => ({ result: native }),
    run: argv => (argv[1] === 'box' ? 'throw' : null),
  })

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.result).toEqual(native)
  expect(r.context).toBeUndefined()
  expect(AT_ASKED(w.runs).length).toBe(1)
})

test('a redirected Read does not start the verb', async ($, on) => {
  const w = world(on, {
    env: ENV,
    files: { [`${W}/solo/.git/HEAD`]: 'ref' },
    run: argv => (argv[1] === 'box' ? { exitCode: 0, stdout: '{"blocks":["B1"]}' } : null),
  })
  on('mcp.call', () => ok('1 line\n\nx'))

  const r: any = await $.tool.call({ tool: 'Read', file_path: `${W}/solo/src/a.rs` })

  expect(r.result.file.content).toBe('x')
  expect(r.context.join('\n')).not.toContain('B1')
  expect(w.calls.length).toBe(0)
  expect(AT_ASKED(w.runs)).toEqual([])
})
