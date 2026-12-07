// The box tool: one call finds or lists the entries of the repository boxes (bugs, facts, decisions,
// frictions) and returns a JSON string, so an agent needs no CLI syntax and no markdown parsing.
// Read-only. Design: docs/superpowers/specs/2026-11-30-box-tool-companion-design.md. A hooks module:
// no Node specifiers, no dynamic import, no require (tests/test-companion-mod.sh checks this file too).
//
// Probes (2026-11-30, Claude Code 2.1.332):
// (b) `codescout run_command` with `codescout box bugs list --all --json` (23.9 KB) returns a buffer
//     envelope ("1791 of 23935 bytes shown", output_id @cmd_...), not the whole JSON. `$.mcp.call` of
//     the same tool is the same tool, so it buffers alike. The runner is therefore `$.process.run` with
//     a codescout binary: plain `codescout` on the engine's PATH first (self-bin holds other sessions'
//     experimental builds). Only when that fails to start (a rejected run, exit 127, ENOENT) does the
//     self-bin lookup run once: the newest ~/.cache/codescout/self-bin/*/codescout that is executable
//     (not a dangling link) and answers `--version` with "codescout " (not a test binary), and the
//     call is retried with it. The binary that works is cached; a cached one that later fails to
//     start is dropped and the next call starts again from plain `codescout`. Never a loop.
// (c) `import { registerBoxTool } from './box-tool.ts'` in register.ts: loads: the hooks module compiles and runs
//     with it, `claude plugin test` and `claude plugin validate` pass; no .mjs fallback is needed.
//     A second session.start hook without a matcher is refused, so register.ts's session.start calls
//     startBoxTool($), registerBoxTool(on) adds the tool.run hook, and register.ts adds the brief
//     (briefed) in its agent.spawn hook.
// (a) The name is mcp__codescout-companion__box (tool.register returns the full name; startBoxTool compares it).
// The tool is registered only in Code Mode: the pool holds `REPL` and a codescout tool.
//
// Shape of `codescout box --json` (recon): root view `.collections[]` rows hold key, box, address;
// `find` gives {shown, hits:[{key,status,title,path,line,match}]}; `list` gives {shown,
// entries:[{key,status,title,kind,path,archived,tags}]}; an unknown box gives {shown:false, not_shown}.

// The host names a registered tool mcp__<plugin>__<name>; the hyphen means a script must index `tools` with brackets.
export const TOOL_NAME = 'mcp__codescout-companion__box'

export type BoxInput = { query?: string; box?: string; status?: string; topic?: string; limit?: number }

type Rec = {
  box: string
  key: string
  status: string
  title: string
  kind?: string
  created?: string
  topics?: string[]
  path: string
  line?: number
  match?: string
  lead?: string
}

const POOL_MAX = 200
const READ_MAX = 80
const DEFAULT_LIMIT = 20

let boxRegistered = false
export const isBoxRegistered = (): boolean => boxRegistered

