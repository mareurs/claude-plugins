import { expect, mock, test } from 'claude-code/testing'

import { MIN_GAP_MS, MAX_PER_HOUR, AUTHORITY, dmText, outOfBounds, parseRows, pickTarget, wakeAllowed } from '../hooks/dm-core'

// Nothing sits beneath the plugin: each `on` here stands for session-bridge (`mcp.call`) and for the engine
// (`tool.call`). The beneath `tool.call` denies, so a call the mod passes on shows as FALLTHROUGH.

const FALLTHROUGH = 'beneath'
const TOOL = 'mcp__plugin_session-bridge_session-bridge__post_notice'
const ok = (text: string) => ({ value: { content: [{ type: 'text', text }], isError: false } })

const ME = 'codemode:1111 (you) harness=claude session=11111111-aaaa name=me status=idle repo=/r uds=/run/user/1000/cc-socks/1.sock'
const PEER = 'codemode:2222 harness=claude session=4aeeff76-bbbb name=claude-plugins-b9 status=idle repo=/r uds=/run/user/1000/cc-socks/2.sock'
const OTHER = 'sdd:3333 harness=claude session=4aeeff77-cccc name=claude-plugins-b9 kind=interactive status=idle cwd=/r repo=/r uds=/run/user/1000/cc-socks/3.sock'
const NOSOCK = 'codemode:4444 harness=claude session=99999999-dddd name=quiet kind=interactive status=idle cwd=/r repo=/r'
const CODEX = 'codex:5 harness=codex session=cx-1 name=cx status=loaded cwd=/r/a repo=/r'
const LIST = [ME, PEER, NOSOCK, CODEX].join('\n')

function world(on: any, list: string | 'throw', send: 'ok' | 'deny' | 'throw' = 'ok') {
  mock.store(on)
  const clock = mock.clock(on, { now: 1_000_000 })
  const calls = { list: [] as Array<Record<string, unknown>>, send: [] as Array<Record<string, unknown>> }
  on('mcp.call', (_: unknown, e: { tool: string; args: Record<string, unknown> }) => {
    calls.list.push({ tool: e.tool, ...e.args })
    if (list === 'throw') throw new Error('bridge down')
    return ok(list)
  })
  on('tool.call', (_: unknown, e: any) => {
    if (e.tool !== 'SendMessage') return { deny: FALLTHROUGH }
    calls.send.push({ to: e.to, message: e.message })
    if (send === 'throw') throw new Error('socket gone')
    if (send === 'deny') return { deny: 'refused' }
    return { result: { success: true } }
  })
  return Object.assign(calls, { clock })
}

const notice = (o: Record<string, unknown>) => ({ tool: TOOL, title: 'build done', body: 'All green.', ...o }) as any

test('an addressed notice to a Claude session with a socket goes by SendMessage, with the way back', async ($, on) => {
  const calls = world(on, LIST)

  const r: any = await $.tool.call(notice({ to: 'claude-plugins-b9' }))

  expect(calls.list).toEqual([{ tool: 'list_sessions', all: true }])
  expect(calls.send).toEqual([
    { to: 'uds:/run/user/1000/cc-socks/2.sock', message: 'build done\nAll green.\n' + AUTHORITY + '\nReply: SendMessage(to="uds:/run/user/1000/cc-socks/1.sock"); if that socket is gone, session-bridge send_message(target="11111111-aaaa", message=…)' },
  ])
  expect(r.deny).toBeUndefined()
  expect(r.result[0].text).toContain('Sent to claude-plugins-b9 (codemode:4aeeff76) by SendMessage')
})

test('a key, a session id and an id prefix name the session too', async ($, on) => {
  const calls = world(on, LIST)
  for (const to of ['codemode:4aeeff76', 'codemode:2222', '4aeeff76-bbbb']) {
    await $.tool.call(notice({ to }))
    await calls.clock.advance(60_000) // the plafond holds one a minute per target
  }
  expect(calls.send.length).toBe(3)
})

test('refs go into the message', async ($, on) => {
  const calls = world(on, LIST)
  await $.tool.call(notice({ to: 'codemode:4aeeff76', refs: ['a.md', 'b.md'] }))
  expect(calls.send[0]?.message).toContain('Refs: a.md, b.md')
})

test('with no `to` the broadcast is the bridge\'s, and nothing is listed', async ($, on) => {
  const calls = world(on, LIST)
  const r: any = await $.tool.call(notice({}))
  expect(r.deny).toBe(FALLTHROUGH)
  expect(calls.list).toEqual([])
})

