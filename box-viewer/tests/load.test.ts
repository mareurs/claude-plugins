import { expect, test } from 'claude-code/testing'

import { loadChildren, loadDoc, loadRoots, type Io } from '../hooks/load'
import type { TreeNode } from '../types'

type Fake = {
  run?: Io['run']
  list?: Io['list']
  read?: Io['read']
}

const io = (fake: Fake): Io => ({
  run: fake.run ?? (async () => ({ exitCode: 0, stdout: '', stderr: '' })),
  list: fake.list ?? (async () => []),
  read: fake.read ?? (async () => ''),
})

const entry = (name: string, kind = 'file', isLink = false) => ({ name, kind, isLink })

const VIEW = JSON.stringify({
  boxes: [{ key: 'quality', title: 'Quality' }],
  collections: [
    { box: 'quality', address: 'quality/bugs', key: 'bugs', lifecycle: 'ledger', hot: 5, dir: 'docs/boxes/quality/bugs' },
  ],
})

test('loadRoots lists the boxes, then the docs root, with no error', async () => {
  const loaded = await loadRoots(io({ run: async () => ({ exitCode: 0, stdout: VIEW, stderr: '' }) }))

  expect(loaded.error).toBeNull()
  expect(loaded.roots.map(node => node.id)).toEqual(['box:quality', 'docs'])
  expect(loaded.children['box:quality']?.map(node => node.id)).toEqual(['collection:quality/bugs'])
})

test('loadRoots asks codescout for the JSON view of the boxes', async () => {
  let asked: readonly string[] = []
  await loadRoots(
    io({
      run: async argv => {
        asked = argv
        return { exitCode: 0, stdout: VIEW, stderr: '' }
      },
    }),
  )

  expect(asked).toEqual(['codescout', 'box', '--json'])
})

test('loadRoots keeps the docs root when codescout exits non-zero', async () => {
  const loaded = await loadRoots(
    io({ run: async () => ({ exitCode: 1, stdout: '', stderr: 'not found\nmore' }) }),
  )

  expect(loaded.error).toBe('codescout box --json failed: not found')
  expect(loaded.roots.map(node => node.id)).toEqual(['docs'])
  expect(loaded.children).toEqual({})
})

test('loadRoots names the exit code when codescout says nothing on stderr', async () => {
  const loaded = await loadRoots(
    io({ run: async () => ({ exitCode: 2, stdout: '', stderr: '' }) }),
  )

  expect(loaded.error).toBe('codescout box --json failed: exit 2')
})

test('loadRoots keeps the docs root when codescout cannot start', async () => {
  const loaded = await loadRoots(
    io({
      run: async () => {
        throw new Error('spawn codescout ENOENT')
      },
    }),
  )

  expect(loaded.error).toBe('codescout box --json failed: spawn codescout ENOENT')
  expect(loaded.roots.map(node => node.id)).toEqual(['docs'])
})

test('loadRoots reports invalid JSON on stdout', async () => {
  const loaded = await loadRoots(
    io({ run: async () => ({ exitCode: 0, stdout: 'not json', stderr: '' }) }),
  )

  expect(loaded.error?.startsWith('codescout box --json failed: ')).toBe(true)
  expect(loaded.roots.map(node => node.id)).toEqual(['docs'])
})

test('loadRoots reports JSON that is not the box view', async () => {
  const loaded = await loadRoots(
    io({ run: async () => ({ exitCode: 0, stdout: '{}', stderr: '' }) }),
  )

  expect(loaded.error).toBe('codescout box --json failed: unexpected output')
  expect(loaded.roots.map(node => node.id)).toEqual(['docs'])
})

const COLLECTION: TreeNode = {
  id: 'collection:quality/bugs',
  label: 'bugs',
  kind: 'collection',
  path: 'docs/boxes/quality/bugs',
}

const FILES: Record<string, string> = {
  'docs/boxes/quality/bugs/readme.md': '# Bugs box',
  'docs/boxes/quality/bugs/2026-01-01-a.md': '---\nstatus: closed\ntitle: Old bug\n---\n',
  'docs/boxes/quality/bugs/2026-02-01-b.md': '---\nstatus: open\ntitle: New bug\n---\n',
}

test('loadChildren of a collection gives readme first, then entries newest first', async () => {
  const nodes = await loadChildren(
    io({
      list: async () => [
        entry('2026-01-01-a.md'),
        entry('notes.txt'),
        entry('readme.md'),
        entry('2026-02-01-b.md'),
      ],
      read: async path => FILES[path] ?? '',
    }),
    COLLECTION,
  )

  expect(nodes.map(node => node.label)).toEqual(['readme', 'New bug', 'Old bug'])
  expect(nodes[2]?.dim).toBe(true)
})

test('loadChildren of a collection skips a file that cannot be read', async () => {
  const nodes = await loadChildren(
    io({
      list: async () => [entry('readme.md'), entry('2026-01-01-a.md')],
      read: async path => {
        if (path.endsWith('readme.md')) throw new Error('EACCES')
        return FILES[path] ?? ''
      },
    }),
    COLLECTION,
  )

  expect(nodes.map(node => node.label)).toEqual(['Old bug'])
})

test('loadChildren of a collection whose directory is missing gives no children', async () => {
  const nodes = await loadChildren(
    io({
      list: async () => {
        throw new Error('ENOENT')
      },
    }),
    COLLECTION,
  )

  expect(nodes).toEqual([])
})

test('loadChildren of docs never returns docs/boxes', async () => {
  const nodes = await loadChildren(
    io({ list: async () => [entry('boxes', 'dir'), entry('plans', 'dir'), entry('CLAUDE.md')] }),
    { id: 'docs', label: 'docs', kind: 'dir', path: 'docs' },
  )

  expect(nodes.map(node => node.id)).toEqual(['docs/plans', 'docs/CLAUDE.md'])
})

test('loadDoc returns the title, the status and the body, without the frontmatter', async () => {
  const text = await loadDoc(
    io({ read: async () => '---\nkind: entry\nstatus: open\ntitle: HY-2\n---\n\nbody text' }),
    'docs/boxes/codescout/hygiene/x.md',
  )

  expect(text).toBe('# HY-2\n\nstatus: open\n\nbody text')
  expect(text).not.toContain('kind: entry')
})

test('loadDoc of a plain file keeps its text and names it by its file name', async () => {
  expect(await loadDoc(io({ read: async () => 'just text' }), 'docs/plain.md')).toBe(
    '# plain.md\n\njust text',
  )
})

test('loadDoc adds no second heading to a file that opens with its own', async () => {
  expect(await loadDoc(io({ read: async () => '# Own heading\n\ntext' }), 'docs/own.md')).toBe(
    '# Own heading\n\ntext',
  )
})
