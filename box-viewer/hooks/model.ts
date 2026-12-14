import type { TreeNode } from '../types'

export type ParsedEntry = {
  title: string | null
  status: string | null
  body: string
}

export type BoxesView = {
  boxes: { key: string; title: string }[]
  collections: {
    box: string | null
    address: string
    key: string
    lifecycle: string
    hot: number
    dir: string
  }[]
}

export type DirEntry = { name: string; kind: string; isLink: boolean }

const DEFAULT_MAX = 100000

const unquote = (value: string): string => value.trim().replace(/^(["'])(.*)\1$/, '$2')

const frontValue = (front: string[], key: string): string | null => {
  for (const line of front) {
    const match = line.match(new RegExp(`^${key}:\\s*(.*)$`))
    if (match) return unquote(match[1] ?? '')
  }
  return null
}

const firstHeading = (text: string): string | null =>
  text.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? null

// Frontmatter is a first line `---` and the next line `---`. Without the
// closing line the whole text is the body.
export const parseEntry = (text: string): ParsedEntry => {
  const lines = text.split('\n')
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((line, index) => index > 0 && line.trim() === '---')
    if (end > 0) {
      const front = lines.slice(1, end)
      const body = lines.slice(end + 1).join('\n').replace(/^\n+/, '')
      return {
        title: frontValue(front, 'title') ?? firstHeading(body),
        status: frontValue(front, 'status'),
        body,
      }
    }
  }
  return { title: firstHeading(text), status: null, body: text }
}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

export const entryNode = (path: string, text: string): TreeNode => {
  const name = baseName(path)
  const { title, status } = parseEntry(text)
  const node: TreeNode = {
    id: path,
    label: name === 'readme.md' ? 'readme' : (title ?? name),
    kind: 'file',
    path,
  }
  if (status !== null) {
    node.note = status
    if (status !== 'open') node.dim = true
  }
  return node
}

export const boxNodes = (
  view: BoxesView,
): { roots: TreeNode[]; children: Record<string, TreeNode[]> } => {
  const known = new Set(view.boxes.map(box => box.key))
  const roots: TreeNode[] = view.boxes.map(box => ({
    id: `box:${box.key}`,
    label: box.key,
    kind: 'box',
  }))
  const children: Record<string, TreeNode[]> = {}
  for (const collection of view.collections) {
    const node: TreeNode = {
      id: `collection:${collection.address}`,
      label: collection.key,
      kind: 'collection',
      path: collection.dir,
      note: `${collection.lifecycle}, ${collection.hot} hot`,
    }
    if (collection.box !== null && known.has(collection.box)) {
      const id = `box:${collection.box}`
      children[id] = [...(children[id] ?? []), node]
    } else {
      roots.push(node)
    }
  }
  return { roots, children }
}

const byName = (a: TreeNode, b: TreeNode): number => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0)

export const dirNodes = (
  entries: readonly DirEntry[],
  parent: string,
  skip: readonly string[],
): TreeNode[] => {
  const dirs: TreeNode[] = []
  const files: TreeNode[] = []
  for (const entry of entries) {
    if (entry.isLink) continue
    const path = `${parent}/${entry.name}`
    if (entry.kind === 'dir' && !skip.includes(path)) {
      dirs.push({ id: path, label: entry.name, kind: 'dir', path })
    } else if (entry.kind === 'file' && entry.name.endsWith('.md')) {
      files.push({ id: path, label: entry.name, kind: 'file', path })
    }
  }
  return [...dirs.sort(byName), ...files.sort(byName)]
}

export const visibleRows = (
  roots: readonly TreeNode[],
  children: Readonly<Record<string, TreeNode[]>>,
  expanded: ReadonlySet<string>,
): { node: TreeNode; depth: number }[] => {
  const rows: { node: TreeNode; depth: number }[] = []
  const walk = (nodes: readonly TreeNode[], depth: number): void => {
    for (const node of nodes) {
      rows.push({ node, depth })
      if (expanded.has(node.id)) walk(children[node.id] ?? [], depth + 1)
    }
  }
  walk(roots, 0)
  return rows
}

// The Markdown element draws 100000 characters in all, so the note must sit
// inside that count or it is cut off with the rest.
export const clipForReader = (text: string, max: number = DEFAULT_MAX): string => {
  if (text.length <= max) return text
  const note = `\n\n… cut at ${max} characters`
  return `${text.slice(0, max - note.length)}${note}`
}