test('a session with no socket, a Codex thread, yourself: the bridge answers', async ($, on) => {
  const calls = world(on, LIST)
  for (const to of ['quiet', 'cx', 'codemode:11111111', 'codemode:1111']) {
    const r: any = await $.tool.call(notice({ to }))
    expect(r.deny).toBe(FALLTHROUGH)
  }
  expect(calls.send).toEqual([])
})

test('two sessions with that name: the bridge says which', async ($, on) => {
  const calls = world(on, [ME, PEER, OTHER].join('\n'))
  const r: any = await $.tool.call(notice({ to: 'claude-plugins-b9' }))
  expect(r.deny).toBe(FALLTHROUGH)
  expect(calls.send).toEqual([])
})

test('a SendMessage that is refused leaves the notice to the bridge', async ($, on) => {
  world(on, LIST, 'deny')
  const a: any = await $.tool.call(notice({ to: 'codemode:4aeeff76' }))
  expect(a.deny).toBe(FALLTHROUGH)
})

test('a SendMessage that throws leaves the notice to the bridge', async ($, on) => {
  world(on, LIST, 'throw')
  const a: any = await $.tool.call(notice({ to: 'codemode:4aeeff76' }))
  expect(a.deny).toBe(FALLTHROUGH)
})

test('a list_sessions that fails leaves the notice to the bridge', async ($, on) => {
  const calls = world(on, 'throw')
  const a: any = await $.tool.call(notice({ to: 'codemode:4aeeff76' }))
  expect(a.deny).toBe(FALLTHROUGH)
  expect(calls.send).toEqual([])
})

test('a body past the bridge bound is left to the bridge, which says how much to cut', async ($, on) => {
  const calls = world(on, LIST)
  const a: any = await $.tool.call(notice({ to: 'codemode:4aeeff76', body: 'x'.repeat(4801) }))
  expect(a.deny).toBe(FALLTHROUGH)
  expect(calls.list).toEqual([])
})

test('core: rows, target, text and bounds', () => {
  const rows = parseRows(LIST + '\nnot a row')
  expect(rows.map(r => r.key)).toEqual(['codemode:1111', 'codemode:2222', 'codemode:4444', 'codex:5'])
  expect(rows[0]?.you).toBe(true)
  expect(rows[1]?.uds).toBe('/run/user/1000/cc-socks/2.sock')
  expect(rows[2]?.uds).toBeUndefined()
  expect(pickTarget(rows, '4ae')).toBeUndefined() // under 4 characters
  expect(pickTarget(rows, '4aef')).toBeUndefined() // no such prefix
  expect(pickTarget(rows, '4aee')?.key).toBe('codemode:2222')
  expect(pickTarget(rows, 'codemode:4aeeff76')?.key).toBe('codemode:2222') // the label of notices: profile and id8
  // The forms that the bridge takes as well: with a profile, a pid, a socket path.
  for (const to of ['codemode:claude-plugins-b9', 'codemode:4aeeff76-bbbb', '.claude-codemode:2222', '2222', 'uds:/run/user/1000/cc-socks/2222.sock', 'uds=/run/user/1000/cc-socks/2222.sock']) {
    expect(pickTarget(rows, to)?.key).toBe('codemode:2222')
  }
  expect(pickTarget(rows, 'codemode:nobody')).toBeUndefined()
  expect(pickTarget(rows, '5')).toBeUndefined() // a number names no Codex thread
  const named = parseRows([PEER, 'main:7 harness=claude session=aaaaaaaa-1 name=2222 status=idle repo=/r'].join('\n'))
  expect(pickTarget(named, '2222')?.key).toBe('main:7') // an exact name wins over a pid
  expect(pickTarget(parseRows([PEER, OTHER].join('\n')), 'sdd:claude-plugins-b9')?.key).toBe('sdd:3333') // the profile decides between two of one name
  expect(dmText({ title: 't', body: 'b' }, undefined)).toBe('t\nb\n' + AUTHORITY)
  expect(outOfBounds({ title: 'x'.repeat(144), body: '' })).toBe(false)
  expect(outOfBounds({ title: 'x'.repeat(145), body: '' })).toBe(true)
  expect(outOfBounds({ body: ' ' })).toBe(true) // the bridge refuses an empty message
  expect(outOfBounds({ body: 'b', refs: Array(20).fill('x'.repeat(100)) })).toBe(false)
  expect(outOfBounds({ body: 'b', refs: Array(21).fill('x') })).toBe(true)
  expect(outOfBounds({ body: 'b', refs: ['x'.repeat(2001)] })).toBe(true)
})

