// tests/lib/hook-coverage.mjs <codex-hooks.json> <register.ts>
// Prints one line per PreToolUse/PostToolUse command hook of the hooks file whose matcher names a tool
// that no `tool.call` registration of register.ts covers. Prints nothing when every hook is covered.
// A hook whose command is wake-on-job-end stays a command hook beside the mod and is exempt.
//
// Pre hooks are covered by the tool.call registrations that are not the post group; Post hooks by the
// post group, the registration whose handler builds the PostToolUse input.
import { readFileSync } from 'node:fs'

const [hooksPath, registerPath] = process.argv.slice(2)
const hooks = JSON.parse(readFileSync(hooksPath, 'utf8')).hooks ?? {}
const src = readFileSync(registerPath, 'utf8')

// ---- register.ts: the tool.call registrations and the tool matcher each one carries.
const re = /on\(\s*'tool\.call',\s*\{\s*tool:\s*(\/(?:\\.|[^/\\])+\/|'[^']*')/g
const heads = [...src.matchAll(re)]
const groups = heads.map((m, i) => {
  const end = i + 1 < heads.length ? heads[i + 1].index : src.length
  const lit = m[1]
  const rx = lit[0] === "'" ? new RegExp(`^${lit.slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) : new RegExp(lit.slice(1, -1))
  return { lit, rx, post: src.slice(m.index, end).includes("'PostToolUse'") }
})
if (groups.length === 0) {
  console.log('register.ts has no tool.call registration')
  process.exit(0)
}

// ---- hooks file: sample concrete tool names out of a matcher (alternation, groups, `.*`).
function alternatives(s) {
  const out = []
  let depth = 0
  let cur = ''
  for (const c of s) {
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === '|' && depth === 0) {
      out.push(cur)
      cur = ''
    } else cur += c
  }
  out.push(cur)
  return out
}
function expand(s) {
  const alts = alternatives(s)
  if (alts.length > 1) return alts.flatMap(expand)
  const g = s.match(/^(.*?)\(([^()]*)\)(.*)$/)
  if (g) return alternatives(g[2]).flatMap(a => expand(g[1] + a + g[3]))
  return [s.replace(/\.\*/g, 'x')]
}

for (const event of ['PreToolUse', 'PostToolUse']) {
  const post = event === 'PostToolUse'
  const cover = groups.filter(g => g.post === post)
  for (const entry of hooks[event] ?? []) {
    const live = (entry.hooks ?? []).filter(h => !/wake-on-job-end/.test(h.command ?? ''))
    if (live.length === 0) continue
    const matcher = entry.matcher ?? ''
    const samples = matcher === '' ? ['(any tool)'] : expand(matcher)
    for (const name of samples) {
      if (matcher !== '' && !new RegExp(`^(${matcher})$`).test(name)) {
        console.log(`${event} ${matcher}: sample ${name} does not match its own matcher`)
        continue
      }
      if (!cover.some(g => g.rx.test(name))) {
        console.log(`${event} matcher "${matcher}" (${live.map(h => h.command.replace(/^.*\//, '')).join(', ')}): ${name} has no ${post ? 'post' : 'tool.call'} registration in register.ts`)
      }
    }
  }
}
