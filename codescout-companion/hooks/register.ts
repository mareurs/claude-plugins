import type { Register } from 'claude-code'
// @ts-expect-error TS7016: the cores are plain JavaScript, shared with the command hooks
import { norm, exemptReason } from './core/guard-rules.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { isAbsolute, join, splitGlob } from './core/io.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { editGuards } from './core/edit-guards.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { preToolGuard, sddCleanupCandidate, sddCleanupGuard } from './core/pre-tool.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { exploreInjectInput } from './core/agent-hooks.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { postTool } from './core/post-tool.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { reviewRangeContext } from './core/review-range.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { mcpServerOf, toHookInput, toolResponseOf } from './core/mod-input.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { fileOfReply } from './core/read-reply.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { readAgentRoot, writeAgentRecord } from './core/agent-records.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { detectFacts } from './core/lib-core.mjs'

import { PIN, ROUTING_FILES, blockReadsOffOf, nativeToolsOnOf } from './core/pin.mjs'
// @ts-expect-error TS7016: plain JavaScript
import { modIo, cmdUnsafe, clearTmpState } from './io-mod.mjs'
import { briefed, registerBoxTool, startBoxTool } from './box-tool.ts'

// The companion's mod. Registrations nest in order, the first outermost:
//   1. the redirect (below, to the Monitor refusal): it answers some native calls from codescout
//      without calling `next`, so nothing beneath it sees them;
//   2. the tool guards (after the redirect): one `tool.call` hook per check group, each a core of
//      hooks/core/ run over modIo, the same decision the command hooks make.
//
// The redirect's scope:
//   Read, Grep, Glob - every call the guard would deny (exemptReason of guard-rules.mjs says which
//                      calls it lets through: images, skill payloads, harness output, config dirs)
//   Write, Edit      - only inside claude-plugins/redirect-probe-sandbox/
//   Bash             - every command except a background one (SAFE_BASH below only sets `effect`)
//   Monitor          - a refusal that names the fix, when the pool holds run_command (monitorRefused)
// The mod stands aside, and the next hook (the guard) decides, when:
//   - block_reads is false in .claude/codescout-companion.json (or codescout-routing.json) and the
//     caller is the main agent (a subagent is still redirected, as in the guard);
//   - native_tools is true in the same file, for Read, Write and Edit only (the main agent, a subagent
//     and a REPL script alike): the Phase 1 hook delivers the box on the native call, and the guard
//     beneath lets it through (factsOf passes the key). Grep, Glob and Bash are still answered;
//   - HOME and CLAUDE_CONFIG_DIR cannot be read;
//   - codescout answers with an error.
const SERVER = 'codescout'
// Write and Edit are answered only in this folder, the scope the redirect shipped with: they were measured
// there, and a write elsewhere (outside the project root codescout waits for an approval) is untested
// (docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md). Elsewhere the guard decides.
const SANDBOX_RE = /\/claude-plugins\/redirect-probe-sandbox\//
// A REPL script (tool_use_id repl_<uuid>) reads and writes files through the native tools, and the guard would
// refuse them. Its Read, Write and Edit are answered on any path: Read with the file's own bytes, Write and Edit
// through codescout, and a pending_ack (a folder outside the project root) is acknowledged at once. codescout
// still refuses a protected path (~/.ssh): its error goes on to the guard. The model's own call is not touched.
const isRepl = (e: { tool_use_id?: string }) => String(e.tool_use_id ?? '').startsWith('repl_')

// The project a subagent activated for itself, else null (the main agent, and a subagent that activated none).
async function subagentRoot($: any, e: any): Promise<string | null> {
  if (!e.agentId) return null
  try {
    const input = await toHookInput($, e, 'PreToolUse')
    return await readAgentRoot(input, await callIo($, input.session_id))
  } catch {
    return null
  }
}

// Native Bash runs in the session's folder, not in that project, so such a subagent's call is never passed on.
const rootedBashDeny = (root: string) =>
  `[codescout-redirect] not run: native Bash would leave your project ${root}. Call run_command (\`cd ${root} && …\`; for a long job run it in the foreground with timeout_secs) and answer its @ack_ if it asks.`

// Whether codescout refused: an error reply, or a reply that is an `error` or a `pending_ack` field. The reply is the
// first block (codescout may add a block after it); a word in a later block, or in a file's own text, is not a refusal.
function refused(res: { content: Array<{ type: string; text?: string }>; isError?: boolean }): boolean {
  if (res.isError) return true
  const first = blocksOf(res)[0] ?? ''
  try {
    const out = JSON.parse(first)
    return !!out && typeof out === 'object' && ('error' in out || 'pending_ack' in out)
  } catch {
    return /pending_ack|"error"/.test(first)
  }
}

// Every call the mod makes to codescout for a tool call `e`. `$.mcp.call` skips the mod's own hooks, so no
// record names its agent: a subagent's call carries the argument key the server reads and strips
// (codescout src/tools/session_key.rs PRINCIPAL_ARG_KEY), and runs in that subagent's project.
async function callCs($: any, e: { agentId?: string }, tool: string, args: Record<string, unknown>) {
  return $.mcp.call(SERVER, tool, e.agentId ? { ...args, 'dev.codescout.mcp/agentId': `${await $.session.id()}/${e.agentId}` } : args)
}

// The codescout call; for a script, the pending_ack it answers with is acknowledged: the call again, with the ack as path.
async function callAcked($: any, e: any, tool: string, args: Record<string, unknown>, ack: boolean) {
  const res = await callCs($, e, tool, args)
  const id = ack ? (blocksOf(res)[0] ?? '').match(/"pending_ack"\s*:\s*"(@ack_[0-9a-f]+)"/)?.[1] : undefined
  return id ? await callCs($, e, tool, { path: id }) : res
}

// The file's own bytes, for a script: the whole text, or the lines of offset and limit.
async function readRaw($: any, e: { file_path: string; offset?: number; limit?: number }) {
  let text: string
  try {
    text = await $.fs.read(e.file_path)
  } catch {
    return { deny: `File does not exist or cannot be read: ${e.file_path}` }
  }
  const all = (text.endsWith('\n') ? text.slice(0, -1) : text).split('\n')
  const ranged = e.offset !== undefined || e.limit !== undefined
  const start = Math.max(1, e.offset ?? 1)
  const part = ranged ? all.slice(start - 1, e.limit === undefined ? undefined : start - 1 + e.limit) : all
  return {
    result: {
      type: 'text',
      file: { filePath: e.file_path, content: ranged ? part.join('\n') : text, numLines: part.length, startLine: start, totalLines: all.length },
    },
  }
}