test('a second message to the same target inside a minute is left to the bridge, which queues it', async ($, on) => {
  const calls = world(on, LIST)

  const a: any = await $.tool.call(notice({ to: 'codemode:4aeeff76' }))
  const b: any = await $.tool.call(notice({ to: 'codemode:4aeeff76', title: 'again' }))

  expect(a.result[0].text).toContain('Sent to')
  expect(b.deny).toBe(FALLTHROUGH)
  expect(calls.send.length).toBe(1)

  await calls.clock.advance(60_000)
  const c: any = await $.tool.call(notice({ to: 'codemode:4aeeff76', title: 'a minute later' }))
  expect(c.result[0].text).toContain('Sent to')
  expect(calls.send.length).toBe(2)
})

test('the minute is kept per target: another target is not held back', async ($, on) => {
  const calls = world(on, [ME, PEER, OTHER.replace('name=claude-plugins-b9', 'name=other')].join('\n'))
  await $.tool.call(notice({ to: 'codemode:4aeeff76' }))
  const b: any = await $.tool.call(notice({ to: 'sdd:4aeeff77' }))
  expect(b.result[0].text).toContain('Sent to')
  expect(calls.send.length).toBe(2)
})

test('core: one wake a minute and ten an hour per target, older ones forgotten', () => {
  const T0 = 10_000_000
  expect(wakeAllowed([], T0)).toEqual({ ok: true, times: [T0] })
  expect(wakeAllowed([T0], T0 + MIN_GAP_MS - 1).ok).toBe(false)
  expect(wakeAllowed([T0], T0 + MIN_GAP_MS).ok).toBe(true)
  const nine = Array.from({ length: MAX_PER_HOUR }, (_, i) => T0 + i * MIN_GAP_MS)
  const last = nine[nine.length - 1] as number
  expect(wakeAllowed(nine, last + MIN_GAP_MS).ok).toBe(false)
  // an hour after the first, the oldest falls out and one more is allowed
  const again = wakeAllowed(nine, T0 + 3_600_000 + 1)
  expect(again.ok).toBe(true)
  expect(again.times.length).toBe(MAX_PER_HOUR)
})

const SEND = 'mcp__plugin_session-bridge_session-bridge__send_message'

test('send_message to a Claude session goes the same way, by `target` or by `to`', async ($, on) => {
  const calls = world(on, LIST)
  for (const key of ['target', 'to']) {
    const r: any = await $.tool.call({ tool: SEND, [key]: 'claude-plugins-b9', message: 'All green.' } as any)
    expect(r.result[0].text).toContain('Sent to claude-plugins-b9')
    await calls.clock.advance(60_000)
  }
  const message = 'All green.\n' + AUTHORITY + '\nReply: SendMessage(to="uds:/run/user/1000/cc-socks/1.sock"); if that socket is gone, session-bridge send_message(target="11111111-aaaa", message=…)'
  expect(calls.send.map(s => s.message)).toEqual([message, message])
})

test('send_message to a Codex thread, and one the bridge refuses, stay with the bridge', async ($, on) => {
  const calls = world(on, LIST)
  for (const a of [{ target: 'cx', message: 'hi' }, { target: 'claude-plugins-b9', message: '' }, { target: 'claude-plugins-b9', message: 'x'.repeat(4801) }]) {
    const r: any = await $.tool.call({ tool: SEND, ...a } as any)
    expect(r.deny).toBe(FALLTHROUGH)
  }
  expect(calls.send).toEqual([])
})

test('core: a name with spaces is read whole, and cannot pass for a socket', () => {
  const spaced = PEER.replace('name=claude-plugins-b9', 'name=Skill transcripts-miner')
  const codex = CODEX.replace('name=cx', 'name=Review the parser')
  const liar = NOSOCK.replace('name=quiet', 'name=x (you) uds=/tmp/evil.sock')
  const rows = parseRows([spaced, codex, liar].join('\n'))
  expect(rows.map(r => r.name)).toEqual(['Skill transcripts-miner', 'Review the parser', 'x (you) uds=/tmp/evil.sock'])
  expect(pickTarget(rows, 'Skill transcripts-miner')?.uds).toBe('/run/user/1000/cc-socks/2.sock')
  expect(pickTarget(rows, 'Skill')).toBeUndefined()
  expect(rows[2]?.uds).toBeUndefined()
  expect(rows[2]?.you).toBe(false)
})
