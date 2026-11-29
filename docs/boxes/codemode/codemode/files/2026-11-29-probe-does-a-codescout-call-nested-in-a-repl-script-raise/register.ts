import type { Register } from 'claude-code'

const LOG = '/home/marius/.claude-codemode/probe-toolrender.jsonl'
const lines: string[] = []

const note = async ($: any, rec: Record<string, unknown>) => {
  lines.push(JSON.stringify({ t: Date.now(), ...rec }))
  await $.fs.write(LOG, lines.join('\n') + '\n').catch(() => {})
}

export const register: Register = on => {
  on('tool.call', async ($, e, next) => {
    await note($, { ev: 'tool.call', tool: (e as any).tool, id: (e as any).tool_use_id })
    return next(e)
  })
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const p: any = e.props
    await note($, { ev: 'render.ToolUse', tool: p.tool, id: p.tool_use_id, expanded: p.isExpanded, running: p.isRunning, surface: e.surface })
    return next(e)
  })
}
