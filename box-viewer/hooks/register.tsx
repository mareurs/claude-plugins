import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { TreeNode } from '../types'
import { type Dollar, ioOf, loadChildren, loadDoc, loadRoots } from './load'
import { visibleRows } from './model'

const PANE = 'boxes'

// Change a tag when the fields of a value change: the engine declines what an
// earlier version stored, which outlives a reload. A ref must be literal: the
// engine scans the module for it.
const roots = atom({ plugin: 'box-viewer', key: 'roots' } as const, [], { shape: 'roots-1' })
const children = atom({ plugin: 'box-viewer', key: 'children' } as const, {}, { shape: 'children-1' })
const expanded = atom({ plugin: 'box-viewer', key: 'expanded' } as const, [], { shape: 'expanded-1' })
const error = atom({ plugin: 'box-viewer', key: 'error' } as const, null, { shape: 'error-1' })
const doc = atom({ plugin: 'box-viewer', key: 'doc' } as const, null, { shape: 'doc-1' })

const refresh = async ($: Dollar): Promise<void> => {
  const loaded = await loadRoots(ioOf($))
  await update($, roots, () => loaded.roots)
  await update($, children, () => loaded.children)
  await update($, expanded, () => [])
  await update($, error, () => loaded.error)
}

const press = async ($: Dollar, node: TreeNode): Promise<void> => {
  if (node.kind === 'file') {
    if (node.path === undefined) return
    const path = node.path
    const text = await loadDoc(ioOf($), path)
    await update($, doc, () => ({ path, text }))
    return
  }
  const isOpen = (await read($, expanded)).includes(node.id)
  await update($, expanded, list => (isOpen ? list.filter(id => id !== node.id) : [...list, node.id]))
  if (!isOpen && (await read($, children))[node.id] === undefined) {
    const loaded = await loadChildren(ioOf($), node)
    // A refresh or a collapse while the listing was read: it is out of date.
    if ((await read($, expanded)).includes(node.id)) {
      await update($, children, map => ({ ...map, [node.id]: loaded }))
    }
  }
}

const marker = (node: TreeNode, isOpen: boolean): string =>
  node.kind === 'file' ? '  ' : isOpen ? '▾ ' : '▸ '

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'boxes',
      description: 'Browse the codescout boxes and docs/ in a pane',
    })

    return next(e)
  })

  on('command.run', { command: 'boxes' }, async $ => {
    await refresh($)
    await update($, doc, () => null)
    await $.ui.open({ id: PANE, title: 'Boxes', focus: true })

    return { text: 'Boxes pane opened.' }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Markdown } = $.ui.resolve(e)
    const open = await read($, doc)

    if (open !== null) {
      return (
        <Box flexDirection="column">
          <Box>
            <Button key="back" onPress={() => update($, doc, () => null)}>
              ◂ back
            </Button>
            <Box marginLeft={1}>
              <Text dimColor>{open.path}</Text>
            </Box>
          </Box>
          <Box overflowY="scroll">
            <Markdown text={open.text} />
          </Box>
        </Box>
      )
    }

    const rows = visibleRows(await read($, roots), await read($, children), new Set(await read($, expanded)))
    const failure = await read($, error)
    const openIds = new Set(await read($, expanded))

    return (
      <Box flexDirection="column">
        <Box>
          <Button key="refresh" onPress={() => refresh($)}>
            refresh
          </Button>
          {failure !== null && (
            <Box marginLeft={1}>
              <Text dimColor>{failure}</Text>
            </Box>
          )}
        </Box>
        <Box overflowY="scroll" flexDirection="column">
          {rows.map(({ node, depth }) => (
            <Button key={`row:${node.id}`} dimColor={node.dim === true} onPress={() => press($, node)}>
              {'  '.repeat(depth)}
              {marker(node, openIds.has(node.id))}
              {node.label}
              {node.note !== undefined && <Text dimColor> {node.note}</Text>}
            </Button>
          ))}
        </Box>
      </Box>
    )
  })
}
