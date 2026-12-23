import type { TurnStepInput } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const STATUS = {
  plugin: 'code-status',
  component: 'StatusLine',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 140 },
} as const

const BUDDY = '{"buddies":"yeti","cs":"cs: reconnaissance","skills":"skills: plugin-authoring","recon":"[recon]"}'

// Draws the status line over a session whose engine answers as set below, and returns what the mod
// handed to the engine as the text of the line, and the commands it ran.
type DrawOptions = {
  cwd?: string
  buddy?: string
  // The window the engine reports, the tokens in use, and what the settings say of the auto-compact window.
  window?: number
  tokens?: number
  setting?: string
  // The engine reports no rate-limit windows; what the shell status line's cache file holds.
  noLimits?: boolean
  cache?: string
  // What the cache file holds once the mod has run its fetch, and the exit code of that fetch.
  afterFetch?: string
  fetchExit?: number
  maxRows?: number
  columns?: number
  // The value of CLAUDE_CODE_EXPERIMENTAL_CODE_MODE: '1' is code mode, anything else (or nothing) is not.
  codeMode?: string
  status?: string
  working?: boolean
  modelAfter?: string
  steps?: Array<Pick<TurnStepInput, 'model' | 'effort' | 'agentId'>>
  effortCommand?: { args: string; reply: string }
  // What `/compact` prints: nothing when it compacted, `Error: …` when it did not. Absent: not run.
  compact?: { text?: string }
  // The tokens in use at the end of a turn that follows.
  turnAfter?: number
}

