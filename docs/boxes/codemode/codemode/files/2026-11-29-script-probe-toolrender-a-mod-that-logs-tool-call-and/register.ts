import type { Register } from 'claude-code'

// No module state: a module variable resets whenever the engine runs a fresh instance.
// Each event is its own file, so no instance overwrites another.
const DIR = '/home/marius/.claude-codemode/probe-out/'
let n = 0

const note = async ($: any, rec: Record<string, unknown>) => {
  const t = Date.now()
  await $.fs.write(DIR + t + '-' + Math.random().toString(36).slice(2, 7) + '.json', JSON.stringify({ t, ...rec })).catch(() => {})
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => { await note($, { ev: 'session.start' }); return next(e) })
  on('tool.call', async ($, e, next) => {
    await note($, { ev: 'tool.call', tool: (e as any).tool, id: (e as any).tool_use_id })
    return next(e)
  })
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const p: any = e.props
    await note($, {
      ev: 'render.ToolUse', tool: p.tool, id: p.tool_use_id, expanded: p.isExpanded, running: p.isRunning,
      err: p.isErrored, intr: p.isInterrupted, out: p.output === undefined ? 'none' : typeof p.output,
      onScreen: p.onScreen === undefined ? 'absent' : JSON.stringify(p.onScreen), surface: e.surface,
    })
    const r: any = await next(e)
    let s = ''
    try { s = JSON.stringify(r) ?? 'undef' } catch { s = 'unserializable' }
    await note($, { ev: 'tree.ToolUse', tool: p.tool, id: p.tool_use_id, running: p.isRunning, out: p.output === undefined ? 'none' : 'set',
      outShape: (() => { try { const o = p.output; return (Array.isArray(o) ? 'array:' : typeof o + ':') + JSON.stringify(o).slice(0, 140) } catch { return 'x' } })(), len: s.length, card: s.includes(String.fromCodePoint(0x25c6)), head: s.slice(0, 160) })
    return r
  })
}