const frontValue = (txt: string, field: string): string | undefined => {
  const m = txt.match(new RegExp('^' + field + ':[ \\t]*(.+?)\\r?$', 'm'))
  return m ? m[1].trim().replace(/^'|'$/g, '') : undefined
}
const frontList = (txt: string, field: string): string[] => {
  const m = txt.match(new RegExp('^' + field + ':[ \\t]*\\r?\\n((?:- .*(?:\\r?\\n|$))+)', 'm'))
  return m
    ? m[1]
        .split(/\r?\n/)
        .filter(Boolean)
        .map(s => s.replace(/^- /, '').trim())
    : []
}
const leadOf = (txt: string): string => {
  const body = txt.replace(/\r\n/g, '\n').replace(/^---[\s\S]*?\n---\n/, '')
  const para =
    body
      .split(/\n\s*\n/)
      .map(s => s.trim())
      .map(s => s.replace(/^#+ .*\n?/, '').replace(/^\*\*Summary:\*\*\s*/, '').trim())
      .filter(s => s && !s.startsWith('**What:**') && !s.startsWith('**Checked by:**') && !s.startsWith('**Why it matters:**'))[0] ?? ''
  return para.replace(/\s+/g, ' ').slice(0, 300)
}
const boxOfPath = (p: string): string | undefined => p.match(/^docs\/boxes\/([^/]+)\//)?.[1]

const failure = (error: string) => JSON.stringify({ total: 0, shown: 0, entries: [], error: error.slice(0, 200) })

let binCache: string | undefined // the binary that worked; 'codescout' or a self-bin path
// The self-bin lookup, a shell script (tests/test-companion-mod.sh runs this very string).
export const FIND_BIN =
  'ls -t "${HOME:-$USERPROFILE}"/.cache/codescout/self-bin/*/codescout 2>/dev/null | while read -r f; do [ -x "$f" ] || continue; case "$("$f" --version 2>/dev/null </dev/null)" in "codescout "*) echo "$f"; break;; esac; done'
let selfBin: string | null | undefined
// The lookup in flight, shared by concurrent calls (parallel tool calls run in one process): a caller
// never sees null because a peer is looking. A call that already looked (ctx.looked) and whose found
// path died does not look again: one lookup per boxSearch call at most.
let lookup: Promise<string | null> | undefined
type Ctx = { looked: boolean }
async function findSelfBin($: any, ctx: Ctx): Promise<string | null> {
  if (selfBin !== undefined) return selfBin
  if (ctx.looked) return null
  ctx.looked = true
  lookup ??= (async () => {
    try {
      const r = await $.process.run(['sh', '-c', FIND_BIN], { timeoutMs: 10000 })
      selfBin = String(r.stdout ?? '').trim().split('\n')[0] || null
    } catch {
      selfBin = null
    }
    lookup = undefined
    return selfBin
  })()
  return lookup
}

// The project root: the paths of `codescout box --json` are relative to it, whatever the session's cwd.
let rootCache: string | undefined
async function projectRoot($: any): Promise<string> {
  if (rootCache) return rootCache
  const cwd = String(await $.session.cwd())
  let root = cwd
  try {
    const r = await $.process.run(['git', 'rev-parse', '--show-toplevel'], { cwd, timeoutMs: 10000 })
    const top = String(r.stdout ?? '').trim()
    if (r.exitCode === 0 && top) root = top
  } catch {
    /* not a git checkout: the session's cwd is the root */
  }
  rootCache = root
  return root
}

async function runBox($: any, args: string[], ctx: Ctx): Promise<any> {
  const root = await projectRoot($)
  const attempt = async (bin: string): Promise<any> => {
    try {
      const got = await $.process.run([bin, 'box', '--project', root, ...args, '--json'], { timeoutMs: 60000 })
      // a stderr text counts only when the call gave no answer: a good JSON on stdout is never thrown away
      const failedToStart = got.exitCode === 127 || ((got.exitCode !== 0 || !String(got.stdout ?? '').trim()) && /failed to start|ENOENT/.test(String(got.stderr ?? '')))
      return failedToStart ? { spawnFailed: true, got } : { got }
    } catch (err) {
      return { spawnFailed: true, got: { exitCode: 127, stdout: '', stderr: String((err as Error)?.message ?? err) } }
    }
  }
  // plain codescout first (a cached self-bin before it); on a spawn failure, the self-bin lookup once.
  const tries: string[] = binCache && binCache !== 'codescout' ? [binCache, 'codescout'] : ['codescout']
  let tried: any
  let used = ''
  for (const bin of tries) {
    used = bin
    tried = await attempt(bin)
    if (!tried.spawnFailed) break
    binCache = undefined
    if (bin === selfBin) selfBin = undefined
  }
  if (tried.spawnFailed) {
    const found = await findSelfBin($, ctx)
    if (found && !tries.includes(found)) {
      used = found
      tried = await attempt(found)
      if (tried.spawnFailed) selfBin = undefined // the path is dead: a later call may look again
    }
  }
  if (!tried.spawnFailed) binCache = used
  const r = tried.got
  let out: any
  try {
    out = JSON.parse(r.stdout)
  } catch {
    throw new Error(String(r.stdout || r.stderr || `codescout box exited ${r.exitCode}`))
  }
  if (out && out.shown === false) throw new Error(String(out.not_shown ?? 'codescout box showed nothing'))
  if (out && out.done === false) throw new Error(String(out.not_done ?? 'codescout box did not run'))
  return out
}

// `box` goes into the key slot of `codescout box`, where a core verb (add, close, ...) acts on the root
// ledger. Only a key, box or address of the root view is passed on. The root view is read once per session.
let rootViewCache: any[] | undefined
async function collectionsOf($: any, ctx: Ctx): Promise<any[]> {
  if (!rootViewCache) rootViewCache = (await runBox($, [], ctx)).collections ?? []
  return rootViewCache!
}
const addressOf = (c: any): string => (typeof c === 'string' ? c : (c.address ?? c.key))

export async function boxSearch($: any, input: BoxInput): Promise<string> {
  const ctx: Ctx = { looked: false }
  try {
    const status = input.status
    // every entry, closed and archived too: each record carries its status (the CLI hides nothing then)
    const all = ['--all']
    const limit = input.limit && input.limit > 0 ? input.limit : DEFAULT_LIMIT
    let recs: Rec[] = []
    const failed: string[] = []
    if (input.box) {
      const cols = await collectionsOf($, ctx)
      const known = input.box.startsWith('-') ? false : cols.some((c: any) => [c?.key, c?.box, c?.address, c].includes(input.box))
      if (!known) return failure(`"${input.box}" is not a box or collection of this repository; call with no box to search all`)
    }
    if (input.query) {
      const out = await runBox($, [...(input.box ? [input.box] : []), 'find', input.query, ...all], ctx)
      recs = (out.hits ?? []).map((h: any) => ({
        box: boxOfPath(String(h.path ?? '')) ?? h.box ?? input.box ?? '',
        key: h.key,
        status: h.status,
        title: h.title,
        path: h.path,
        line: h.line,
        match: String(h.match ?? '').slice(0, 200),
      }))
    } else {
      let keys: string[] = input.box ? [input.box] : []
      if (!keys.length) {
        keys = (await collectionsOf($, ctx)).map(addressOf).filter(Boolean)
      }
      let firstError: string | undefined
      for (const k of keys) {
        try {
          const out = await runBox($, [k, 'list', ...all], ctx)
          // a box key with several collections answers {collections:[{key, entries, ...}]}
          const parts: any[] = Array.isArray(out.collections) ? out.collections : [out]
          for (const en of parts.flatMap((part: any) => part.entries ?? []))
            recs.push({ box: boxOfPath(String(en.path ?? '')) ?? k, key: en.key, status: en.status, title: en.title, kind: en.kind, path: en.path })
        } catch (err) {
          firstError ??= String((err as Error)?.message ?? err)
          failed.push(k)
        }
      }
      if (!recs.length && firstError) return failure(firstError)
    }
    let statusNote: string | undefined
    if (status && status !== 'all') {
      const before = recs
      recs = recs.filter(r => r.status === status)
      if (!recs.length && before.length) statusNote = `no entry has status "${status}"; present: ${[...new Set(before.map(r => r.status).filter(Boolean))].slice(0, 8).join(', ')}`
    }
    const seen = new Set<string>()
    recs = recs.filter(r => (seen.has(r.path) ? false : (seen.add(r.path), true)))

    const root = await projectRoot($)
    // With a topic, every candidate (up to the pool) is read; without one, only the entries shown are.
    const readN = input.topic ? POOL_MAX : Math.min(Math.max(limit, READ_MAX), POOL_MAX)
    const pool = recs.slice(0, readN)
    await Promise.all(
      pool.map(async r => {
        try {
          const path = r.path.startsWith('/') ? r.path : `${root}/${r.path}`
          const txt = (await $.fs.read(path)) as string
          r.created = frontValue(txt, 'created')
          r.topics = [...frontList(txt, 'topics'), ...frontList(txt, 'tags')]
          r.lead = leadOf(txt)
        } catch {
          /* an entry that cannot be read keeps its CLI fields */
        }
      }),
    )
    let unreadable = 0
    for (const r of pool) if (r.lead === undefined) unreadable++
    const kept = input.topic ? pool.filter(r => (r.topics ?? []).includes(input.topic!)) : recs
    const out = kept.slice(0, limit)
    const cut = recs.length > pool.length && (input.topic || limit > pool.length)
    const note = {
      ...(failed.length ? { failed } : {}),
      ...(statusNote ? { note: statusNote } : {}),
      ...(cut ? { cut: `read ${pool.length} of ${recs.length}; ${input.box ? 'narrow with query or status' : 'name a box'}` } : {}),
      ...(pool.length && unreadable === pool.length ? { error: 'entry files unreadable' } : {}),
    }
    return JSON.stringify({ total: kept.length, shown: out.length, entries: out, ...note })
  } catch (err) {
    return failure(String((err as Error)?.message ?? err))
  }
}

// Called by the session.start hook of register.ts: a second session.start hook without a matcher is
// refused by the host, so the registration is a function and not a hook of its own.
export async function startBoxTool($: any): Promise<void> {
  boxRegistered = false
  rootCache = undefined
  binCache = undefined
  selfBin = undefined
  lookup = undefined
  rootViewCache = undefined
  try {
    const pool = (await $.tool.list()) as Array<{ name: string }>
    // Code Mode is the env variable: under Code Mode the pool of tool.list does not name REPL.
    if (!pool.some(t => t.name.startsWith('mcp__codescout__')) || (await $.env.get('CLAUDE_CODE_EXPERIMENTAL_CODE_MODE')) !== '1') return
    const reg = await $.tool.register({
      name: 'box',
      description:
        'Use this for the entries of the repository boxes (bugs, facts, decisions, frictions): one call finds or lists them and returns a JSON string, so JSON.parse it: {total, shown, entries:[{box,key,status,title,kind,created,topics,path,match,lead}], cut?, failed?, note?, error?}. note explains an empty status filter; cut says how many entries were read; failed lists boxes that did not answer; error says why a call found nothing. lead is the first 300 characters of the entry body, so you rarely need to read the file. Arguments: query (a phrase to find in titles and bodies, the words must be adjacent; all boxes unless box is set), box (a box or collection key such as "bugs" or "codemode/codemode"), status (default: every entry, each record carries its status; give a status to keep only that one; total counts every status, so to count one status pass status), topic (keep entries that carry this topic or tag), limit (default 20).',
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'phrase to find in titles and bodies (the words must be adjacent)' },
          box: { type: 'string', description: 'box or collection key; with no query, lists that box' },
          status: { type: 'string', description: 'keep only entries with this status (e.g. open, fixed, done); default: every entry' },
          topic: { type: 'string', description: 'keep entries with this topic or tag' },
          limit: { type: 'integer', description: 'most entries to return (default 20)' },
        },
      },
      isDeferred: false,
    })
    boxRegistered = reg?.tool === TOOL_NAME
  } catch {
    /* no tool: the session goes on without it */
  }
}

// The brief a subagent gets on agent.spawn: name, call shape, result shape, when to use it and when not.
export const BOX_BRIEF =
  `The box tool: in a REPL script call JSON.parse(await tools['${TOOL_NAME}']({query, box, status, topic, limit})); ` +
  'returns {total, shown, entries:[{box,key,status,title,kind,created,topics,path,match,lead}], cut?, failed?, error?, note?}. ' +
  'total counts every status: to count one, pass status (note says why a status gave 0). Use it for entry fields; use grep to count text in files.'

// The prompt with the brief, or as it is when this session has no box tool or the prompt holds it.
// The one agent.spawn hook (register.ts) calls it: the host takes one per event without a matcher.
export function briefed(prompt: string): string {
  return boxRegistered && !prompt.includes(BOX_BRIEF) ? `${prompt}\n\n${BOX_BRIEF}` : prompt
}

export function registerBoxTool(on: any): void {
  boxRegistered = false

  on('tool.run', { tool: TOOL_NAME }, async ($: any, e: any) => {
    return { result: await boxSearch($, e as BoxInput) }
  }).catch(($: any, e: any, next: any) => next(e))
}
