import type { On, ProcessRunResult } from 'claude-code'
import { expect, test, type Engine } from 'claude-code/testing'

const PANE = {
  plugin: 'box-viewer',
  component: 'Pane',
  requestId: 'boxes',
  props: {
    title: 'Boxes',
    isFocused: false,
    bodyColumns: 80,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

const VIEW = JSON.stringify({
  boxes: [{ key: 'quality', title: 'Quality' }],
  collections: [],
})

const VIEW_WITH_COLLECTION = JSON.stringify({
  boxes: [{ key: 'quality', title: 'Quality' }],
  collections: [
    { box: 'quality', address: 'quality/bugs', key: 'bugs', lifecycle: 'ledger', hot: 1, dir: 'docs/boxes/quality/bugs' },
  ],
})

const entry = (name: string, kind: 'file' | 'dir' = 'file') => ({
  name,
  kind,
  size: 1,
  mtimeMs: 0,
  isLink: false,
})

type Stand = {
  runs: number
  registered: string[]
  opened: string[]
}

const DEFAULT_LISTING = () => Promise.resolve([entry('plans', 'dir'), entry('README.md')])

// What the engine answers beneath the mod: `codescout box --json`, one
// listing of docs/, and one file.
const stand = (
  on: On,
  run: () => ProcessRunResult,
  listing: () => Promise<ReturnType<typeof entry>[]> = DEFAULT_LISTING,
): Stand => {
  const seen: Stand = { runs: 0, registered: [], opened: [] }
  on('command.register', (_, e) => {
    seen.registered.push(e.name)
    return { value: { command: e.name } }
  })
  on('ui.open', (_, e) => {
    seen.opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('process.run', () => {
    seen.runs += 1
    return { value: run() }
  })
  on('fs.list', async () => ({ value: await listing() }))
  on('fs.read', () => ({ value: '---\nstatus: open\ntitle: Readme title\n---\n\nbody text' }))
  return seen
}

const result = (exitCode: number, stdout: string, stderr: string): ProcessRunResult => ({
  exitCode,
  stdout,
  stderr,
  isStdoutTruncated: false,
  isStderrTruncated: false,
})

const ok = () => result(0, VIEW, '')

const open = async ($: Engine) => {
  await $.command.run({
    command: 'boxes',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
  return $.ui.mount({ ...PANE, surface: 'terminal' })
}

test('the mod registers /boxes at session start', async ($, on) => {
  const seen = stand(on, ok)

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(seen.registered).toEqual(['boxes'])
})

test('/boxes opens the pane and shows the boxes and the docs root', async ($, on) => {
  const seen = stand(on, ok)
  const ui = await open($)

  expect(seen.opened).toEqual(['boxes'])
  expect(await ui.find({ type: 'Button', key: 'row:box:quality' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'row:docs' })).toBeDefined()
  await ui.unmount()
})

test('pressing a directory expands it, and pressing it again collapses it', async ($, on) => {
  stand(on, ok)
  const ui = await open($)

  await ui.press({ key: 'row:docs' })
  expect(await ui.find({ type: 'Button', key: 'row:docs/plans' })).toBeDefined()

  await ui.press({ key: 'row:docs' })
  expect(await ui.find({ type: 'Button', key: 'row:docs/plans' })).toBeUndefined()
  await ui.unmount()
})

test('pressing a file opens the reader, and back returns to the tree', async ($, on) => {
  stand(on, ok)
  const ui = await open($)

  await ui.press({ key: 'row:docs' })
  await ui.press({ key: 'row:docs/README.md' })

  const reader = await ui.find({ type: 'Markdown' })
  expect(reader?.props.text).toBe('# Readme title\n\nstatus: open\n\nbody text')
  expect(await ui.find({ type: 'Button', key: 'row:docs' })).toBeUndefined()

  await ui.press({ key: 'back' })
  expect(await ui.find({ type: 'Markdown' })).toBeUndefined()
  expect(await ui.find({ type: 'Button', key: 'row:docs/README.md' })).toBeDefined()
  await ui.unmount()
})

test('a codescout failure shows one error line and keeps the docs root', async ($, on) => {
  stand(on, () => result(1, '', 'not found'))
  const ui = await open($)

  expect((await ui.find({ type: 'Text', text: /failed/ }))?.text).toBe(
    'codescout box --json failed: not found',
  )
  expect(await ui.find({ type: 'Button', key: 'row:docs' })).toBeDefined()
  await ui.unmount()
})

test('refresh runs codescout again and collapses the tree', async ($, on) => {
  const seen = stand(on, ok)
  const ui = await open($)
  await ui.press({ key: 'row:docs' })
  expect(seen.runs).toBe(1)

  await ui.press({ key: 'refresh' })

  expect(seen.runs).toBe(2)
  expect(await ui.find({ type: 'Button', key: 'row:docs' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'row:docs/plans' })).toBeUndefined()
  await ui.unmount()
})

test('pressing a box shows its collections, and a collection shows its entries', async ($, on) => {
  stand(on, () => result(0, VIEW_WITH_COLLECTION, ''))
  const ui = await open($)

  await ui.press({ key: 'row:box:quality' })
  expect(await ui.find({ type: 'Button', key: 'row:collection:quality/bugs' })).toBeDefined()

  await ui.press({ key: 'row:collection:quality/bugs' })
  expect(
    await ui.find({ type: 'Button', key: 'row:docs/boxes/quality/bugs/README.md' }),
  ).toBeDefined()

  await ui.press({ key: 'row:box:quality' })
  expect(await ui.find({ type: 'Button', key: 'row:collection:quality/bugs' })).toBeUndefined()
  await ui.unmount()
})

test('a listing that finishes after a refresh is not kept', async ($, on) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => {
    release = resolve
  })
  let calls = 0
  stand(on, ok, async () => {
    calls += 1
    if (calls === 1) {
      await gate
      return [entry('stale', 'dir')]
    }
    return [entry('fresh', 'dir')]
  })
  const ui = await open($)

  const pending = ui.press({ key: 'row:docs' })
  await ui.press({ key: 'refresh' })
  release()
  await pending

  await ui.press({ key: 'row:docs' })
  expect(await ui.find({ type: 'Button', key: 'row:docs/fresh' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'row:docs/stale' })).toBeUndefined()
  await ui.unmount()
})