// The same read through codescout run_command, so codescout logs it: cat for the whole file, sed for a range
// and wc for the total. A reply that is buffered (too long to return inline), a pending_ack or an error is read
// again with readRaw: a script needs every byte. A non-zero exit is a missing or unreadable file.
const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`
async function shellOut($: any, e: any, command: string): Promise<{ exit_code: number; stdout: string } | null> {
  try {
    const res = await callCs($, e, 'run_command', { command, effect: 'read' })
    const out = JSON.parse(blocksOf(res)[0] ?? '')
    if (res.isError || typeof out.exit_code !== 'number' || out.output_id || out.pending_ack) return null
    return { exit_code: out.exit_code, stdout: String(out.stdout ?? '') }
  } catch {
    return null
  }
}
// Claude Code's own words in place of a reply, 120 s into a call or when a message arrives during it: the command still
// runs, and its output comes as a notification. Both forms are in the transcripts of December 2026.
const MOVED = /^MCP tool "[^"]*" (is still running\b[\s\S]*\bmoved|was moved) to the background\b/
// A REPL script's shell call, run for the script itself: the command's own stdout, stderr and exit code, whole, as native
// Bash gives them. codescout run_command cuts a long output into a buffer, and a script that reads `$` as text would go
// on with the head of it. The call does not pass codescout's dangerous-command check: it is the model's own script, in
// the session's folder, as the Read, Write and Edit of a script are answered. A process that cannot start, or is still
// running at the timeout, is an error and is not run again. Null, and run_command answers, where the call is not
// allowed (the engine replays only a Bash call that its rules allow, and says so before it starts one) and on Windows,
// which has no bash.
async function runForScript($: any, e: { command: string; timeout?: number }, cwd?: string) {
  if ((await $.env.get('OS')) === 'Windows_NT') return null
  // The script's shell sees the session id, as the native Bash tool's does (box scratch reads it); `$.process.run` sets none.
  const sid = await $.session.id().catch(() => '')
  let r: any
  try {
    // A script's `$` waits up to ten minutes when it gives no timeout; the call's own timeout wins, up to the same ten.
    r = await $.process.run(['bash', '-c', e.command], {
      timeoutMs: Math.min(e.timeout ?? 600000, 600000),
      ...(cwd ? { cwd } : {}),
      ...(sid ? { env: { CLAUDE_CODE_SESSION_ID: sid } } : {}),
    })
  } catch (err) {
    const msg = String((err as Error)?.message ?? err)
    if (/not allowed/i.test(msg)) return null
    return { deny: `Exit code 1\n[the command did not finish or could not start: ${msg.slice(0, 200)}]` }
  }
  const cut = r.isStdoutTruncated ? '\n[output cut at 4194304 bytes]' : ''
  const stdout = String(r.stdout ?? '') + cut
  const stderr = String(r.stderr ?? '')
  if (r.exitCode !== 0) return { deny: `Exit code ${r.exitCode}\n${stdout}${stderr}` }
  return { result: { stdout, stderr, interrupted: false } }
}
// The whole text of a buffered run_command reply, read from the buffer in pages. A page is "N lines", a blank line, the
// lines, then (when more follow) "[K of N lines shown]" and "Next: read_file(..., start_line=X ...)". Null (so the caller
// keeps the cut note) when a read fails, a page cuts inside a line, or the output needs more than `maxPages` pages.
async function pageBuffer($: any, e: any, id: string, maxPages = 60): Promise<string | null> {
  const parts: string[] = []
  let start = 1
  for (let n = 0; n < maxPages; n++) {
    const res = await callCs($, e, 'read_file', { path: id, start_line: start, end_line: start + 1999 })
    if (res.isError) return null
    const page = blocksOf(res)[0] ?? ''
    const head = page.match(/^(\d+) lines?\n\n/)
    if (!head) return null
    const body = page.slice(head[0].length)
    const foot = body.match(/\n {2}\[(\d+) of \d+ lines shown\]\n {2}Next: read_file\("[^"]+", start_line=(\d+), end_line=\d+\)\s*$/)
    const text = foot ? body.slice(0, foot.index) : body
    if (text.includes('[truncated: this line is wider than the inline budget]')) return null
    parts.push(text)
    if (!foot) return parts.join('\n') + '\n'
    const next = Number(foot[2])
    if (!(next > start)) return null
    start = next
  }
  return null
}

async function readViaShell($: any, e: { file_path: string; offset?: number; limit?: number }) {
  const ranged = e.offset !== undefined || e.limit !== undefined
  const start = Math.max(1, e.offset ?? 1)
  const end = e.limit === undefined ? '$' : String(start + e.limit - 1)
  const path = sq(e.file_path)
  const got = await shellOut($, e, ranged ? `sed -n '${start},${end}p' -- ${path}` : `cat -- ${path}`)
  if (!got) return readRaw($, e)
  if (got.exit_code !== 0) return { deny: `File does not exist or cannot be read: ${e.file_path}` }
  const lines = (got.stdout.endsWith('\n') ? got.stdout.slice(0, -1) : got.stdout).split('\n')
  const numLines = got.stdout === '' ? 0 : lines.length
  const total = ranged ? Number((await shellOut($, e, `wc -l < ${path}`))?.stdout.trim()) : numLines
  return {
    result: {
      type: 'text',
      file: {
        filePath: e.file_path,
        content: ranged ? lines.join('\n') : got.stdout,
        numLines,
        startLine: start,
        totalLines: Number.isFinite(total) ? total : start + numLines - 1,
      },
    },
  }
}
// One simple read-only command: no chaining, redirection, pipes or substitution. Sets `effect: 'read'`.
const SAFE_BASH = /^(ls|pwd|echo|date|wc|git (status|log|diff|branch))(\s[^;&|<>`$\n]*)?$/

type Env = { home: string; configDir: string }

