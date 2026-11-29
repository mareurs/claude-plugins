// mod-probe-b: second mod for the plugin-order probe. One tool.call hook that appends its name to the
// shared order file (beside mod-probe's) and to its own out.json, then passes the call on.
import type { Register } from 'claude-code'

const log: string[] = []

export const register: Register = (on) => {
  on('tool.call', async ($: any, e: any, next: any) => {
    const t = ((globalThis as any).performance?.now?.() ?? Date.now()) + ((globalThis as any).performance?.timeOrigin ?? 0)
    const line = `mod-probe-b ${String(e.tool)} ${e.agentId ? 'subagent' : 'main'} t=${t.toFixed(2)}`
    log.push(line)
    try { await $.fs.write(`${$.plugin.root}/out.json`, JSON.stringify({ log }, null, 1)) } catch { /* noted by the other mod */ }
    try {
      const cwd = await $.session.cwd()
      const f = `${cwd}/scripts/mod-probe/run/order.txt`
      let cur = ''
      try { cur = String(await $.fs.read(f)) } catch { /* new file */ }
      await $.fs.write(f, cur + line + '\n')
    } catch { /* refused: own out.json still holds the list */ }
    return next(e)
  }).catch(($: any, e: any, next: any) => next(e))
}
