// The model as a person reads it: `claude-sonnet-5-5` is `Sonnet 5.5`, `claude-3-5-sonnet-20241022` is
// `Sonnet 3.5`, a `[1m]` context suffix is `(1M)`. A name it does not know goes back as it came.
const WORD = /^[a-z]+$/

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const version = (major: string, minor: string | undefined) => (minor ? `${major}.${minor}` : major)

export function prettyModel(raw: string): string {
  const id = raw.trim()
  const ctx = /\[([0-9a-z]+)\]$/i.exec(id)?.[1]
  const base = id.replace(/\[[0-9a-z]+\]$/i, '')
  const tail = ctx ? ` (${ctx.toUpperCase()})` : ''

  // claude-sonnet-5-5, claude-sonnet-4-5-20250929, claude-sonnet-4-20250514
  const family = /^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(base)
  if (family) return `${cap(family[1] ?? '')} ${version(family[2] ?? '', family[3])}${tail}`

  // claude-3-5-sonnet-20241022
  const old = /^claude-(\d+)(?:-(\d{1,2}))?-([a-z]+)(?:-\d{8})?$/.exec(base)
  if (old) return `${cap(old[3] ?? '')} ${version(old[1] ?? '', old[2])}${tail}`

  // an alias such as `sonnet`
  if (WORD.test(base)) return `${cap(base)}${tail}`
  return id
}

// Claude Code's effort command reports the chosen level, including any cap or
// environment override. Unknown replies leave the last confirmed value alone.
export function effortInReply(text?: string): string | null | undefined {
  const reply = text?.trim()
  if (!reply || /\b(?:next turn|after this turn)\b/i.test(reply)) return undefined

  const explicit = /^(?:Current effort level:|Set effort level to|Effort level:|Effort level set to)\s+([a-z]+)\b/.exec(reply)
  const capped = /^Effort '[^']+' exceeds the cap[^\n]+; set to '([a-z]+)' instead\b/.exec(reply)
  const env = /^CLAUDE_CODE_EFFORT_LEVEL=([a-z]+) overrides this session\b/.exec(reply)
  const level = explicit?.[1] ?? capped?.[1] ?? env?.[1]
  if (level === 'auto' || level === 'unset') return null
  return level && /^(?:low|medium|high|xhigh|max)$/.test(level) ? level : undefined
}
