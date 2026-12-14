import { expect, test } from 'claude-code/testing'

import {
  boxNodes,
  clipForReader,
  dirNodes,
  entryNode,
  parseEntry,
  visibleRows,
} from '../hooks/model'
import type { TreeNode } from '../types'

const ENTRY = [
  '---',
  'kind: entry',
  'status: open',
  'title: HY-2 — The doctor finds a cited id prefix',
  'created: 2026-11-25',
  '---',
  '',
  'body text',
].join('\n')

test('parseEntry reads status and title and strips the frontmatter', async () => {
  const entry = parseEntry(ENTRY)

  expect(entry.status).toBe('open')
  expect(entry.title).toBe('HY-2 — The doctor finds a cited id prefix')
  expect(entry.body.startsWith('body text')).toBe(true)
  expect(entry.body).not.toContain('kind: entry')
})

test('parseEntry strips quotes around a frontmatter value', async () => {
  const entry = parseEntry('---\nstatus: "closed"\ntitle: \'A title\'\n---\nx')

  expect(entry.status).toBe('closed')
  expect(entry.title).toBe('A title')
})

test('parseEntry without frontmatter takes the first heading as the title', async () => {
  const text = '# Heading\ntext'
  const entry = parseEntry(text)

  expect(entry.title).toBe('Heading')
  expect(entry.status).toBeNull()
  expect(entry.body).toBe(text)
})

test('parseEntry with an unterminated frontmatter keeps the whole text', async () => {
  const text = '---\nstatus: open\n# Real heading\ntext'
  const entry = parseEntry(text)

  expect(entry.body).toBe(text)
  expect(entry.status).toBeNull()
  expect(entry.title).toBe('Real heading')
})

test('entryNode dims an entry whose status is not open', async () => {
  const closed = entryNode('docs/boxes/a/b/x.md', '---\nstatus: closed\ntitle: T\n---\n')
  const open = entryNode('docs/boxes/a/b/y.md', '---\nstatus: open\ntitle: U\n---\n')

  expect(closed.dim).toBe(true)
  expect(closed.note).toBe('closed')
  expect(open.dim).toBeFalsy()
  expect(open.label).toBe('U')
  expect(open.kind).toBe('file')
  expect(open.path).toBe('docs/boxes/a/b/y.md')
})

test('entryNode labels a readme as readme and a titleless file by its name', async () => {
  expect(entryNode('docs/boxes/a/b/readme.md', '# Collection').label).toBe('readme')
  expect(entryNode('docs/boxes/a/b/plain.md', 'no heading').label).toBe('plain.md')
})

const JSON_VIEW = {
  boxes: [
    { key: 'quality', title: 'Quality' },
    { key: 'runtime', title: 'Runtime' },
  ],
  collections: [
    { box: 'quality', address: 'quality/bugs', key: 'bugs', lifecycle: 'ledger', hot: 5, dir: 'docs/boxes/quality/bugs' },
    { box: null, address: 'claude-mod-session-log', key: 'claude-mod-session-log', lifecycle: 'stream', hot: 4, dir: 'docs/boxes/knowledge-log/claude-mod-session-log' },
    { box: 'gone', address: 'gone/x', key: 'x', lifecycle: 'ledger', hot: 0, dir: 'docs/boxes/gone/x' },
  ],
}

test('boxNodes puts a collection under its box', async () => {
  const { roots, children } = boxNodes(JSON_VIEW)
  const quality = roots.find(node => node.id === 'box:quality')

  expect(quality?.label).toBe('quality')
  expect(quality?.kind).toBe('box')
  expect(children['box:quality']).toEqual([
    {
      id: 'collection:quality/bugs',
      label: 'bugs',
      kind: 'collection',
      path: 'docs/boxes/quality/bugs',
      note: 'ledger, 5 hot',
    },
  ])
})

test('boxNodes keeps a collection with no box, or an unknown box, at the top', async () => {
  const { roots } = boxNodes(JSON_VIEW)
  const ids = roots.map(node => node.id)

  expect(ids).toContain('collection:claude-mod-session-log')
  expect(ids).toContain('collection:gone/x')
})

test('dirNodes lists directories first, then .md files, and drops the rest', async () => {
  const nodes = dirNodes(
    [
      { name: 'b.md', kind: 'file', isLink: false },
      { name: 'zdir', kind: 'dir', isLink: false },
      { name: 'a.md', kind: 'file', isLink: false },
      { name: 'img.png', kind: 'file', isLink: false },
      { name: 'adir', kind: 'dir', isLink: false },
      { name: 'link.md', kind: 'other', isLink: true },
      { name: 'linkdir', kind: 'dir', isLink: true },
      { name: 'boxes', kind: 'dir', isLink: false },
    ],
    'docs',
    ['docs/boxes'],
  )

  expect(nodes.map(node => node.id)).toEqual([
    'docs/adir',
    'docs/zdir',
    'docs/a.md',
    'docs/b.md',
  ])
  expect(nodes[0]?.kind).toBe('dir')
  expect(nodes[2]?.kind).toBe('file')
  expect(nodes[2]?.path).toBe('docs/a.md')
})

const NODES: Record<string, TreeNode> = {
  a: { id: 'a', label: 'a', kind: 'dir', path: 'a' },
  b: { id: 'b', label: 'b', kind: 'file', path: 'b.md' },
  c: { id: 'c', label: 'c', kind: 'file', path: 'a/c.md' },
}

test('visibleRows shows only the roots while everything is collapsed', async () => {
  const rows = visibleRows([NODES.a!, NODES.b!], { a: [NODES.c!] }, new Set())

  expect(rows.map(row => [row.node.id, row.depth])).toEqual([
    ['a', 0],
    ['b', 0],
  ])
})

test('visibleRows adds the children of an expanded node one level deeper', async () => {
  const rows = visibleRows([NODES.a!, NODES.b!], { a: [NODES.c!] }, new Set(['a']))

  expect(rows.map(row => [row.node.id, row.depth])).toEqual([
    ['a', 0],
    ['c', 1],
    ['b', 0],
  ])
})

test('clipForReader keeps a text over the limit within the limit and says so', async () => {
  const clipped = clipForReader('x'.repeat(200000))

  expect(clipped.length).toBeLessThanOrEqual(100000)
  expect(clipped.endsWith('… cut at 100000 characters')).toBe(true)
  expect(clipped.startsWith('xxxx')).toBe(true)
})

test('clipForReader leaves a text of exactly the limit alone', async () => {
  const exact = 'x'.repeat(100000)

  expect(clipForReader(exact)).toBe(exact)
  expect(clipForReader('x'.repeat(100001)).length).toBeLessThanOrEqual(100000)
  expect(clipForReader('short')).toBe('short')
})