// codescout may add a block after its reply (a guide, on the first call of a session): the first block
// is the reply, and every block is what the agent would see.
const blocksOf = (res: { content: Array<{ type: string; text?: string }> }) =>
  res.content.map(b => (b.type === 'text' ? (b.text ?? '') : ''))
const textOf = (res: { content: Array<{ type: string; text?: string }> }) => blocksOf(res).join('\n')

// The codescout call as the agent would write it, with a long string value clipped.
const clip = (s: string) => (s.length > 80 ? `${s.slice(0, 80)}…(${s.length} chars)` : s)
function fmtCall(tool: string, args: Record<string, unknown>): string {
  const parts = Object.entries(args).map(
    ([k, v]) => `${k}=${typeof v === 'string' ? JSON.stringify(clip(v)) : JSON.stringify(v)}`,
  )
  return `${tool}(${parts.join(', ')})`
}

// What the agent reads about a redirected call: the real call, and the rule.
const note = (native: string, call: string) =>
  `[codescout-redirect] native ${native} ran as codescout ${call}. Call it directly: ${native} is not used here.`

// Read once per session and kept: the home is HOME, else USERPROFILE (as the guard reads it), and
// configDir is CLAUDE_CONFIG_DIR ('' when unset). `$.env.get` starts no process; a read that finds no
// home is asked again on the next call. `register` clears it, so a reload (and each test) starts clean.
let env: Env | undefined

async function getEnv($: any): Promise<Env | null> {
  if (env) return env
  try {
    const home = (await $.env.get('HOME')) || (await $.env.get('USERPROFILE'))
    if (typeof home === 'string' && home) env = { home: norm(home), configDir: String((await $.env.get('CLAUDE_CONFIG_DIR')) || '') }
  } catch {
    /* stays undefined: the mod does not redirect */
  }
  return env ?? null
}

// The text of the FIRST routing config file of `cwd` that can be read (the guard's rule), else null.
async function firstRoutingText($: any, cwd: string): Promise<string | null> {
  for (const f of ROUTING_FILES) {
    try {
      return await $.fs.read(`${cwd}/.claude/${f}`)
    } catch {
      continue
    }
  }
  return null
}

// The guard's rule (`blockReadsOffOf`): the FIRST config file that exists decides; `false` or "false" opts out.
async function blockReadsOff($: any, cwd: string): Promise<boolean> {
  const text = await firstRoutingText($, cwd)
  return text === null ? false : blockReadsOffOf(text)
}

// The guard's rule (`nativeToolsOnOf`): the FIRST config file that exists decides; `true` or "true" is on.
// No file, or any error, is off.
async function nativeToolsOn($: any, cwd: string): Promise<boolean> {
  try {
    const text = await firstRoutingText($, cwd)
    return text === null ? false : nativeToolsOnOf(text)
  } catch {
    return false
  }
}

// The folder a call works in, resolved as `toHookInput` resolves `input.cwd` (the guard's folder): a
// subagent's own folder (a worktree-isolated one differs from the session's) when `$.agent.list()` names
// it, else the session's. The handlers read native_tools from this one folder so they agree with the
// guard's `factsOf`.
async function callCwd($: any, e: { agentId?: string }): Promise<string> {
  if (typeof e.agentId === 'string' && e.agentId) {
    try {
      const info = (await $.agent.list()).find((a: { id: string }) => a.id === e.agentId)
      if (info && typeof info.cwd === 'string' && info.cwd) return info.cwd
    } catch {
      // the session's folder
    }
  }
  return String(await $.session.cwd())
}

// The folder of a subagent that works outside the session's (its own worktree) and activated no project (`root`), else
// undefined. The native tool would run there, codescout in the session's project. Claude Code drops a leading `cd` into
// that folder from the command before a hook sees it, so the command does not say. The redirect names the folder in the
// call itself (a `cd`, a path), not as `workspace`: that makes a codescout project of any folder it names.
// `$.session.cwd()` is the subagent's own folder inside its call (measured on 2.1.358), so `root()` names the session's.
async function otherFolder($: any, e: { agentId?: string }, root: string | null): Promise<string | undefined> {
  if (root || !e.agentId) return undefined
  const cwd = await callCwd($, e)
  return cwd === String(await $.session.root()) ? undefined : cwd
}

// The path of a Grep or Glob of such a subagent: its folder, or the relative path in it.
async function pathOf($: any, e: { agentId?: string; path?: string }): Promise<string | undefined> {
  if (e.path && (isAbsolute(e.path) || e.path.startsWith('~'))) return e.path
  const folder = await otherFolder($, e, await subagentRoot($, e))
  return folder ? (e.path ? join(folder, e.path) : folder) : e.path || undefined
}

// The environment when the mod may answer this call, else null.
async function gate($: any, e: { agentId?: string }): Promise<Env | null> {
  const got = await getEnv($)
  if (!got) return null
  if (!e.agentId && (await blockReadsOff($, await $.session.cwd()))) return null
  return got
}

// The native tools whose description points at the codescout tool that replaces them:
// [the codescout tool's name, the call as the agent writes it].
const DESCRIBE: Record<string, [string, string]> = {
  Bash: ['run_command', 'run_command(command=...)'],
  Read: ['read_file', 'read_file(path=...)'],
  Grep: ['grep', 'grep(pattern=...)'],
  Glob: ['tree', 'tree(glob=...)'],
  Edit: ['edit_file', 'edit_file(path, old_string, new_string)'],
  Write: ['create_file', 'create_file(path, content)'],
}

// The advice for one native tool's description, or null when it would be wrong or unsafe to give:
// the pool has no such codescout tool, block_reads is false, or the pool cannot be read.
async function describeAdvice($: any, tool: string): Promise<string | null> {
  const entry = DESCRIBE[tool]
  if (!entry) return null
  const [name, call] = entry
  try {
    // native_tools: the native Read, Edit and Write stay the tool to use, so no pointer away from them.
    // A description is the session's, not an agent's: `callCwd` with no agent is the session's folder.
    if ((tool === 'Read' || tool === 'Edit' || tool === 'Write') && (await nativeToolsOn($, await callCwd($, {})))) return null
    const pool: Array<{ name: string }> = await $.tool.list()
    if (!pool.some(t => t.name === `mcp__codescout__${name}`)) return null
    if (await blockReadsOff($, await $.session.cwd())) return null
  } catch {
    return null
  }
  return (
    `IN THIS PROJECT call the codescout tool ${call} instead of this one. ` +
    `If it is not in your tool list, load it with ToolSearch (query "select:mcp__codescout__${name}"). ` +
    `This native tool is only a fallback.\n\n`
  )
}

