// tests/lib/hook-coverage.mjs <codex-hooks.json> <register.ts>   check; prints one problem per line
// tests/lib/hook-coverage.mjs --self-test <codex-hooks.json> <register.ts>   prove the check can fail
//
// Every PreToolUse/PostToolUse command hook of the hooks file is bound to ONE group of register.ts
// (HOOK_GROUP below). The check requires that every tool name the hook's matcher matches is matched
// by the tool matcher of that group. The redirect groups (Read, Grep, ...) and Monitor never count:
// they do not run the guards.
//
// A group id comes from the code: a registration that calls `guard($, e, next, <fn>)` has the id <fn>;
// the registration whose handler builds the 'PostToolUse' input has the id `post`; the 'agent.spawn'
// handler that calls exploreInjectInput has the id `spawn` and stands for the Agent tool.
// wake-on-job-end stays a command hook beside the mod and is exempt by exact name.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const HOOK_GROUP = {
  'pre-tool-guard.mjs': 'preToolGuard',
  'pre-edit-guards.mjs': 'editGuards',
  'explore-inject.mjs': 'spawn',
  'suspicious-zero-hint.mjs': 'post',
  'worktree-activate.mjs': 'post',
  'cs-activate-project.mjs': 'post',
  'cs-post-tool.mjs': 'post',
}
const EXEMPT = new Set(['wake-on-job-end.mjs'])
// What the mod must cover although the Codex file does not register it: Codex has no such tool.
const MOD_ONLY = { PostToolUse: [{ matcher: 'EnterWorktree', hooks: [{ command: 'worktree-activate.mjs' }] }] }
// Tool names that the Claude Code mod never sees, so register.ts owes no group for them: VS Code spells
// a codescout tool `codescout-<tool>`, and Codex has `collaborationspawn_agent` for `Agent`.
const OTHER_HOST_NAME = /^(codescout-|collaborationspawn_agent$)/

// Real tool names, tried against every matcher besides the samples expanded from it.
const REAL = [
  'Read', 'Grep', 'Glob', 'Bash', 'Edit', 'Write', 'Agent', 'Monitor', 'EnterWorktree',
  ...['symbols', 'read_file', 'create_file', 'grep', 'semantic_search', 'search_by_description', 'edit_code', 'edit_file', 'tree', 'references',
    'call_graph', 'symbol_at', 'workspace', 'doc', 'memory', 'index', 'onboarding', 'librarian', 'run_command'].map(n => `mcp__codescout__${n}`),
  'mcp__other__workspace', 'mcp__other__symbols', 'mcp__other__librarian', 'mcp__other__zzz',
]

