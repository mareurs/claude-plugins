import { expect, test } from 'claude-code/testing'

import { buildCard, pendingCard, toolName } from '../hooks/cards'

// The session-bridge tools draw as cards in the codescout style: the same header, params and body parts.

const B = 'mcp__plugin_session-bridge_session-bridge__'
const reply = (text: string) => [{ type: 'text', text }]

test('toolName names the tool of a codescout or a session-bridge server and nothing else', () => {
  expect(toolName('mcp__codescout__tree')).toBe('tree')
  expect(toolName(`${B}post_notice`)).toBe('post_notice')
  expect(toolName('mcp__researcher__research')).toBeUndefined()
  expect(toolName('mcp__plugin_desktop-commander_desktop-commander__list_sessions')).toBeUndefined()
  expect(toolName('Bash')).toBeUndefined()
})

test('list_sessions draws its reply as the body, with the flag as a parameter', () => {
  const card = buildCard(`${B}list_sessions`, { all: true }, reply('main:1 name=a status=idle\nkat:2 (you) name=b status=busy'))
  expect(card?.title).toBe('◆ list_sessions')
  expect(card?.params).toBe('all=true')
  expect(card?.isMutating).toBe(false)
  expect(card?.body).toMatchObject({ kind: 'text', head: ['main:1 name=a status=idle', 'kat:2 (you) name=b status=busy'] })
})

test('post_notice to a session names the session, shows the title as a parameter and the body as markdown, in the warning color', () => {
  const card = buildCard(`${B}post_notice`, { to: 'kat:3156182', title: 'build done', body: 'All green.\nSecond line.', refs: ['a.md'] }, reply('Sent to Ready (kat:a7a076ca) by SendMessage: it is in that session\'s inbox.'))
  expect(card?.title).toBe('◆ post_notice  kat:3156182')
  expect(card?.params).toBe('title=build done refs=["a.md"]')
  expect(card?.isMutating).toBe(true)
  expect(card?.body).toMatchObject({ kind: 'code', source: 'All green.\nSecond line.', isMarkdown: true })
  expect(card?.result).toBe("Sent to Ready (kat:a7a076ca) by SendMessage: it is in that session's inbox.")
})

test('post_notice with no target is for the repository', () => {
  expect(pendingCard(`${B}post_notice`, { title: 't', body: 'b' }).title).toBe('◆ post_notice  repository')
})

test('send_message shows its message as the body and is a write', () => {
  const card = buildCard(`${B}send_message`, { target: 'codex:abc', message: 'hello there' }, reply('queued'))
  expect(card?.title).toBe('◆ send_message  codex:abc')
  expect(card?.isMutating).toBe(true)
  expect(card?.body).toMatchObject({ kind: 'code', source: 'hello there' })
  expect(card?.result).toBe('queued')
})

test('ask_session is not a write; the answer is the body and the question a parameter', () => {
  const card = buildCard(`${B}ask_session`, { target: 'main:2', question: 'what is the plan?' }, reply('The plan is A.\nThen B.'))
  expect(card?.title).toBe('◆ ask_session  main:2')
  expect(card?.params).toBe('question=what is the plan?')
  expect(card?.isMutating).toBe(false)
  expect(card?.body).toMatchObject({ kind: 'text', head: ['The plan is A.', 'Then B.'] })
})

test('a mounted session-bridge row draws a card, and another server keeps the engine row', async $ => {
  const row = (tool: string) =>
    $.ui.mount({
      plugin: 'codescout-display',
      component: 'ToolUse',
      surface: 'terminal',
      props: { tool_use_id: 'b1', tool, input: { all: true }, isRunning: false, isErrored: false, isInterrupted: false, isExpanded: true, output: reply('main:1 name=a') },
    })
  const bridge = await row(`${B}list_sessions`)
  expect(await bridge.keepsBeneath()).toBe(false)
  expect((await bridge.findAll({ type: 'Text' })).map((n: any) => n.text)[0]).toBe('◆ list_sessions')
  await bridge.unmount()

  const other = await row('mcp__researcher__research')
  expect(await other.keepsBeneath()).toBe(true)
  await other.unmount()
})
