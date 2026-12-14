import type { Hook } from 'claude-code'

import type { TreeNode } from '../types'
import {
  boxNodes,
  clipForReader,
  dirNodes,
  entryNode,
  parseEntry,
  type BoxesView,
  type DirEntry,
} from './model'

export type Dollar = Parameters<Hook<'session.start'>>[0]

// The three engine calls the loaders need. A loader takes an `Io`, so a test
// passes a plain object and `register.tsx` passes `ioOf($)`.
export type Io = {
  run: (argv: readonly string[]) => Promise<{ exitCode: number; stdout: string; stderr: string }>
  list: (path: string) => Promise<DirEntry[]>
  read: (path: string) => Promise<string>
}

export function ioOf($: Dollar): Io {
  return {
    run: argv => $.process.run(argv),
    list: path => $.fs.list(path),
    read: async path => {
      const text = await $.fs.read(path)
      return typeof text === 'string' ? text : ''
    },
  }
}

export type LoadedRoots = {
  roots: TreeNode[]
  children: Record<string, TreeNode[]>
  error: string | null
}

const DOCS: TreeNode = { id: 'docs', label: 'docs', kind: 'dir', path: 'docs' }
const SKIP = ['docs/boxes']

const failed = (detail: string): LoadedRoots => ({
  roots: [DOCS],
  children: {},
  error: `codescout box --json failed: ${detail}`,
})

const isBoxesView = (value: unknown): value is BoxesView => {
  const view = value as Partial<BoxesView> | null
  return Array.isArray(view?.boxes) && Array.isArray(view?.collections)
}

const message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

export const loadRoots = async (io: Io): Promise<LoadedRoots> => {
  try {
    const run = await io.run(['codescout', 'box', '--json'])
    if (run.exitCode !== 0) {
      const line = run.stderr.split('\n').find(one => one.trim() !== '')
      return failed(line?.trim() ?? `exit ${run.exitCode}`)
    }
    const view: unknown = JSON.parse(run.stdout)
    if (!isBoxesView(view)) return failed('unexpected output')
    const { roots, children } = boxNodes(view)
    return { roots: [...roots, DOCS], children, error: null }
  } catch (error) {
    return failed(message(error))
  }
}

const entryOrder = (a: TreeNode, b: TreeNode): number => {
  if (a.label === 'readme') return -1
  if (b.label === 'readme') return 1
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0
}

const collectionEntries = async (io: Io, dir: string): Promise<TreeNode[]> => {
  const names = (await io.list(dir))
    .filter(one => one.kind === 'file' && !one.isLink && one.name.endsWith('.md'))
    .map(one => one.name)
  const nodes = await Promise.all(
    names.map(async name => {
      const path = `${dir}/${name}`
      try {
        return entryNode(path, await io.read(path))
      } catch {
        return null
      }
    }),
  )
  return nodes.filter((node): node is TreeNode => node !== null).sort(entryOrder)
}

export const loadChildren = async (io: Io, node: TreeNode): Promise<TreeNode[]> => {
  if (node.path === undefined) return []
  try {
    if (node.kind === 'collection') return await collectionEntries(io, node.path)
    if (node.kind === 'dir') return dirNodes(await io.list(node.path), node.path, SKIP)
  } catch {
    return []
  }
  return []
}

const fileName = (path: string): string => path.slice(path.lastIndexOf('/') + 1)

export const loadDoc = async (io: Io, path: string): Promise<string> => {
  const { title, status, body } = parseEntry(await io.read(path))
  const heading = /^#\s/.test(body.trimStart()) ? '' : `# ${title ?? fileName(path)}\n\n`
  const state = status === null ? '' : `status: ${status}\n\n`
  return clipForReader(`${heading}${state}${body}`)
}