function groupsOf(source) {
  const src = source.replace(/^\s*\/\/.*$/gm, '')
  const re = /on\(\s*'tool\.call',\s*\{\s*tool:\s*(\/(?:\\.|[^/\\])+\/|'[^']*')/g
  const heads = [...src.matchAll(re)]
  const spawn = /on\('agent\.spawn'[\s\S]*?\bexploreInjectInput\(/.test(src) ? [{ id: 'spawn', rx: /^Agent$/ }] : []
  return spawn.concat(heads.map((m, i) => {
    const span = src.slice(m.index, i + 1 < heads.length ? heads[i + 1].index : src.length)
    const lit = m[1]
    const rx = lit[0] === "'" ? new RegExp(`^${lit.slice(1, -1).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) : new RegExp(lit.slice(1, -1))
    const call = span.match(/\bguard\(\s*\$\s*,\s*e\s*,\s*next\s*,\s*(\w+)\s*\)/)
    const id = span.includes("'PostToolUse'") ? 'post' : call ? call[1] : null
    return { id, rx }
  }))
}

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

export function check(hooksFile, src) {
  const hooks = hooksFile.hooks ?? {}
  const groups = groupsOf(src)
  const problems = []
  if (groups.length === 0) return ['register.ts has no tool.call registration']
  for (const event of ['PreToolUse', 'PostToolUse']) {
    for (const entry of [...(hooks[event] ?? []), ...(MOD_ONLY[event] ?? [])]) {
      const matcher = entry.matcher ?? ''
      for (const h of entry.hooks ?? []) {
        const script = (h.command ?? '').replace(/^.*\//, '')
        if (EXEMPT.has(script)) continue
        const id = HOOK_GROUP[script]
        if (!id) {
          problems.push(`${event} "${matcher}": ${script} is bound to no register.ts group: add it to HOOK_GROUP in tests/lib/hook-coverage.mjs`)
          continue
        }
        if ((id === 'post') !== (event === 'PostToolUse')) {
          problems.push(`${event} "${matcher}": ${script} is bound to group ${id}, which belongs to the other event`)
          continue
        }
        const own = groups.filter(g => g.id === id)
        if (own.length === 0) {
          problems.push(`${script} (${event} "${matcher}"): register.ts has no ${id} group`)
          continue
        }
        const names = matcher === '' ? ['(any tool)'] : [...new Set([...expand(matcher), ...REAL.filter(n => new RegExp(`^(${matcher})$`).test(n))])]
        for (const name of names) {
          if (matcher !== '' && !new RegExp(`^(${matcher})$`).test(name)) continue
          if (OTHER_HOST_NAME.test(name)) continue
          if (!own.some(g => g.rx.test(name))) problems.push(`${script} (${event} "${matcher}"): ${name} is not matched by the ${id} group of register.ts`)
        }
      }
    }
  }
  return problems
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const selfTest = process.argv[2] === '--self-test'
  const [hooksPath, registerPath] = process.argv.slice(selfTest ? 3 : 2)
  const hooksFile = JSON.parse(readFileSync(hooksPath, 'utf8'))
  const src = readFileSync(registerPath, 'utf8')
  if (!selfTest) {
    for (const p of check(hooksFile, src)) console.log(p)
  } else {
    // Each case must produce a problem on the mutated input; the real input must produce none.
    const cases = []
    const mut = (name, f) => cases.push([name, () => check(hooksFile, f(src))])
    const once = (s, a, b) => {
      if (!s.includes(a)) throw new Error(`self-test anchor missing in register.ts: ${a}`)
      return s.replace(a, b)
    }
    mut('A: Glob dropped from the pre-tool-guard group', s => once(s, 'tool: /^(Grep|Glob|Read|Bash|Edit|Write)$/', 'tool: /^(Grep|Read|Bash|Edit|Write)$/'))
    mut('B: the pre-tool-guard group deleted', s => once(s, 'guard($, e, next, preToolGuard)', 'next(e)'))
    mut('C: Edit|Write dropped from the edit-guards group', s => once(s, 'tool: /^(Edit|Write|mcp__codescout__.*)$/', 'tool: /^(mcp__codescout__.*)$/'))
    mut('D: the spawn handler stops calling exploreInjectInput', s => once(s, 'await exploreInjectInput(', 'await noInject('))
    mut('D2: the exploreInjectInput call commented out', s => s.replace(/^.*await exploreInjectInput\(.*$/m, '// $&'))
    mut('E: the post group stops building PostToolUse input', s => once(s, "toHookInput($, e, 'PostToolUse')", "toHookInput($, e, 'PostTool')"))
    mut('F: the post group loses Bash', s => once(s, 'tool: /^(Bash|Read|Edit|Write|EnterWorktree|', 'tool: /^(Read|Edit|Write|EnterWorktree|'))
    mut('G: the post group loses EnterWorktree', s => once(s, 'tool: /^(Bash|Read|Edit|Write|EnterWorktree|', 'tool: /^(Bash|Read|Edit|Write|'))
    const hookWith = (event, matcher, script) => ({ hooks: { [event]: [{ matcher, hooks: [{ type: 'command', command: `node \${CLAUDE_PLUGIN_ROOT}/hooks/${script}` }] }] } })
    const extra = [
      ['a tool no group names (NoSuchTool)', hookWith('PreToolUse', 'NoSuchTool', 'pre-tool-guard.mjs')],
      ['a hook script missing from the table', hookWith('PreToolUse', 'Bash', 'brand-new-hook.mjs')],
      ['a group bound to a different script does not cover (Agent matcher on pre-tool-guard)', hookWith('PreToolUse', 'Agent', 'pre-tool-guard.mjs')],
      ['a redirect group does not cover (Monitor on pre-tool-guard)', hookWith('PreToolUse', 'Monitor', 'pre-tool-guard.mjs')],
      ['a Pre script on PostToolUse', hookWith('PostToolUse', 'Agent', 'explore-inject.mjs')],
    ]
    for (const [name, h] of extra) cases.push([name, () => check(h, src)])
    let bad = 0
    for (const [name, run] of cases) {
      let n
      try {
        n = run().length
      } catch (e) {
        console.log(`SELF-TEST ERROR ${name}: ${e.message}`)
        bad++
        continue
      }
      if (n === 0) {
        console.log(`SELF-TEST FAIL ${name}: the check reported nothing`)
        bad++
      }
    }
    const real = check(hooksFile, src)
    if (real.length) {
      console.log(`SELF-TEST FAIL the real file reports problems: ${real[0]}`)
      bad++
    }
    process.exit(bad ? 1 : 0)
  }
}
