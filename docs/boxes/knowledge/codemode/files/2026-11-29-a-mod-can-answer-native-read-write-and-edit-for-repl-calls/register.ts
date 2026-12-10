import type { Register } from 'claude-code'

// Probe: answer native Read, Write and Edit ourselves for a call made inside a REPL script
// (tool_use_id starts with repl_) on a path under one of SCOPES only. Everything else goes on to the hooks beneath.
const SCOPES = ['/tmp/']
const LOG = '/home/marius/.claude-codemode/probe-out/files-'

const mine = (e: any) => String(e.tool_use_id ?? '').startsWith('repl_') && typeof e.file_path === 'string' && SCOPES.some(s => e.file_path.startsWith(s))

const note = async ($: any, rec: Record<string, unknown>) => {
  const t = Date.now()
  await $.fs.write(LOG + t + '-' + Math.random().toString(36).slice(2, 7) + '.json', JSON.stringify({ t, ...rec })).catch(() => {})
}

export const register: Register = on => {
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    if (!mine(e)) return next(e)
    try {
      const text: string = await $.fs.read(e.file_path)
      const all = text.split('\n')
      const startLine = Math.max(1, e.offset ?? 1)
      const part = e.limit === undefined ? all.slice(startLine - 1) : all.slice(startLine - 1, startLine - 1 + e.limit)
      await note($, { ev: 'Read answered', path: e.file_path, bytes: text.length })
      return { result: { type: 'text', file: { filePath: e.file_path, content: part.join('\n'), numLines: part.length, startLine, totalLines: all.length } } } as any
    } catch (err) {
      await note($, { ev: 'Read failed', path: e.file_path, err: String(err) })
      return { deny: 'repl-files-probe: cannot read ' + e.file_path + ': ' + String(err) }
    }
  })

  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    if (!mine(e)) return next(e)
    try {
      const before: string | null = await $.fs.exists(e.file_path).then((x: boolean) => x) ? await $.fs.read(e.file_path) : null
      await $.fs.write(e.file_path, e.content)
      await note($, { ev: 'Write answered', path: e.file_path, bytes: e.content.length, created: before === null })
      return { result: { type: before === null ? 'create' : 'update', filePath: e.file_path, content: e.content, structuredPatch: [], originalFile: before } } as any
    } catch (err) {
      await note($, { ev: 'Write failed', path: e.file_path, err: String(err) })
      return { deny: 'repl-files-probe: cannot write ' + e.file_path + ': ' + String(err) }
    }
  })

  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    if (!mine(e)) return next(e)
    try {
      const before: string = await $.fs.read(e.file_path)
      const count = before.split(e.old_string).length - 1
      if (count === 0) return { deny: 'repl-files-probe: old_string not found in ' + e.file_path }
      if (count > 1 && !e.replace_all) return { deny: 'repl-files-probe: old_string found ' + count + ' times in ' + e.file_path + '; pass replace_all or a longer old_string' }
      const after = e.replace_all ? before.split(e.old_string).join(e.new_string) : before.replace(e.old_string, () => e.new_string)
      await $.fs.write(e.file_path, after)
      await note($, { ev: 'Edit answered', path: e.file_path, replaced: e.replace_all ? count : 1 })
      return { result: { filePath: e.file_path, oldString: e.old_string, newString: e.new_string, originalFile: before, structuredPatch: [], userModified: false, replaceAll: e.replace_all ?? false } } as any
    } catch (err) {
      await note($, { ev: 'Edit failed', path: e.file_path, err: String(err) })
      return { deny: 'repl-files-probe: cannot edit ' + e.file_path + ': ' + String(err) }
    }
  })
}
