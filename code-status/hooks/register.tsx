import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Limit, Snap } from '../types'

const snapAtom = atom({ plugin: 'code-status', key: 'snap' } as const, null)

const LABEL: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: 'spend' }
const BAR = 8

// The width buddy lays its rows out for; the render hook keeps it current.
let columns = 120

// ---- gathering: once per turn, never while drawing -------------------------------------------

// `git status -b --porcelain`: the first line is `## branch...origin/branch [ahead 1, behind 2]`,
// every other line one changed path.
function parseGit(out: string): Pick<Snap, 'branch' | 'ahead' | 'behind' | 'dirty'> {
  const lines = out.split('\n').filter(Boolean)
  const first = lines[0] ?? ''
  const head = first.startsWith('## ') ? first.slice(3) : ''
  const branch = head.replace(/^No commits yet on /, '').split('...')[0]?.split(' ')[0] || undefined
  const ahead = Number(/ahead (\d+)/.exec(head)?.[1] ?? 0)
  const behind = Number(/behind (\d+)/.exec(head)?.[1] ?? 0)
  return { branch, ahead, behind, dirty: Math.max(0, lines.length - 1) }
}

// buddy's own statusline renders the pet, the loaded specialists and the cs:/skills: lines from the
// state its hooks write; it reads the session JSON Claude Code would give a statusLine command.
const RUN_BUDDY =
  'python3 "$(ls -d "$1"/plugins/cache/sdd-misc-plugins/buddy/*/ 2>/dev/null | sort -V | tail -1)scripts/statusline.py"'

// The profile's config dir and the session id: the transcript lives in
// <config dir>/projects/<project>/<session>.jsonl.
async function where($: any): Promise<{ cfg: string; sid: string }> {
  try {
    const transcript = String((await $.session.info()).transcriptPath ?? '')
    const sid = transcript.split('/').pop()?.replace(/\.jsonl$/, '') ?? ''
    const cfg = transcript.includes('/projects/') ? (transcript.split('/projects/')[0] ?? '') : ''
    return { cfg, sid }
  } catch {
    return { cfg: '', sid: '' }
  }
}

// `.claude` is `claude`, `.claude-codemode` is `codemode`: the label the statusline plugin drew.
function profileOf(cfg: string): string | undefined {
  const dir = cfg.split('/').pop() ?? ''
  if (!dir) return undefined
  return dir === '.claude' ? 'claude' : dir.replace(/^\.claude-/, '')
}

async function pet($: any, cwd: string, ctx: number | undefined, cfg: string, sid: string): Promise<string> {
  try {
    const input = JSON.stringify({
      session_id: sid,
      cwd,
      workspace: { current_dir: cwd, project_dir: cwd },
      context_window: { used_percentage: ctx ?? null },
    })
    const r = await $.process.run(['sh', '-c', RUN_BUDDY, 'sh', cfg], {
      cwd,
      env: { COLUMNS: String(columns) },
      stdin: input,
      timeoutMs: 5000,
    })
    return r.exitCode === 0 ? String(r.stdout ?? '').replace(/\s+$/, '') : ''
  } catch {
    return ''
  }
}

async function gather($: any): Promise<Snap> {
  let cwd = ''
  let git: Pick<Snap, 'branch' | 'ahead' | 'behind' | 'dirty'> = { ahead: 0, behind: 0, dirty: 0 }
  try {
    cwd = await $.session.cwd()
    const r = await $.process.run(['git', 'status', '-b', '--porcelain'], { cwd })
    if (r.exitCode === 0) git = parseGit(String(r.stdout ?? ''))
  } catch {}

  const { cfg, sid } = await where($)
  const snap: Snap = { ...git, limits: [], isEstimate: false, pet: '', profile: profileOf(cfg) }
  try {
    snap.model = String(await $.session.model()) || undefined
  } catch {}
  try {
    const { context, rateLimits, cost } = await $.session.usage()
    snap.ctx = context.percent
    snap.limits = rateLimits.map((w: any): Limit => ({ kind: w.kind, pct: w.percentUsed, resetsAt: w.resetsAt }))
    if (cost) {
      snap.usd = cost.usd
      snap.isEstimate = cost.hasUnknownPrice === true
    }
  } catch {}
  snap.pet = await pet($, cwd, snap.ctx, cfg, sid)
  return snap
}

async function refresh($: any): Promise<void> {
  const snap = await gather($)
  await update($, snapAtom, () => snap)
  $.ui.status(undefined) // clears the plain line an earlier version pinned
}

// ---- drawing: one text with SGR, the one prop the engine lets hold escape sequences ------------

