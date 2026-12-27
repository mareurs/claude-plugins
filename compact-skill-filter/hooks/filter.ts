// Pure decision logic of the compact skill filter. No engine, no node: imports.

export const ALLOW: readonly string[] = ['plugin:codescout-companion:', 'plugin:buddy:codescout-pika']

export type Decision = { text: null } | undefined

const BLOCK_START = /^### Skill:/

// null: the text holds skill blocks and none has a `Path:` that starts with an ALLOW entry. Every other text comes back unchanged.
// All or nothing: Claude Code stores a rewritten list with empty skill texts, and a new process (resume, fork) restores from those,
// so a list that was only shortened loses its allowed skills at the next compaction.
export function filterInvokedSkills(text: string): string | null {
  const blocks = text.split(/(?=^### Skill:)/m).filter(b => BLOCK_START.test(b))
  const allowed = blocks.some(b => {
    const path = /^Path: (.*)$/m.exec(b)?.[1] ?? ''
    return ALLOW.some(a => path.startsWith(a))
  })
  return blocks.length === 0 || allowed ? text : null
}

export function decide(e: { type: string; text: string }): Decision {
  if (e.type !== 'invoked_skills') return undefined
  return filterInvokedSkills(e.text) === null ? { text: null } : undefined
}