// The codescout tools whose schema goes in the prompt list: `PIN` in `core/pin.mjs`, with the measurement.

// May the schemas be placed in the prompt list? Not when block_reads is false, and not when that
// cannot be read: placing them changes every request of the session.
async function pinAllowed($: any): Promise<boolean> {
  try {
    return !(await blockReadsOff($, await $.session.cwd()))
  } catch {
    return false
  }
}

// May Monitor be refused? Its refusal points at run_command(run_in_background=true), so only when the
// pool holds that tool, and, as in `gate`, block_reads false opts the main agent out (a subagent is
// still refused). Never throws: a pool or a directory that cannot be read lets the call go on.
async function monitorRefused($: any, e: { agentId?: string }): Promise<boolean> {
  try {
    const pool: Array<{ name: string }> = await $.tool.list()
    if (!pool.some(t => t.name === 'mcp__codescout__run_command')) return false
    if (!e.agentId && (await blockReadsOff($, await $.session.cwd()))) return false
    return true
  } catch {
    return false
  }
}

// ---- Fail open --------------------------------------------------------------------------------
// Measured under `claude plugin test` (Claude Code 2.1.332): a `tool.call` hook that throws is skipped
// together with the hooks of this plugin beneath it, with a `.catch` or without. The declaration says
// a `.catch` (`Caught`) runs the hooks beneath once when `next` was not called. Both are handled by
// catching in the hook body: each hook hands the call on itself (`catch { return next(e) }`), and the
// hooks beneath it (the other guard groups) still run. Inside a `try`, `next` is only returned, never
// awaited, and an `await next` stands outside it: the result or the rejection of `next` never reaches a
// `catch` that would call it again, so the tool never runs twice. The `.catch` of each hook stays as
// the last net.

// ---- The tool guards: helpers -------------------------------------------------------------------
// A guard hook turns the `tool.call` envelope into the classic hook input, runs one core over modIo
// and maps its answer: `deny` ends the call without `next`; `updatedInput` goes on as
// `next({ ...e, ...updatedInput })`; `context` is added to the result's `context` after the call
// (kept whole from `next`, so a hook beneath keeps its own).

type HookInput = {
  hook_event_name: string
  tool_name: string
  tool_input: Record<string, unknown>
  session_id: string
  cwd: string
  permission_mode: string
  agent_id?: string
  agent_type?: string
  tool_response?: unknown
  mcp_server?: { name: string }
}
type Facts = { HAS_CODESCOUT: string; BLOCK_READS: string; NATIVE_TOOLS?: string; TOOLS_LISTED?: string }
type Decision = { deny?: string; context?: string; updatedInput?: Record<string, unknown> }
type Core = (input: HookInput, io: any, facts: () => Promise<Facts>) => Promise<Decision>

// modIo, with the session variable the CLI sets for a command hook answered from the session at
// call time (modIo's snapshot reads the environment once).
async function callIo($: any, sessionId: string): Promise<any> {
  const io = await modIo($)
  return { ...io, env: (name: string) => (name === 'CLAUDE_CODE_SESSION_ID' ? sessionId : io.env(name)) }
}

// detectFacts for the mod, computed at most once per hook and only when a core asks: codescout is
// present when the tool pool holds one of its tools; block_reads is read from the project config.
function factsOf($: any, cwd: string, io: any): () => Promise<Facts> {
  let memo: Promise<Facts> | undefined
  return () =>
    (memo ??= (async () => {
      const pool: Array<{ name: string }> = await $.tool.list()
      if (!pool.some(t => String(t.name).startsWith('mcp__codescout__'))) return { HAS_CODESCOUT: 'false', BLOCK_READS: 'true', NATIVE_TOOLS: 'false' }
      const d = await detectFacts(cwd, io)
      return { HAS_CODESCOUT: 'true', BLOCK_READS: d.BLOCK_READS, NATIVE_TOOLS: d.NATIVE_TOOLS, TOOLS_LISTED: 'true' }
    })())
}

// The result with one more context text: a deny stays as it is (it ends the call).
function withContext(r: any, text: string | undefined): any {
  if (!text || !r || r.deny) return r
  return { ...r, context: [...(r.context ?? []), text] }
}

// One pre-call guard: decide, then refuse, rewrite or pass, and add the context to the answer.
async function guard($: any, e: any, next: (e: any) => Promise<any>, core: Core): Promise<any> {
  let d: Decision
  try {
    const input = await toHookInput($, e, 'PreToolUse')
    const io = await callIo($, input.session_id)
    d = await core(input, io, factsOf($, input.cwd, io))
  } catch {
    return next(e)
  }
  if (d.deny) return { deny: d.deny }
  const r = await next(d.updatedInput ? { ...e, ...d.updatedInput } : e)
  return withContext(r, d.context)
}

// After the call: postTool over the classic PostToolUse input. A verified advice moved out of the
// result replaces the result: a hook's own `{ result }` (no `ref`, no `text`) is what core maps for
// the model (measured 2026-11-28, Claude Code 2.1.332: the model read the replaced blocks). Never throws.
async function afterTool(input: HookInput, io: any, facts: () => Promise<Facts>, r: any): Promise<any> {
  try {
    // A PostToolUse hook runs for a call that succeeded.
    if (!r || r.deny || r.isError) return r
    const server = mcpServerOf(input.tool_name)
    const post: HookInput = { ...input, tool_response: toolResponseOf(r, server !== null) }
    if (server !== null) post.mcp_server = { name: server }
    const out: { context?: string; updatedToolOutput?: unknown } = await postTool(post, io, facts)
    if (out.updatedToolOutput !== undefined) {
      return { result: out.updatedToolOutput, context: [...(r.context ?? []), ...(out.context ? [out.context] : [])] }
    }
    return withContext(r, out.context)
  } catch {
    return r
  }
}

