// Pure decision logic of the compact skill filter. No engine, no node: imports.

export const ALLOW: readonly string[] = ['plugin:codescout-companion:', 'plugin:buddy:codescout-pika']

export type Decision = { text: string | null } | undefined

const BLOCK_START = /^### Skill:/m

// Keeps the header and each skill block whose `Path:` line starts with an ALLOW entry.
// null: blocks existed and none was kept. Unchanged text: no block found.
export function filterInvokedSkills(text: string): string | null {
  const first = text.search(BLOCK_START)
  if (first < 0) return text
  const header = text.slice(0, first)
  const blocks = text.slice(first).split(/(?=^### Skill:)/m)
  const kept = blocks.filter(b => {
    const path = /^Path: (.*)$/m.exec(b)?.[1] ?? ''
    return ALLOW.some(a => path.startsWith(a))
  })
  return kept.length === 0 ? null : header + kept.join('')
}

export function decide(e: { type: string; text: string }): Decision {
  if (e.type !== 'invoked_skills') return undefined
  const out = filterInvokedSkills(e.text)
  return out === e.text ? undefined : { text: out }
}
