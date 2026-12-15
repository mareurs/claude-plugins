import { expect, test } from 'claude-code/testing'

import { MARK } from '../hooks/messages'

// A message from another party, drawn as a card. The screen changes and the model reads what it read before.

const NOTICE = `Message to you from session main:1 (main:0078a446), 01:23 UTC: build done. All green. Refs: . ${MARK}`
const BLOCK = '[bash /x/stop.sh]: overseer (probe): first line\nsecond line\n\nThis hook comes from the p@inline plugin.'

const PLUGIN = 'codescout-display'
const USER = { plugin: PLUGIN, component: 'UserMessage', surface: 'terminal' } as const
const BAND = { plugin: PLUGIN, component: 'AbovePrompt', surface: 'terminal' } as const

const peer = { text: 'title line\nbody line', origin: { kind: 'peer' }, from: { name: 'helper-1' }, isExpanded: true }
const band = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 5, bodyColumns: 100 }

const mountUser = ($: any, props: Record<string, unknown>) => $.ui.mount({ ...USER, props })
const mountBand = ($: any) => $.ui.mount({ ...BAND, props: band })
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => n.text)

test('a peer message row is drawn as a card with a title and its body', async $ => {
  const ui = await mountUser($, peer)
  expect(await ui.keepsBeneath()).toBe(false)
  expect(await texts(ui)).toEqual(['◆ message · helper-1', 'title line', 'body line'])
  await ui.unmount()
})

test('a collapsed peer row shows the title and the first line only', async $ => {
  const ui = await mountUser($, { ...peer, isExpanded: false })
  expect(await texts(ui)).toEqual(['◆ message · helper-1', 'title line'])
  await ui.unmount()
})

test("the person's own prompt keeps the engine's row", async $ => {
  const ui = await mountUser($, { text: 'hello', origin: { kind: 'composer' }, isExpanded: true })
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})

test('a peer message with a Reply hint draws it as a dim note under the body', async $ => {
  const ui = await mountUser($, { ...peer, text: 'hello\nReply: SendMessage(to="uds:/x.sock")' })
  expect(await texts(ui)).toEqual(['◆ message · helper-1', 'hello', '↳ reply: SendMessage(to="uds:/x.sock")'])
  await ui.unmount()
})

test('a Stop feedback card draws its header in the warning color', async ($, on) => {
  on('classic.Stop', () => ({ block: BLOCK }))
  await $.classic.Stop({ stop_hook_active: false })
  const band = await mountBand($)
  expect((await band.find({ type: 'Text', text: '◆ stop hook · overseer (probe)' }))?.props.color).toBe('warning')
  await band.unmount()
})

test('a row with no sender (a task notification) keeps the engine row', async $ => {
  const ui = await mountUser($, { text: 'task done', origin: { kind: 'task-notification' }, isExpanded: true })
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})

test('a row from a sender with only a Reply hint keeps the engine row', async $ => {
  const ui = await mountUser($, { ...peer, text: 'Reply: SendMessage(to="x")' })
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})

test('the band draws nothing of its own while no message came', async $ => {
  const ui = await mountBand($)
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})

test('a Stop hook feedback is a card in the band and the feedback reaches the model unchanged', async ($, on) => {
  on('classic.Stop', () => ({ block: BLOCK }))

  const result = await $.classic.Stop({ stop_hook_active: false })

  expect(result.block).toBe(BLOCK)
  const ui = await mountBand($)
  expect(await texts(ui)).toEqual(['◆ stop hook · overseer (probe)', 'bash /x/stop.sh', 'first line', 'second line'])
  await ui.unmount()
})

test('a notice in PostToolUse context is a card in the band and the context is unchanged', async ($, on) => {
  on('classic.PostToolUse', () => ({ additionalContext: [NOTICE] }))

  const result = await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: {}, tool_response: {}, tool_use_id: 'tu_1' })

  expect(result.additionalContext).toEqual([NOTICE])
  const ui = await mountBand($)
  expect(await texts(ui)).toEqual(['◆ notice · main:1', 'main:0078a446 · 01:23 UTC', 'build done. All green.'])
  await ui.unmount()
})

test('a notice on the tool.call route is a card and the context is unchanged (the route a team organization leaves open)', async ($, on) => {
  on('tool.call', () => ({ result: { ok: true }, context: [NOTICE] }) as never)

  const result: any = await $.tool.call({ tool: 'Bash', command: 'ls' } as any)

  expect(result.context).toEqual([NOTICE])
  const ui = await mountBand($)
  expect((await texts(ui))[0]).toBe('◆ notice · main:1')
  await ui.unmount()
})

test('a notice seen on two routes of one call is one card', async ($, on) => {
  on('classic.PostToolUse', () => ({ additionalContext: [NOTICE] }))
  on('tool.call', () => ({ result: { ok: true }, context: [NOTICE] }) as never)

  await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: {}, tool_response: {}, tool_use_id: 'tu_2' })
  await $.tool.call({ tool: 'Bash', command: 'ls' } as any)

  const ui = await mountBand($)
  expect(await texts(ui)).toEqual(['◆ notice · main:1', 'main:0078a446 · 01:23 UTC', 'build done. All green.'])
  await ui.unmount()
})

test('the next prompt empties the band, and the notice that comes with that prompt stays', async ($, on) => {
  on('classic.Stop', () => ({ block: BLOCK }))
  on('prompt.submit', (_, e) => ({ text: e.text, context: [NOTICE] }))
  await $.classic.Stop({ stop_hook_active: false })

  await $.prompt.submit({ text: 'hello' } as any)

  const ui = await mountBand($)
  expect(await texts(ui)).toEqual(['◆ notice · main:1', 'main:0078a446 · 01:23 UTC', 'build done. All green.'])
  await ui.unmount()
})

test('a context that holds no notice adds no card', async ($, on) => {
  on('classic.PostToolUse', () => ({ additionalContext: ['[cs-hint] a plain advisory'] }))

  const result = await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: {}, tool_response: {}, tool_use_id: 'tu_3' })

  expect(result.additionalContext).toEqual(['[cs-hint] a plain advisory'])
  const ui = await mountBand($)
  expect(await ui.keepsBeneath()).toBe(true)
  await ui.unmount()
})