// Draws the status line over a session whose engine answers as set below, and returns what the mod
// handed to the engine as the text of the line, and the commands it ran.
async function draw($: any, on: any, opts: DrawOptions = {}) {
  const store: Record<string, any> = {}
  const ran: string[][] = []
  let fetched = false
  on('state.get', (_: any, e: any) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }))
  on('state.set', (_: any, e: any) => {
    store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 }
    return { value: { isSet: false, version: 1 } } as any
  })
  on('session.cwd', () => ({ value: opts.cwd ?? '/work/repo' }))
  let model = 'claude-sonnet-5-5'
  on('session.model', () => ({ value: model }))
  // configRoot is absent: the profile folder comes from the transcript path
  on('session.info', () => ({ value: { transcriptPath: '/home/u/.claude-work/projects/p/abc-123.jsonl' } }))
  let tokens = opts.tokens ?? 68000
  on('session.usage', () => ({
    value: {
      startedAt: Date.now() - 8_040_000,
      context: { window: opts.window ?? 200000, tokens, percent: 34 },
      rateLimits: opts.noLimits ? [] : [{ kind: 'five_hour', percentUsed: 12, resetsAt: new Date(Date.now() + 7800000).toISOString() }],
      cost: { usd: 0.42 },
    },
  }))
  on('process.run', (_: any, e: any) => {
    ran.push(e.argv)
    const isFetch = String(e.argv[2] ?? '').includes('oauth/usage')
    if (isFetch) fetched = true
    return {
      value: {
        exitCode: isFetch ? (opts.fetchExit ?? 0) : 0,
        stderr: '',
        stdout:
          e.argv[0] === 'git'
            ? (opts.status ?? '## master...origin/master [ahead 1]\n M a.ts\n')
            : e.argv[0] === 'cat'
              ? ((fetched ? opts.afterFetch : undefined) ?? opts.cache ?? '')
              : e.argv[0] === 'python3'
                ? (opts.setting ?? '')
                : (opts.buddy ?? BUDDY),
      },
    } as any
  })
  on('clock.now', () => ({ value: Date.now() }))
  on('env.get', (_: any, e: any) => ({ value: e.name === 'CLAUDE_CODE_EXPERIMENTAL_CODE_MODE' ? opts.codeMode : undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('turn.step', async function* (_: any, e: any) {
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: null, usage: null }
  })
  let effortCalls = 0
  on('command.run', { command: 'effort' }, () => {
    effortCalls += 1
    return { text: opts.effortCommand?.reply }
  })
  on('command.run', { command: 'compact' }, () => ({ ...opts.compact }))
  on('turn.complete', (_: any, e: any) => ({ text: e.answer }))
  let seen = ''
  on('ui.render', ($: any, e: any) => {
    seen = e.props.text
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/work/repo', surface: 'terminal', isInteractive: true })
  for (const [index, step] of (opts.steps ?? []).entries()) {
    const stream = $.turn.step({ turnId: 'turn-test', index, messageCount: 1, ...step })
    for await (const _ of stream) {}
    await stream.result
  }
  if (opts.effortCommand) {
    const result = await $.command.run({ command: 'effort', args: opts.effortCommand.args })
    expect(result.text).toBe(opts.effortCommand.reply)
    expect(effortCalls).toBe(1)
  }
  // The engine's own figure stays the one of the last reply (measured on 2.1.357), so `tokens` does not change here.
  if (opts.compact) expect(await $.command.run({ command: 'compact', args: '' })).toEqual(opts.compact)
  if (opts.turnAfter !== undefined) {
    tokens = opts.turnAfter
    await $.turn.complete({ turnId: 'turn-after', answer: 'done', reason: 'answer', durationMs: 1, isAborted: false })
  }
  model = opts.modelAfter ?? model // what /model does between turns
  const ui = await $.ui.mount({
    ...STATUS,
    props: { ...STATUS.props, maxRows: opts.maxRows ?? 5, columns: opts.columns ?? 140, isWorking: opts.working ?? false },
  })
  await ui.find({ type: 'Text' })
  await ui.unmount()
  return { seen, ran }
}

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')

test('effort changes are shown before another model request', async ($, on) => {
  const { seen } = await draw($, on, {
    effortCommand: {
      args: 'high',
      reply: "Effort 'high' exceeds the cap for claude-sonnet-5-5 set by your settings or organization; set to 'medium' instead (this session only): Balanced approach",
    },
  })
  expect(plain(seen)).toContain('Sonnet 5.5 (medium)')
})

test('automatic effort clears the recorded level before another request', async ($, on) => {
  const { seen } = await draw($, on, {
    steps: [{ model: 'claude-sonnet-5-5', effort: 'high' }],
    effortCommand: { args: 'auto', reply: 'Effort level set to auto (this session only)' },
  })
  expect(plain(seen)).toContain('Sonnet 5.5')
  expect(plain(seen)).not.toContain('Sonnet 5.5 (')
})

test('a subagent effort cannot replace the main effort', async ($, on) => {
  const { seen } = await draw($, on, {
    steps: [
      { model: 'claude-sonnet-5-5', effort: 'high' },
      { model: 'claude-sonnet-5-5', agentId: 'other', effort: 'low' },
    ],
  })
  expect(plain(seen)).toContain('Sonnet 5.5 (high)')
})

test('a model switch does not reuse the previous model effort', async ($, on) => {
  const { seen } = await draw($, on, {
    steps: [{ model: 'claude-sonnet-5-5', effort: 'high' }],
    modelAfter: 'claude-opus-5-5',
  })
  expect(plain(seen)).toContain('Opus 5.5')
  expect(plain(seen)).not.toContain('Opus 5.5 (')
})

test('different model ids with the same label do not share an effort reading', async ($, on) => {
  const { seen } = await draw($, on, {
    steps: [{ model: 'claude-sonnet-4-5-20250929', effort: 'high' }],
    modelAfter: 'claude-sonnet-4-5-20251001',
  })
  expect(plain(seen)).toContain('Sonnet 4.5')
  expect(plain(seen)).not.toContain('Sonnet 4.5 (')
})

test('row one: model, directory, five-cell gauges, profile and cost', async ($, on) => {
  const { seen, ran } = await draw($, on)
  const row = plain(seen.split('\n')[0] ?? '')

  expect(row).toContain(' Sonnet 5.5 ')
  expect(row).toContain('│ repo │')
  expect(row).not.toContain('claude-sonnet')
  expect(row).not.toContain('⎇')
  expect(row).toContain('ctx ▰▰▱▱▱ 34% 68k/200k')
  expect(row).toContain('⏱ 2h14')
  expect(row.indexOf('⏱')).toBeLessThan(row.indexOf('work'))
  expect(row).not.toContain('●')
  expect(row).toContain('5h ▰▱▱▱▱ 12% ↻2h10')
  expect(row.indexOf('work')).toBeGreaterThan(row.indexOf('5h'))
  expect(row.trimEnd().endsWith('$0.42')).toBe(true)
  // the profile folder is read from <cfg>/projects/<project>/<session>.jsonl
  expect(ran.map(a => a[0])).toEqual(['git', 'python3', 'sh'])
  expect(ran[0]).toEqual(['git', '--no-optional-locks', 'status', '-b', '--porcelain'])
  expect(ran[2]?.at(-4)).toBe('/home/u/.claude-work')
})

test('directory labels preserve literal POSIX backslashes', async ($, on) => {
  const posix = await draw($, on, { cwd: '/work/feature\\notes' })
  expect(plain(posix.seen)).toContain('│ feature\\notes │')
})

test('directory labels split Windows paths', async ($, on) => {
  const windows = await draw($, on, { cwd: 'C:\\work\\feature\\' })
  expect(plain(windows.seen)).toContain('│ feature │')
})

test('a /compact takes the context gauge off the row, and nothing else', async ($, on) => {
  const row = plain((await draw($, on, { compact: {} })).seen.split('\n')[0] ?? '')

  expect(row).not.toContain('ctx')
  expect(row).not.toContain('68k')
  expect(row).toContain('Sonnet 5.5')
  expect(row).toContain('5h ▰▱▱▱▱ 12%')
  expect(row).toContain('$0.42')
})

test('the context gauge is back at the end of the turn after a /compact', async ($, on) => {
  const row = plain((await draw($, on, { compact: {}, turnAfter: 20000 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('ctx ▰▱▱▱▱ 10% 20k/200k')
})

test('a /compact that prints the lines of its hooks still takes the gauge off', async ($, on) => {
  const { seen } = await draw($, on, { compact: { text: 'Compacted PreCompact [node bump.mjs] completed successfully' } })

  expect(plain(seen)).not.toContain('ctx')
})

test('a /compact that compacted nothing leaves the context gauge', async ($, on) => {
  const { seen } = await draw($, on, { compact: { text: 'Error: No messages to compact' } })

  expect(plain(seen)).toContain('ctx ▰▰▱▱▱ 34% 68k/200k')
})

test('a /model between turns shows at the next draw, with no refresh', async ($, on) => {
  const row = plain((await draw($, on, { modelAfter: 'claude-opus-5-5' })).seen.split('\n')[0] ?? '')

  expect(row).toContain(' Opus 5.5 ')
  expect(row).not.toContain('Sonnet')
})

test('a yellow dot leads the first row while a turn runs', async ($, on) => {
  const row = plain((await draw($, on, { working: true })).seen.split('\n')[0] ?? '')

  expect(row.startsWith(' ● ')).toBe(true)
  expect(row).toContain('Sonnet 5.5')
})

test('a detached HEAD reads detached, not HEAD', async ($, on) => {
  const rows = (await draw($, on, { status: '## HEAD (no branch)\n' })).seen.split('\n').map(plain)

  expect(rows[2]).toContain('⎇ detached')
})

test('buddy\'s parts each take a row of their own: buddies, cs: with the recon badge and the branch, skills:', async ($, on) => {
  const { seen } = await draw($, on)
  const rows = seen.split('\n').map(plain)

  expect(rows).toHaveLength(4)
  expect(rows[1]?.trim()).toBe('buddies: yeti')
  expect(rows[2]?.trim()).toBe('cs: reconnaissance [recon] ⎇ master ✱1 ↑1')
  expect(rows[3]?.trim()).toBe('skills: plugin-authoring')
})

test('the rows past maxRows are left out, buddies first', async ($, on) => {
  const rows = (await draw($, on, { maxRows: 3 })).seen.split('\n').map(plain)

  expect(rows).toHaveLength(3)
  expect(rows[1]).toContain('buddies:')
  expect(rows[2]).toContain('cs:')
})

test('the branch alone gets a row when buddy has nothing', async ($, on) => {
  const rows = (await draw($, on, { buddy: '{}' })).seen.split('\n').map(plain)

  expect(rows).toHaveLength(2)
  expect(rows[1]?.trim()).toBe('⎇ master ✱1 ↑1')
})

test('no more rows when the engine leaves one row', async ($, on) => {
  expect((await draw($, on, { maxRows: 1 })).seen.split('\n')).toHaveLength(1)
})

test('a narrow row drops 7d, the time, the 5h reset and the profile first, never the model', async ($, on) => {
  const row = plain((await draw($, on, { columns: 40 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('Sonnet 5.5')
  expect(row).not.toContain('work')
  expect(row).not.toContain('↻')
  expect(row).not.toContain('⏱')
})

test('on a 1M model the auto window is 400k: the percent and the window follow it', async ($, on) => {
  const row = plain((await draw($, on, { window: 1_000_000, tokens: 148_542 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('37%')
  expect(row).toContain('149k/400k')
})

test('autoCompactWindow set to 1M brings the whole window back', async ($, on) => {
  const row = plain((await draw($, on, { window: 1_000_000, tokens: 148_542, setting: '1000000' })).seen.split('\n')[0] ?? '')

  expect(row).toContain('15%')
  expect(row).toContain('149k/1M')
})

test('a model of 200k keeps its window under auto', async ($, on) => {
  const row = plain((await draw($, on)).seen.split('\n')[0] ?? '')

  expect(row).toContain('34%')
  expect(row).toContain('68k/200k')
})

// What the shell status line keeps in the profile's cache file, `age` seconds old.
const usageCache = (age: number) =>
  JSON.stringify({
    fetched_at: Math.floor(Date.now() / 1000) - age,
    limits: [
      { kind: 'session', percent: 15, percent_precise: 14.1, resets_at: new Date(Date.now() + 7_200_000).toISOString() },
      { kind: 'weekly_all', percent: 36, percent_precise: 35.6, resets_at: new Date(Date.now() + 86_400_000).toISOString() },
      { kind: 'weekly_scoped', percent: 6, percent_precise: 5.2, resets_at: new Date(Date.now() + 86_400_000).toISOString(), scope: { model: { display_name: 'Fable' } }, scope_key: 'fable' },
    ],
  })

test('with no windows from the engine the fresh cache of the shell status line gives 5h, 7d and 7dF', async ($, on) => {
  const { seen, ran } = await draw($, on, { noLimits: true, cache: usageCache(60), columns: 250 })
  const row = plain(seen.split('\n')[0] ?? '')

  expect(row).toMatch(/5h ▰▱▱▱▱ 14% ↻\d/)
  expect(row).toMatch(/7d ▰▰▱▱▱ 36% ↻\dd\dh/)
  expect(row).toMatch(/7dF 5%/)
  expect(row).not.toMatch(/7dF ▱/)
  expect(ran.some(a => a[0] === 'cat' && a[1]?.endsWith('/.claude-work/statusline-usage-cache.json'))).toBe(true)
})

test('a cache older than 15 minutes is not shown', async ($, on) => {
  const row = plain((await draw($, on, { noLimits: true, cache: usageCache(1000), columns: 250 })).seen.split('\n')[0] ?? '')

  expect(row).not.toMatch(/5h|7d/)
})

test('a missing cache file leaves the limits out and breaks nothing', async ($, on) => {
  const row = plain((await draw($, on, { noLimits: true, cache: '', columns: 250 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('Sonnet 5.5')
  expect(row).not.toMatch(/5h|7d/)
})

test('the cache is not read when the engine reports windows', async ($, on) => {
  const { ran } = await draw($, on, { cache: usageCache(60), columns: 250 })

  expect(ran.some(a => a[0] === 'cat')).toBe(false)
})

test('a narrow row drops 7d and the per-model weekly window together', async ($, on) => {
  const row = plain((await draw($, on, { noLimits: true, cache: usageCache(60), columns: 110 })).seen.split('\n')[0] ?? '')

  expect(row).not.toContain('7d')
})

// The fetch runs the mod's own script: it is the one command whose script text names the usage endpoint.
const fetches = (ran: string[][]) => ran.filter(a => String(a[2] ?? '').includes('oauth/usage'))

test('with no windows and no cache the mod fetches the usage once, for the profile of the session, and shows it', async ($, on) => {
  const { seen, ran } = await draw($, on, { noLimits: true, cache: '', afterFetch: usageCache(0), columns: 250 })
  const row = plain(seen.split('\n')[0] ?? '')

  expect(fetches(ran)).toHaveLength(1)
  expect(fetches(ran)[0]?.at(-1)).toBe('/home/u/.claude-work')
  expect(row).toMatch(/5h ▰▱▱▱▱ 14%/)
  expect(row).toMatch(/7d ▰▰▱▱▱ 36%/)
})

test('a cache older than the refetch age is fetched again', async ($, on) => {
  const { ran } = await draw($, on, { noLimits: true, cache: usageCache(700), afterFetch: usageCache(0), columns: 250 })

  expect(fetches(ran)).toHaveLength(1)
})

test('a cache younger than the refetch age is not fetched', async ($, on) => {
  const { ran } = await draw($, on, { noLimits: true, cache: usageCache(100), columns: 250 })

  expect(fetches(ran)).toHaveLength(0)
})

test('a backoff in the cache stops the fetch', async ($, on) => {
  const backoff = JSON.stringify({ retry_after: Math.floor(Date.now() / 1000) + 300 })
  const { ran } = await draw($, on, { noLimits: true, cache: backoff, columns: 250 })

  expect(fetches(ran)).toHaveLength(0)
})

test('the usage is not fetched when the engine reports windows', async ($, on) => {
  const { ran } = await draw($, on, { cache: '', columns: 250 })

  expect(fetches(ran)).toHaveLength(0)
})

test('a failed fetch leaves the limits out and breaks nothing', async ($, on) => {
  const row = plain((await draw($, on, { noLimits: true, cache: '', fetchExit: 1, columns: 250 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('Sonnet 5.5')
  expect(row).not.toMatch(/5h|7d/)
})

test('code mode shows a badge when the variable is 1', async ($, on) => {
  const row = plain((await draw($, on, { codeMode: '1', columns: 250 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('code mode')
  expect(row.indexOf('code mode')).toBeLessThan(row.indexOf('work')) // before the profile badge
})

for (const codeMode of [undefined, '', '0']) {
  test(`no badge when the variable is ${JSON.stringify(codeMode) ?? 'unset'}`, async ($, on) => {
    const row = plain((await draw($, on, { codeMode, columns: 250 })).seen.split('\n')[0] ?? '')

    expect(row).toContain('work') // the row is drawn: the profile badge is there
    expect(row).not.toContain('code mode')
  })
}

test('the code mode badge stays on a narrow row', async ($, on) => {
  const row = plain((await draw($, on, { codeMode: '1', columns: 30 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('code mode')
})
