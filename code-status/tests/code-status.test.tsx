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
async function draw($: any, on: any, opts: { buddy?: string; maxRows?: number; columns?: number; status?: string; working?: boolean; modelAfter?: string } = {}) {
  const store: Record<string, any> = {}
  const ran: string[][] = []
  on('state.get', (_: any, e: any) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }))
  on('state.set', (_: any, e: any) => {
    store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 }
    return { value: { isSet: false, version: 1 } } as any
  })
  on('session.cwd', () => ({ value: '/work/repo' }))
  let model = 'claude-sonnet-5-5'
  on('session.model', () => ({ value: model }))
  // configRoot is absent: the profile folder comes from the transcript path
  on('session.info', () => ({ value: { transcriptPath: '/home/u/.claude-work/projects/p/abc-123.jsonl' } }))
  on('session.usage', () => ({
    value: {
      startedAt: Date.now() - 8_040_000,
      context: { window: 200000, tokens: 68000, percent: 34 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 12, resetsAt: new Date(Date.now() + 7800000).toISOString() }],
      cost: { usd: 0.42 },
    },
  }))
  on('process.run', (_: any, e: any) => {
    ran.push(e.argv)
    return {
      value: {
        exitCode: 0,
        stderr: '',
        stdout: e.argv[0] === 'git' ? (opts.status ?? '## master...origin/master [ahead 1]\n M a.ts\n') : (opts.buddy ?? BUDDY),
      },
    } as any
  })
  on('clock.now', () => ({ value: Date.now() }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  let seen = ''
  on('ui.render', ($: any, e: any) => {
    seen = e.props.text
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/work/repo', surface: 'terminal', isInteractive: true })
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

test('row one: model, five-cell gauges, the profile, the cost last, no branch', async ($, on) => {
  const { seen, ran } = await draw($, on)
  const row = plain(seen.split('\n')[0] ?? '')

  expect(row).toContain(' Sonnet 5.5 ')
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
  expect(ran.map(a => a[0])).toEqual(['git', 'sh'])
  expect(ran[1]?.at(-4)).toBe('/home/u/.claude-work')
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