// ---- Alive marker ---------------------------------------------------------------------------------
// The UserPromptSubmit command hook (wake-missed-jobs.mjs) warns when this file is missing: the mod did
// not load, so the tool guards are off. <CLAUDE_PLUGIN_DATA>/mod-alive/<session id>; the command hook
// gets the same CLAUDE_PLUGIN_DATA (measured, Claude Code 2.1.332). Written at session.start and at every
// prompt.submit, since a /clear starts a new session id with no session.start. A prompt.submit hook runs
// before the UserPromptSubmit command hooks (they run beneath it), so the marker is there in time.
const SAFE_SESSION = /^[A-Za-z0-9_-]+$/
async function markAlive($: any): Promise<void> {
  try {
    const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
    const sid = String(await $.session.id())
    if (typeof data !== 'string' || !data || !SAFE_SESSION.test(sid)) return
    await $.fs.write(`${data}/mod-alive/${sid}`, '1')
  } catch {
    /* no marker: the command hook says the mod did not load */
  }
}

// The markers of past sessions (<sid> and the command hook's <sid>.warned) stay on disk for the command
// hook to read. At session.start the ones older than 7 days are removed; Windows batches at most 50 to
// stay below cmd.exe's command-line limit. Failure is ignored: a marker left behind is only a small file.
const ALIVE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000
const ALIVE_WINDOWS_SWEEP_LIMIT = 50
async function sweepAlive($: any): Promise<void> {
  try {
    const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
    if (typeof data !== 'string' || !data) return
    const dir = `${data}/mod-alive`
    const now = Date.now()
    const entries: Array<{ name: string; kind: string; mtimeMs: number }> = await $.fs.list(dir)
    const expired = entries
      .filter(f => f.kind === 'file' && f.mtimeMs > 0 && now - f.mtimeMs > ALIVE_MAX_AGE_MS)
      .sort((a, b) => a.mtimeMs - b.mtimeMs)
      .map(f => `${dir}/${f.name}`)
    if (!expired.length) return
    if ((await $.session.info()).platform === 'windows') {
      const paths = expired
        .map(p => p.replace(/\//g, '\\'))
        .filter(p => !cmdUnsafe(p))
        .slice(0, ALIVE_WINDOWS_SWEEP_LIMIT)
      if (paths.length) await $.process.run(['cmd', '/c', 'del', '/q', ...paths])
    } else {
      await $.process.run(['rm', '-f', '--', ...expired])
    }
  } catch {
    /* the markers stay until the next session.start */
  }
}

const registerSddCleanupGuard: Register = on => {
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    if (!sddCleanupCandidate(e.command)) return next(e)
    return guard($, e, next, sddCleanupGuard)
  }).catch(($, e, next) => next(e))
}