const E = '\x1b['
const RESET = `${E}0m`
const DIM = `${E}2m`
const BOLD = `${E}1m`
const color = (code: number, s: string) => `${E}38;5;${code}m${s}${RESET}`
const MODEL_BADGE = `${E}48;5;53m${E}38;5;177m` // the statusline plugin's model badge
const PROFILE_BADGE = `${E}48;5;53m${E}38;5;177m`
const GREEN = 77
const YELLOW = 179
const RED = 167
const CYAN = 80
const ORANGE = 173

const tone = (pct: number) => (pct >= 85 ? RED : pct >= 60 ? YELLOW : GREEN)
const visible = (s: string) => s.replace(/\x1b\[[0-9;]*m/g, '').length

function until(iso: string | undefined, now: number): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((Date.parse(iso) - now) / 60000))
  if (mins >= 2880) return `${Math.round(mins / 1440)}d`
  if (mins >= 60) return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`
  return `${mins}m`
}

type Seg = { key: string; text: string }

function gauge(key: string, label: string, pct: number, tail = ''): Seg {
  const filled = Math.max(0, Math.min(BAR, Math.round((pct / 100) * BAR)))
  const c = tone(pct)
  return {
    key,
    text:
      `${DIM}${label} ${RESET}` +
      color(c, '▰'.repeat(filled)) +
      `${DIM}${'▱'.repeat(BAR - filled)}${RESET}` +
      ` ${BOLD}${color(c, `${Math.round(pct)}%`)}` +
      (tail ? `${DIM} ${tail}${RESET}` : ''),
  }
}

function segments(s: Snap, now: number): Seg[] {
  const out: Seg[] = []
  if (s.model) out.push({ key: 'model', text: `${MODEL_BADGE} ${s.model} ${RESET}` })
  if (s.branch) {
    const marks = `${s.dirty ? ` ✱${s.dirty}` : ''}${s.ahead ? ` ↑${s.ahead}` : ''}${s.behind ? ` ↓${s.behind}` : ''}`
    out.push({
      key: 'git',
      text: `${BOLD}${color(CYAN, `⎇ ${s.branch}`)}${marks ? color(s.dirty ? YELLOW : GREEN, marks) : ''}`,
    })
  }
  if (s.ctx !== undefined) out.push(gauge('ctx', 'ctx', s.ctx))
  for (const w of s.limits) {
    out.push(gauge(w.kind, LABEL[w.kind] ?? w.kind, w.pct, w.kind === 'five_hour' ? `↻${until(w.resetsAt, now)}` : ''))
  }
  if (s.usd !== undefined) out.push({ key: 'cost', text: color(ORANGE, `$${s.usd.toFixed(2)}${s.isEstimate ? '~' : ''}`) })
  if (s.profile) out.push({ key: 'profile', text: `${PROFILE_BADGE} ${s.profile} ${RESET}` })
  return out
}

// Least important segments go first when the row is narrow.
// The model badge is never dropped.
const DROP = ['cost', 'seven_day', 'spend_limit', 'five_hour', 'ctx', 'git', 'profile']
const SEP = `${DIM} │ ${RESET}`

// buddy leaves the right of its first row (the pet's hat) empty: the gauges go there.
function compose(s: Snap, now: number, cols: number, maxRows: number): string {
  const rows = s.pet ? s.pet.split('\n') : ['']
  const first = rows[0] ?? ''
  const room = cols - visible(first) - 3
  let segs = segments(s, now)
  const width = () => segs.reduce((n, x) => n + visible(x.text), 0) + 3 * Math.max(0, segs.length - 1)
  for (const key of DROP) {
    if (width() <= room) break
    segs = segs.filter(x => x.key !== key)
  }
  if (width() > room) segs = []
  rows[0] = segs.length ? `${first}   ${segs.map(x => x.text).join(SEP)}` : first

  // The engine cuts the line at maxRows. A row past it (buddy's skills: line sits under the art) moves
  // to the right of the first art row that has room, else it is dropped.
  while (rows.length > Math.max(1, maxRows)) {
    const extra = (rows.pop() ?? '').trim()
    const at = rows.findIndex((r, i) => i > 0 && visible(r) <= 10)
    if (extra && at > 0) rows[at] = `${rows[at]}${' '.repeat(Math.max(1, 11 - visible(rows[at] ?? '')))}${extra}`
  }
  return rows.join('\n')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await refresh($)
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    try {
      await refresh($)
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    try {
      columns = e.props.columns
      const snap = await read($, snapAtom)
      if (!snap || e.props.isManaged || e.props.maxRows < 1) return next(e)
      const text = compose(snap, await $.clock.now(), e.props.columns, e.props.maxRows)
      return next({ ...e, props: { ...e.props, text } })
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))
}
