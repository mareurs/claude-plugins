import { expect, test } from 'claude-code/testing'

const STATUS = {
  plugin: 'code-status',
  component: 'StatusLine',
  surface: 'terminal',
  props: { text: null, isManaged: false, isWorking: false, maxRows: 5, columns: 140 },
} as const

test('the status line draws the pet with the gauges on its first row', async ($, on) => {
  const store: Record<string, any> = {}
  const ran: string[][] = []
  on('state.get', (_, e: any) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }))
  on('state.set', (_, e: any) => {
    store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 }
    return { value: { isSet: false, version: 1 } } as any
  })
  on('session.cwd', () => ({ value: '/work/repo' }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.info', () => ({ value: { transcriptPath: '/home/u/.claude-work/projects/p/abc-123.jsonl' } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 200000, percent: 34 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 12, resetsAt: new Date(Date.now() + 7800000).toISOString() }],
      cost: { usd: 0.42 },
    },
  }))
  on('process.run', (_, e: any) => {
    ran.push(e.argv)
    return {
      value: {
        exitCode: 0,
        stderr: '',
        stdout: e.argv[0] === 'git' ? '## master...origin/master [ahead 1]\n M a.ts\n' : '  ◈|◈|◈\n  /\\_/\\  Fox · flow\n (°‿°)>\n',
      },
    } as any
  })
  on('clock.now', () => ({ value: Date.now() }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e: any) => ({ cwd: e.cwd }))
  let seen: string | null = null
  on('ui.render', ($, e: any) => {
    seen = e.props.text
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/work/repo', surface: 'terminal', isInteractive: true })
  expect(ran.map(a => a[0])).toEqual(['git', 'sh'])
  // the profile folder is read from <cfg>/projects/<project>/<session>.jsonl; configRoot is absent here
  expect(ran[1]?.at(-1)).toBe('/home/u/.claude-work')

  const ui = await $.ui.mount({ ...STATUS })
  await ui.find({ type: 'Text' })
  expect(seen).toContain('Fox')
  expect(seen).toContain('master')
  expect(seen).toContain('34%')
  expect(seen).toContain(' sonnet ')
  expect(seen).toContain(' work ')
  await ui.unmount()
})

test('a row past maxRows moves to the right of the first art row that has room', async ($, on) => {
  const store: Record<string, any> = {}
  on('state.get', (_, e: any) => ({ value: store[JSON.stringify(e)] ?? { value: null, version: 0 } }))
  on('state.set', (_, e: any) => {
    store[JSON.stringify({ plugin: e.plugin, key: e.key })] = { value: e.value, version: 1 }
    return { value: { isSet: false, version: 1 } } as any
  })
  on('session.cwd', () => ({ value: '/work/repo' }))
  on('session.model', () => ({ value: 'sonnet' }))
  on('session.info', () => ({ value: { transcriptPath: '/home/u/.claude-work/projects/p/abc-123.jsonl' } }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, percent: 10 }, rateLimits: [] } }))
  on('process.run', (_, e: any) => ({
    value: {
      exitCode: 0,
      stderr: '',
      stdout: e.argv[0] === 'git' ? '## master\n' : '  ≈|≈|≈\n  /\\_/\\  Fox · flow\n (°‿°)>\n  / \\ /  [recon]\n ~~ ~~\n         skills: plugin-authoring\n',
    },
  }) as any)
  on('clock.now', () => ({ value: Date.now() }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e: any) => ({ cwd: e.cwd }))
  let seen = ''
  on('ui.render', ($, e: any) => {
    seen = e.props.text
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })

  await $.session.start({ cwd: '/work/repo', surface: 'terminal', isInteractive: true })
  const ui = await $.ui.mount({ ...STATUS })
  await ui.find({ type: 'Text' })

  const rows = seen.split('\n')
  expect(rows).toHaveLength(5)
  expect(rows[2]).toContain('skills: plugin-authoring')
  expect(rows[0]).toContain('ctx')
  await ui.unmount()
})