export const register: Register = on => {
  env = undefined
  clearTmpState()

  on('session.start', async ($, e, next) => {
    await markAlive($)
    await sweepAlive($)
    await startBoxTool($)
    return next(e)
  }).catch(($, e, next) => next(e))
  on('prompt.submit', async ($, e, next) => {
    await markAlive($)
    return next(e)
  }).catch(($, e, next) => next(e))

  registerBoxTool(on)

  // ---- Read -> codescout read_file ------------------------------------
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    try {
      if (await nativeToolsOn($, await callCwd($, e))) return next(e)
      const g = await gate($, e)
      if (g && isRepl(e) && !exemptReason('Read', norm(e.file_path), g)) return (await readViaShell($, e)) as any
      if (!g || exemptReason('Read', norm(e.file_path), g)) return next(e)
      const args: Record<string, unknown> = { path: e.file_path }
      if (e.offset !== undefined) args.offset = e.offset
      // codescout answers an offset alone with 50 lines and does not say that more follow; the native Read goes on for 2000.
      const limit = e.limit ?? (e.offset === undefined ? undefined : 2000)
      if (limit !== undefined) args.limit = limit

      const res = await callCs($, e, 'read_file', args)
      if (res.isError) {
        return next(e)
      }
      // Only the first block is the file; a block after it (a guide) is for the agent's context, not the file.
      const [first, ...extra] = blocksOf(res)
      const raw = first ?? ''
      const start = e.offset ?? 1
      const file = fileOfReply(raw, e.file_path, start)
      if (!file) {
        // The native Read may still answer (a type of file that codescout does not read); where it may not, codescout says why.
        const native: any = await next(e)
        const context = [...(native?.context ?? []), ...extra.filter(b => b !== '')]
        return { ...native, ...(native?.deny ? { deny: raw } : {}), ...(context.length ? { context } : {}) }
      }
      const { notes, ...text } = file
      return {
        result: {
          type: 'text',
          file: { filePath: e.file_path, startLine: start, ...text },
        },
        context: [
          note('Read', fmtCall('read_file', args)) +
            ` An "@file_*" buffer reads only through read_file(path="@file_*", start_line, end_line).` +
            ` Use symbols(path) for an overview, symbols(name, include_body=true) for one body.`,
          ...notes,
          ...extra.filter(b => b !== ''),
        ],
      }
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => {
    return next(e)
  })

  // ---- Grep -> codescout grep -----------------------------------------
  on('tool.call', { tool: 'Grep' }, async ($, e, next) => {
    try {
      const a = e as unknown as Record<string, any>
      const g = await gate($, e)
      if (!g || exemptReason('Grep', norm(a.path || ''), g)) return next(e)
      const ctx = Math.max(a['-C'] ?? 0, a.context ?? 0, a['-A'] ?? 0, a['-B'] ?? 0)
      const args: Record<string, unknown> = { pattern: a.pattern }
      const path = await pathOf($, a)
      if (path) args.path = path
      if (a.glob) args.glob = a.glob
      if (a['-i']) args.ignore_case = true
      if (ctx) args.context_lines = Math.min(ctx, 20)
      if (a.head_limit) args.limit = a.head_limit
      if (a.output_mode === 'files_with_matches' || a.output_mode === 'count') args.mode = 'files'

      const res = await callCs($, e, 'grep', args)
      if (res.isError) {
        return next(e)
      }
      const text = textOf(res)
      // files mode lists `<count>  <path>` per file; the native result carries them as `filenames`
      const listed = a.output_mode === 'files_with_matches'
      const filenames = listed ? text.split('\n').flatMap(l => l.match(/^\s*\d+\s{2}(\S.*)$/)?.[1] ?? []) : []
      return {
        result: {
          mode: listed ? 'files_with_matches' : 'content',
          numFiles: filenames.length,
          filenames,
          content: text,
          numLines: text.split('\n').length,
        },
        context: [
          note('Grep', fmtCall('grep', args)) +
            ` For callers use references(symbol, path); for a concept use search_by_description(query).`,
        ],
      } as never
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => {
    return next(e)
  })

  // ---- Glob -> codescout tree(glob) -----------------------------------
  on('tool.call', { tool: 'Glob' }, async ($, e, next) => {
    try {
      const a = e as unknown as Record<string, any>
      const g = await gate($, e)
      if (!g || exemptReason('Glob', norm(a.pattern || ''), g)) return next(e)
      const { path, glob } = splitGlob(a.pattern, await pathOf($, a))
      const args: Record<string, unknown> = { glob }
      if (path) args.path = path

      const res = await callCs($, e, 'tree', args)
      if (res.isError) {
        return next(e)
      }
      const text = textOf(res)
      const filenames = text
        .split('\n')
        .map(l => l.trim())
        .filter(l => l && !/^\d+ (files?|matches|entries)/.test(l) && !l.startsWith('['))
      return {
        result: {
          durationMs: 0,
          numFiles: filenames.length,
          filenames,
          truncated: false,
        },
        context: [note('Glob', fmtCall('tree', args)) + ` For a symbol use symbols(name=...).`],
      } as never
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => {
    return next(e)
  })

  // ---- Write -> codescout create_file (sandbox only) -------------------
  on('tool.call', { tool: 'Write' }, async ($, e, next) => {
    try {
      if (await nativeToolsOn($, await callCwd($, e))) return next(e)
      const g = await gate($, e)
      if (!g || !(SANDBOX_RE.test(e.file_path) || isRepl(e))) return next(e)
      let original: string | null = null
      try {
        original = await $.fs.read(e.file_path)
      } catch {
        original = null
      }
      const args: Record<string, unknown> = { path: e.file_path, content: e.content }
      if (original !== null) {
        args.overwrite = true
        args.force = true
      }
      const res = await callAcked($, e, 'create_file', args, isRepl(e))
      const text = textOf(res)
      if (refused(res)) {
        // A script gets codescout's own reason (a protected path, a failed write); the model's call goes to the guard.
        return isRepl(e) ? { deny: `[codescout-redirect] codescout ${fmtCall('create_file', args)} failed: ${text.slice(0, 400)}` } : next(e)
      }
      return {
        result: {
          type: original === null ? 'create' : 'update',
          filePath: e.file_path,
          content: e.content,
          structuredPatch: [],
          originalFile: original,
          userModified: false,
        },
        context: [`${note('Write', fmtCall('create_file', args))} Reply: ${text.slice(0, 200)}`],
      }
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => {
    return next(e)
  })

  // ---- Edit -> codescout edit_file (sandbox only) ----------------------
  on('tool.call', { tool: 'Edit' }, async ($, e, next) => {
    try {
      if (await nativeToolsOn($, await callCwd($, e))) return next(e)
      const g = await gate($, e)
      if (!g || !(SANDBOX_RE.test(e.file_path) || isRepl(e))) return next(e)
      let original: string
      try {
        original = await $.fs.read(e.file_path)
      } catch {
        return next(e)
      }
      const args: Record<string, unknown> = {
        path: e.file_path,
        old_string: e.old_string,
        new_string: e.new_string,
        replace_all: !!e.replace_all,
      }
      const res = await callAcked($, e, 'edit_file', args, isRepl(e))
      const text = textOf(res)
      if (refused(res)) {
        // A script gets codescout's own reason (an ambiguous or missing match); the model's call goes to the guard.
        return isRepl(e) ? { deny: `[codescout-redirect] codescout ${fmtCall('edit_file', args)} failed: ${text.slice(0, 400)}` } : next(e)
      }
      const idx = original.indexOf(e.old_string)
      const oldStart = idx < 0 ? 1 : original.slice(0, idx).split('\n').length
      const oldLines = e.old_string.split('\n')
      const newLines = e.new_string.split('\n')
      return {
        result: {
          filePath: e.file_path,
          oldString: e.old_string,
          newString: e.new_string,
          originalFile: original,
          structuredPatch: [
            {
              oldStart,
              oldLines: oldLines.length,
              newStart: oldStart,
              newLines: newLines.length,
              lines: [...oldLines.map(l => '-' + l), ...newLines.map(l => '+' + l)],
            },
          ],
          userModified: false,
          replaceAll: !!e.replace_all,
        },
        context: [`${note('Edit', fmtCall('edit_file', args))} Reply: ${text.slice(0, 200)}`],
      }
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => {
    return next(e)
  })

  // Archive checks must run before Bash can execute through the redirect.
  registerSddCleanupGuard(on)

  // ---- Bash -> codescout run_command (every command; SAFE_BASH only picks `effect`) --------
  // A REPL script's call (tool_use_id repl_<uuid>) is run for the script, with its whole output (runForScript).
  // A subagent with its own project gets a deny wherever another caller's call is passed on.
  // A call that was sent may have run, so its failure is answered here: the guard would say that it was not run.
  // Whether run_command is there is asked before the call: asked after a failure, a server that died with the
  // command running would read as never called, and the native call would run the command again.
  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const root = await subagentRoot($, e)
    let command = e.command
    // The guard's text repeats the command, so it gets the one that names the subagent's folder.
    const pass = async () => (root ? { deny: rootedBashDeny(root) } : next(command === e.command ? e : { ...e, command }))
    const script = String((e as { tool_use_id?: string }).tool_use_id ?? '').startsWith('repl_')
    const answer = (code: number, text: string) => ({ deny: script ? `Exit code ${code}\n${text}` : `[codescout-redirect] ${text}` })
    let sent = ''
    const unknown = (why: string) =>
      answer(1, `codescout ${sent} failed after it was sent (${why}). The outcome is unknown: the command may have run. Check its effect before you run it again.`)
    try {
      if (!(await gate($, e))) return pass()
      const folder = await otherFolder($, e, root)
      // runForScript does not know a project: a rooted subagent's script goes through run_command.
      if (!root && script && !e.run_in_background) {
        const own = await runForScript($, e, folder)
        if (own) return own
      }
      // With no run_command in the pool nothing is sent. A pool that cannot be read does not stop the call.
      const pool: Array<{ name: string }> | null = await $.tool.list().catch(() => null)
      if (pool && !pool.some(t => t.name === 'mcp__codescout__run_command')) return pass()
      // An @ack_ handle is the whole command or none.
      if (folder && !/^\s*@ack_/.test(e.command)) command = `cd ${/^[\w@%+=:,./-]+$/.test(folder) ? folder : sq(folder)} || exit 1; ${e.command}`
      if (e.run_in_background) return pass()
      const args: Record<string, unknown> = {
        command,
        timeout_secs: Math.ceil((e.timeout ?? 120000) / 1000),
        effect: SAFE_BASH.test(e.command.trim()) ? 'read' : 'write',
      }
      sent = fmtCall('run_command', args)
      const res = await callCs($, e, 'run_command', args)
      const text = textOf(res)
      let out: Record<string, any> | null
      try {
        out = JSON.parse(blocksOf(res)[0] ?? '')
      } catch {
        out = null
      }
      // A timeout reply has no exit_code, and the command ran. The guard beneath would say that it was not run.
      if (out?.timed_out === true) {
        return answer(124, `codescout ${sent} timed out: the command ran and may have changed files. Check before you run it again.\n${text}`)
      }
      // Claude Code answers a call whose server died with isError and does not throw. codescout refuses before the run
      // with isError false, so with isError the command may have run.
      if (res.isError) return unknown(text.slice(0, 400))
      // This error arises after the spawn. A refusal before it names another error and goes on to the guard.
      if (typeof out?.error === 'string' && out.error.startsWith('command execution error')) {
        return unknown(out.error)
      }
      // Moved there by Claude Code, or an acknowledged command that was stored as a background job.
      if (out ? /^@bg_/.test(out.output_id ?? '') && out.exit_code === undefined : MOVED.test(text)) {
        // A script would read the notice as the command's output, so it gets an error; the model gets the notice.
        if (script) return answer(124, text)
        return {
          result: { stdout: text, stderr: '', interrupted: false },
          context: [`${note('Bash', sent)} The command still runs: do not start it again.`],
        }
      }
      // The field, not the text: stdout is the command's own output, and a file that mentions pending_ack is not an ack request.
      const ended = typeof out?.exit_code === 'number'
      if (out?.pending_ack || (!ended && out?.error !== undefined)) return pass()
      // Neither a refusal nor an end: the command may have run.
      if (!out || !ended) return unknown(`a reply with no exit code: ${text.slice(0, 200)}`)
      const stdout = String(out.stdout ?? '')
      const stderr = String(out.stderr ?? '')
      const call = fmtCall('run_command', args)
      // A REPL script's call (tool_use_id repl_<uuid>) reads `$` as text: it gets the command's own stdout.
      const nested = String((e as { tool_use_id?: string }).tool_use_id ?? '').startsWith('repl_')
      // A script's `$` reads a long output as text, and the text is the whole of it or an error: a buffered reply is the
      // second, so the script cannot go on with a cut text as if it were complete. The model's own call keeps the reply.
      // A buffered reply is read to the end, page by page, so a script gets the whole output as native Bash gives it.
      if (nested && out.output_id) {
        const whole = await pageBuffer($, e, out.output_id)
        if (whole !== null) {
          return out.exit_code === 0
            ? { result: { stdout: whole, stderr, interrupted: false } }
            : { deny: `Exit code ${out.exit_code}\n${whole}${stderr}` }
        }
      }
      if (out.exit_code !== 0 || (nested && out.output_id)) {
        // Native Bash reports a non-zero exit as an error result, "Exit code N" and then the output. A script's
        // `$` reads that shape; the model's own call keeps the redirect's prefix and the call it ran.
        const code = out.exit_code !== 0 ? out.exit_code : 1
        return {
          deny: nested
            ? `Exit code ${code}\n${stdout}${stderr}` +
              (out.output_id
                ? `\n[output cut: the text above is the start of it (a line wider than the inline budget, or an output past 60 pages), the full output is buffered as ${out.output_id}. Redirect to a file and read it (await $\`COMMAND > /tmp/out.txt\`, then file('/tmp/out.txt').text()), page the buffer with tools.mcp__codescout__read_file({path: '${out.output_id}', start_line: 1, end_line: 1500}), or filter it with tools.mcp__codescout__run_command({command: 'grep PAT ${out.output_id}'})]`
                : '')
            : `[codescout-redirect] codescout ${call} exited ${out.exit_code}\n${stdout}${stderr}`,
        }
      }
      // This answer never reaches the hook that follows a call, so the one check of it that reads a Bash command runs here.
      let range: string | null = null
      try {
        if (e.command.includes('review-package')) {
          const session_id = String(await $.session.id())
          const input = { tool_name: 'Bash', tool_input: { command: e.command }, tool_response: { stdout }, session_id, cwd: String(await $.session.cwd()) }
          range = await reviewRangeContext(input, await callIo($, session_id))
        }
      } catch {
        // no advisory
      }
      // stdout carries codescout's own reply, so the agent sees what run_command returns.
      // A buffered reply stays whole for the model's own call: its stdout is the head, and the model needs the output_id.
      return {
        result: { stdout: nested ? stdout : text, stderr: '', interrupted: false },
        context: [
          note('Bash', call) +
            (out.output_id
              ? ` Long output is buffered as ${out.output_id}: query it with run_command(command="grep PATTERN ${out.output_id}") or "tail -20 ${out.output_id}".`
              : ` Its output is buffered (@cmd_*) and queryable.`),
          ...(range ? [range] : []),
        ],
      }
    } catch (err) {
      return sent ? unknown(err instanceof Error ? err.message : String(err)) : pass()
    }
  }).catch(async ($, e, next) => {
    const root = await subagentRoot($, e)
    return root ? { deny: rootedBashDeny(root) } : next(e)
  })

  // ---- tool.describe -> the native description points at the codescout tool -------
  // The model reads this when it first sees the tool, so it picks the codescout tool and never tries
  // the native one. Measured 2026-11-24 (Haiku, n=3 per arm): without it Bash was the first choice
  // 3 times of 3; with the advice in front, ToolSearch for run_command 3 times of 3.
  for (const tool of Object.keys(DESCRIBE)) {
    on('tool.describe', { tool }, async ($, e, next) => {
      const r = await next(e)
      try {
        const advice = await describeAdvice($, tool)
        // Idempotent: compares the first sentence of the advice (up to " instead of this one") with the start of the
        // description; one that already starts with it is left as it is.
        return advice && !r.description.startsWith(advice.slice(0, advice.indexOf(' instead of this one'))) ? { ...r, description: advice + r.description } : r
      } catch {
        return r
      }
    }).catch(($, e, next) => next(e))
  }

  // ---- tool.describe -> the codescout tools sit in the prompt list ---------------
  // Behind ToolSearch the model pays a turn to load a tool, and a subagent does not load it at all.
  for (const name of PIN) {
    on('tool.describe', { tool: `mcp__codescout__${name}` }, async ($, e, next) => {
      const r = await next(e)
      return (await pinAllowed($)) ? { ...r, isDeferred: false } : r
    }).catch(($, e, next) => next(e))
  }

  // ---- Monitor -> a refusal that names the fix -------------------------
  // Only where run_command can take its place (monitorRefused); otherwise the call goes on.
  on('tool.call', { tool: 'Monitor' }, async ($, e, next) => {
    if (!(await monitorRefused($, e))) return next(e)
    return {
      deny:
        'Monitor is not used here. For a long job call ' +
        'run_command(command, run_in_background=true), then end your turn: ' +
        'the codescout-companion hook wakes the session when the job ends. ' +
        'Do not poll. In a subagent, where no wake arrives, run the command ' +
        'in the foreground with timeout_secs.',
    }
  }).catch(($, e, next) => next(e))

  // ======== The tool guards, beneath the redirect ===================================================
  // One hook per check group, matched as the PreToolUse and PostToolUse entries of hooks.json are. A
  // tool in two groups (Edit, Write) runs both, nested: a deny of either ends the call, and when
  // neither denies, the outer hook adds its context to the inner one's. A group that fails hands the
  // call on to the next.

  // ---- Native Grep, Glob, Read, Bash, Edit, Write: the routing guard, git worktree and door guards.
  // Outside the edit group: a native Edit or Write it refuses never reaches the edit group, whose
  // dirty check records each path once per session (a refused call would use up its advice).
  on('tool.call', { tool: /^(Grep|Glob|Read|Bash|Edit|Write)$/ }, async ($, e, next) =>
    guard($, e, next, preToolGuard),
  ).catch(($, e, next) => next(e))

  // ---- Edit, Write, codescout tools: worktree write guard, constitution, dirty check, principal stamp
  on('tool.call', { tool: /^(Edit|Write|mcp__codescout__.*)$/ }, async ($, e, next) =>
    guard($, e, next, editGuards),
  ).catch(($, e, next) => next(e))

  // ---- Agent: the foreign-project bootstrap on the spawn
  // The call's input stays as written: auto mode reviews it before this mod runs, and refuses a call
  // whose input a hook then changes. The bootstrap therefore goes on the prompt the agent starts with.
  on('agent.spawn', async ($, e, next) => {
    if ((e as { resume?: unknown }).resume) return next(e) // a resumed run keeps the prompt it has
    let prompt = e.prompt
    try {
      const sid = String(await $.session.id())
      const cwd = String(await $.session.cwd())
      const io = await callIo($, sid)
      const tool_input = { prompt: e.prompt, subagent_type: e.subagentType }
      const input = { hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input, session_id: sid, cwd }
      prompt = (await exploreInjectInput(input, io, factsOf($, cwd, io)))?.prompt ?? prompt
    } catch {
      // no bootstrap; the box brief below still applies
    }
    prompt = briefed(prompt)
    return next(prompt === e.prompt ? e : { ...e, prompt })
  }).catch(($, e, next) => next(e))

  // ---- After the call (the PostToolUse entries): zero-hint, worktree activation, activate-project,
  // liveness, verified-advice relocation, what rests on the file of a native Read, Edit or Write
  // (`codescout box at`), and a review package that holds commits of other sessions. A call the redirect answers never calls `next`, so it never reaches this hook.
  // The input is read before the call: EnterWorktree moves the
  // session's working directory, and its hook reads the directory it left.
  on(
    'tool.call',
    {
      tool: /^(Bash|Read|Edit|Write|EnterWorktree|mcp__.*__workspace|mcp__.*__(symbols|run_command|read_file|create_file|grep|semantic_search|search_by_description|edit_code|edit_file|tree|references|symbol_at|workspace|memory)|mcp__codescout__.*)$/,
    },
    async ($, e, next) => {
      let input: HookInput
      let io: any
      try {
        input = await toHookInput($, e, 'PostToolUse')
        io = await callIo($, input.session_id)
      } catch {
        return next(e)
      }
      const r = await next(e)
      return afterTool(input, io, factsOf($, input.cwd, io), r)
    },
  ).catch(($, e, next) => next(e))

  // ---- A subagent's codescout call: tell the server which agent makes it ---------
  // The record is keyed by the tool use id the server receives, and the input is not touched. Registered
  // last, so it sits beneath the guards and a call they refuse leaves no record. A failed write passes the
  // call on: the server then serves it as the main agent's.
  on('tool.call', { tool: /^mcp__codescout__/ }, async ($, e, next) => {
    const { agentId, tool_use_id } = e as { agentId?: string; tool_use_id?: string }
    if (agentId && tool_use_id) {
      try {
        await writeAgentRecord(
          {
            exists: (p: string) => $.fs.exists(p),
            write: (p: string, t: string) => $.fs.write(p, t),
            rename: (a: string, b: string) => $.fs.rename(a, b),
          },
          {
            xdgStateHome: await $.env.get('XDG_STATE_HOME'),
            home: (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')),
          },
          'agent_calls',
          tool_use_id,
          `${await $.session.id()}/${agentId}`,
        )
      } catch {
        // no record
      }
    }
    return next(e)
  }).catch(($, e, next) => next(e))
}
