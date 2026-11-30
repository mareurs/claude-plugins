import { expect, test } from 'claude-code/testing'

import { dmText, parseRows, pickTarget, tooLong } from '../hooks/dm-core'

// Nothing sits beneath the plugin: each `on` here stands for session-bridge (`mcp.call`) and for the engine
// (`tool.call`). The beneath `tool.call` denies, so a call the mod passes on shows as FALLTHROUGH.

const FALLTHROUGH = 'beneath'
const TOOL = 'mcp__plugin_session-bridge_session-bridge__post_notice'
const ok = (text: string) => ({ value: { content: [{ type: 'text', text }], isError: false } })

const ME = 'codemode:11111111 (you) harness=claude session=11111111-aaaa name=me kind=interactive status=idle cwd=/r repo=/r uds=/run/user/1000/cc-socks/1.sock'
const PEER = 'codemode:4aeeff76 harness=claude session=4aeeff76-bbbb name=claude-plugins-b9 kind=interactive status=idle cwd=/r repo=/r uds=/run/user/1000/cc-socks/2.sock'
const OTHER = 'sdd:4aeeff77 harness=claude session=4aeeff77-cccc name=claude-plugins-b9 kind=interactive status=idle cwd=/r repo=/r uds=/run/user/1000/cc-socks/3.sock'
const NOSOCK = 'codemode:99999999 harness=claude session=99999999-dddd name=quiet kind=interactive status=idle cwd=/r repo=/r'
const CODEX = 'codex:5 harness=codex session=cx-1 pid=5 profile=/c name=cx status=loaded cwd=/r repo=/r'
const LIST = [ME, PEER, NOSOCK, CODEX].join('\n')

function world(on: any, list: string | 'throw', send: 'ok' | 'deny' | 'throw' = 'ok') {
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
  return calls
}

const notice = (o: Record<string, unknown>) => ({ tool: TOOL, title: 'build done', body: 'All green.', ...o }) as any

test('an addressed notice to a Claude session with a socket goes by SendMessage, with the way back', async ($, on) => {
  const calls = world(on, LIST)

  const r: any = await $.tool.call(notice({ to: 'claude-plugins-b9' }))

  expect(calls.list).toEqual([{ tool: 'list_sessions', all: true }])
  expect(calls.send).toEqual([
    { to: 'uds:/run/user/1000/cc-socks/2.sock', message: 'build done\nAll green.\nReply: SendMessage(to="uds:/run/user/1000/cc-socks/1.sock")' },
  ])
  expect(r.deny).toBeUndefined()
  expect(r.result[0].text).toContain('Sent to claude-plugins-b9 (codemode:4aeeff76) by SendMessage')
})

test('a key, a session id and an id prefix name the session too', async ($, on) => {
  const calls = world(on, LIST)
  for (const to of ['codemode:4aeeff76', '4aeeff76-bbbb', '4aeeff']) {
    await $.tool.call(notice({ to }))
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
  for (const to of ['quiet', 'cx', 'codemode:11111111']) {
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
  expect(rows.map(r => r.key)).toEqual(['codemode:11111111', 'codemode:4aeeff76', 'codemode:99999999', 'codex:5'])
  expect(rows[0]?.you).toBe(true)
  expect(rows[1]?.uds).toBe('/run/user/1000/cc-socks/2.sock')
  expect(rows[2]?.uds).toBeUndefined()
  expect(pickTarget(rows, '4ae')).toBeUndefined() // under 4 characters
  expect(pickTarget(rows, '4aef')).toBeUndefined() // no such prefix
  expect(pickTarget(rows, '4aee')?.key).toBe('codemode:4aeeff76')
  expect(dmText({ title: 't', body: 'b' }, undefined)).toBe('t\nb')
  expect(tooLong({ title: 'x'.repeat(144), body: '' })).toBe(false)
  expect(tooLong({ title: 'x'.repeat(145), body: '' })).toBe(true)
})
