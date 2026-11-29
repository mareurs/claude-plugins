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
async function draw($: any, on: any, opts: { buddy?: string; maxRows?: number; columns?: number; worktree?: boolean; status?: string } = {}) {
  const store: Record<string, any> = {}
  const ran: string[][] = []
  on('state.get', (_: any, e: any) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }))
  on('state.set', (_: any, e: any) => {
    store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 }
    return { value: { isSet: false, version: 1 } } as any
  })
  on('session.cwd', () => ({ value: '/work/repo' }))
  on('session.model', () => ({ value: 'sonnet' }))
  // configRoot is absent: the profile folder comes from the transcript path
  on('session.info', () => ({ value: { transcriptPath: '/home/u/.claude-work/projects/p/abc-123.jsonl' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, percent: 34 },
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
        stdout:
          e.argv[1] === 'rev-parse'
            ? opts.worktree
              ? '/r/.git/worktrees/fix-x\n/r/.git\n/r.worktrees/fix-x\n'
              : '/r/.git\n/r/.git\n/r\n'
            : e.argv[0] === 'git'
              ? (opts.status ?? '## master...origin/master [ahead 1]\n M a.ts\n')
              : (opts.buddy ?? BUDDY),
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
  const ui = await $.ui.mount({
    ...STATUS,
    props: { ...STATUS.props, maxRows: opts.maxRows ?? 5, columns: opts.columns ?? 140 },
  })
  await ui.find({ type: 'Text' })
  await ui.unmount()
  return { seen, ran }
}

const plain = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '')

test('row one: model, branch, five-cell gauges, the profile, the cost last', async ($, on) => {
  const { seen, ran } = await draw($, on)
  const row = plain(seen.split('\n')[0] ?? '')

  expect(row).toContain('sonnet')
  expect(row).toContain('⎇ master ✱1 ↑1')
  expect(row).toContain('ctx ▰▰▱▱▱ 34%')
  expect(row).toContain('5h ▰▱▱▱▱ 12% ↻2h10')
  expect(row.indexOf('work')).toBeGreaterThan(row.indexOf('5h'))
  expect(row.trimEnd().endsWith('$0.42')).toBe(true)
  // the profile folder is read from <cfg>/projects/<project>/<session>.jsonl
  expect(ran.map(a => a[0])).toEqual(['git', 'git', 'sh'])
  expect(row).not.toContain('⌂')
  expect(ran[2]?.at(-4)).toBe('/home/u/.claude-work')
})

test('a linked worktree is named after its folder, at the end of the cs: row beside the recon badge', async ($, on) => {
  const rows = (await draw($, on, { worktree: true })).seen.split('\n').map(plain)

  expect(rows[0]).not.toContain('⌂')
  expect(rows[2]?.trim()).toBe('cs: reconnaissance [recon] ⌂ fix-x')
})

test('a linked worktree with nothing else from buddy still gets a row', async ($, on) => {
  const rows = (await draw($, on, { worktree: true, buddy: '{}' })).seen.split('\n').map(plain)

  expect(rows).toHaveLength(2)
  expect(rows[1]?.trim()).toBe('⌂ fix-x')
})

test('a detached HEAD reads detached, not HEAD', async ($, on) => {
  const row = plain((await draw($, on, { status: '## HEAD (no branch)\n' })).seen.split('\n')[0] ?? '')

  expect(row).toContain('⎇ detached')
})

test('buddy\'s parts each take a row of their own: buddies, cs: with the recon badge, skills:', async ($, on) => {
  const { seen } = await draw($, on)
  const rows = seen.split('\n').map(plain)

  expect(rows).toHaveLength(4)
  expect(rows[1]?.trim()).toBe('buddies: yeti')
  expect(rows[2]?.trim()).toBe('cs: reconnaissance [recon]')
  expect(rows[3]?.trim()).toBe('skills: plugin-authoring')
})

test('the rows past maxRows are left out, buddies first', async ($, on) => {
  const rows = (await draw($, on, { maxRows: 3 })).seen.split('\n').map(plain)

  expect(rows).toHaveLength(3)
  expect(rows[1]).toContain('buddies:')
  expect(rows[2]).toContain('cs:')
})

test('no more rows when buddy has nothing', async ($, on) => {
  expect((await draw($, on, { buddy: '{}' })).seen.split('\n')).toHaveLength(1)
})

test('no more rows when the engine leaves one row', async ($, on) => {
  expect((await draw($, on, { maxRows: 1 })).seen.split('\n')).toHaveLength(1)
})

test('a narrow row drops the 7d and 5h resets and the profile first, never the model', async ($, on) => {
  const row = plain((await draw($, on, { columns: 40 })).seen.split('\n')[0] ?? '')

  expect(row).toContain('sonnet')
  expect(row).not.toContain('work')
  expect(row).not.toContain('↻')
})
