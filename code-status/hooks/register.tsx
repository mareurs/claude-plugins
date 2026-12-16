import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Buddy, Limit, Snap } from '../types'
import { effectiveWindow, fmtDuration, fmtTokens } from './format'
import { limitsFromCache, needsFetch, type UsageCache } from './limits'
import { effortInReply, prettyModel } from './model'

const snapAtom = atom({ plugin: 'code-status', key: 'snap' } as const, null)
// The main model's most recent request or the level that its effort command confirmed.
const effortAtom = atom({ plugin: 'code-status', key: 'effort' } as const, null)

const LABEL: Record<string, string> = { five_hour: '5h', seven_day: '7d', spend_limit: 'spend' }
const BAR = 5

// ---- gathering: once per turn, never while drawing -------------------------------------------

// `git status -b --porcelain`: the first line is `## branch...origin/branch [ahead 1, behind 2]`,
// every other line one changed path.
function parseGit(out: string): Pick<Snap, 'branch' | 'ahead' | 'behind' | 'dirty'> {
  const lines = out.split('\n').filter(Boolean)
  const first = lines[0] ?? ''
  const head = first.startsWith('## ') ? first.slice(3) : ''
  const branch = head.startsWith('HEAD (no branch)')
    ? 'detached'
    : head.replace(/^No commits yet on /, '').split('...')[0]?.split(' ')[0] || undefined
  const ahead = Number(/ahead (\d+)/.exec(head)?.[1] ?? 0)
  const behind = Number(/behind (\d+)/.exec(head)?.[1] ?? 0)
  return { branch, ahead, behind, dirty: Math.max(0, lines.length - 1) }
}

// What the buddy plugin knows of this session, as its hooks wrote it: the loaded specialists, the
// skill ledger (codescout skills apart) and the reconnaissance badge. The script is buddy's own
// statusline code reused; it prints one JSON object, `{}` when anything fails.
const BUDDY_PY = `
import sys, json, re, time
from pathlib import Path
try:
    root, sid, proj = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    sys.path.insert(0, str(root))
    from scripts import statusline as sl
    from scripts.state import load_state, default_state, session_state_path
    from scripts.skill_ledger import loaded_skills
    state = load_state(session_state_path(proj, sid)) if sid else default_state()
    active = state.get("active_specialists", [])
    spec = ""
    if active:
        try:
            from scripts.specialist_labels import resolve_labels
            pairs = resolve_labels(active, plugin_root=root, project_root=proj)
        except Exception:
            pairs = []
        spec = sl._format_specialists(active, pairs)
    cs, other = sl._partition_skills(loaded_skills(proj, sid))
    badge = re.sub(r"\\x1b\\[[0-9;]*m", "", sl._render_recon_badge(proj, int(time.time()), session_id=sid) or "")
    print(json.dumps({"buddies": spec, "cs": sl._format_skills(cs, label="cs"),
                      "skills": sl._format_skills(other, label="skills"), "recon": badge}, ensure_ascii=False))
except Exception:
    print("{}")
`

const RUN_BUDDY =
  'R=$(ls -d "$1"/plugins/cache/sdd-misc-plugins/buddy/*/ 2>/dev/null | sort -V | tail -1); python3 -c "$2" "${R%/}" "$3" "$4"'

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

async function buddy($: any, cwd: string, cfg: string, sid: string): Promise<Buddy> {
  try {
    const r = await $.process.run(['sh', '-c', RUN_BUDDY, 'sh', cfg, BUDDY_PY, sid, cwd], { cwd, timeoutMs: 5000 })
    if (r.exitCode !== 0) return {}
    const o = JSON.parse(String(r.stdout ?? '{}').trim() || '{}')
    return {
      buddies: o.buddies || undefined,
      cs: o.cs || undefined,
      skills: o.skills || undefined,
      recon: o.recon || undefined,
    }
  } catch {
    return {}
  }
}

// The auto-compact window as the user set it: the environment variable first, then `autoCompactWindow` of
// the project's local settings, the project's settings, the profile's local settings, the profile's settings.
// Empty when none is set. Managed settings are not read.
const COMPACT_PY = `
import os, sys, json
cfg, cwd = sys.argv[1], sys.argv[2]
v = os.environ.get("CLAUDE_CODE_AUTO_COMPACT_WINDOW")
if not v:
    for p in (cwd + "/.claude/settings.local.json", cwd + "/.claude/settings.json", cfg + "/settings.local.json", cfg + "/settings.json"):
        try:
            x = json.load(open(p)).get("autoCompactWindow")
        except Exception:
            continue
        if x is not None:
            v = str(x)
            break
print(v or "")
`

async function compactSetting($: any, cwd: string, cfg: string): Promise<string> {
  try {
    const r = await $.process.run(['python3', '-c', COMPACT_PY, cfg, cwd], { cwd, timeoutMs: 3000 })
    return r.exitCode === 0 ? String(r.stdout ?? '').trim() : ''
  } catch {
    return ''
  }
}

// The usage of the account, fetched with the profile's own access token and written to the cache file in the
// shell bar's format. The token is read inside the script, so it is never in an argument list or in the mod.
// A backoff is written before the request: a slow or killed fetch must not run again on the next turn.
// An expired token is skipped without a backoff: Claude Code renews it on its next request.
const FETCH_PY = `
import os, sys, json, time, urllib.request, urllib.error
cfg = sys.argv[1]
cache = cfg + "/statusline-usage-cache.json"
now = int(time.time())
try:
    cred = json.load(open(cfg + "/.credentials.json"))["claudeAiOauth"]
    token = cred["accessToken"]
    if not token or (cred.get("expiresAt") or 0) / 1000 <= now:
        sys.exit(0)
except Exception:
    sys.exit(0)

def load():
    try:
        return json.load(open(cache))
    except Exception:
        return {}

def save(o):
    tmp = "%s.%d.tmp" % (cache, os.getpid())
    with open(tmp, "w") as f:
        json.dump(o, f)
    os.chmod(tmp, 0o600)
    os.replace(tmp, cache)

old = load()
save({**old, "retry_after": now + 120})
req = urllib.request.Request(
    "https://api.anthropic.com/api/oauth/usage",
    headers={"Authorization": "Bearer " + token, "anthropic-beta": "oauth-2025-04-20"},
)
try:
    body = json.load(urllib.request.urlopen(req, timeout=5))
    save({**body, "fetched_at": now, "stale": False, "retry_after": 0})
except urllib.error.HTTPError as e:
    if e.code in (401, 403, 429):
        wait = e.headers.get("retry-after", "")
        save({**old, "retry_after": now + (int(wait) if wait.isdigit() else 3600)})
    sys.exit(1)
except Exception:
    sys.exit(1)
`

// Runs FETCH_PY for the profile; true when the cache file holds a new reading.
async function fetchUsage($: any, cfg: string): Promise<boolean> {
  try {
    const r = await $.process.run(['python3', '-c', FETCH_PY, cfg], { timeoutMs: 8000 })
    return r.exitCode === 0
  } catch {
    return false
  }
}

// The rate-limit cache of the shell status line, in the profile's folder; nothing when it is absent or not JSON.
async function usageCache($: any, cfg: string): Promise<UsageCache | undefined> {
  if (!cfg) return undefined
  try {
    const r = await $.process.run(['cat', `${cfg}/statusline-usage-cache.json`], { timeoutMs: 2000 })
    return r.exitCode === 0 ? (JSON.parse(String(r.stdout ?? '')) as UsageCache) : undefined
  } catch {
    return undefined
  }
}

// A compaction in `compacted`: the engine reports no tokens for the new window until its next response
// (and may still hold the old ones while the compaction installs), so the size the compaction recorded
// stands in as an estimate, or ctx is left out when it recorded none.
async function gather($: any, compacted?: { tokensAfter?: number }): Promise<Snap> {
  let cwd = ''
  let git: Pick<Snap, 'branch' | 'ahead' | 'behind' | 'dirty'> = { ahead: 0, behind: 0, dirty: 0 }
  try {
    cwd = await $.session.cwd()
    const r = await $.process.run(['git', 'status', '-b', '--porcelain'], { cwd })
    if (r.exitCode === 0) git = parseGit(String(r.stdout ?? ''))
  } catch {}

  const { cfg, sid } = await where($)
  const snap: Snap = { ...git, limits: [], isEstimate: false, buddy: {}, profile: profileOf(cfg) }
  try {
    snap.codeMode = (await $.env.get('CLAUDE_CODE_EXPERIMENTAL_CODE_MODE')) === '1'
  } catch {}
  try {
    snap.model = prettyModel(String(await $.session.model())) || undefined
  } catch {}
  try {
    const { context, rateLimits, cost, startedAt } = await $.session.usage()
    // The engine reports the model's window (1M); compaction counts against the auto-compact window.
    snap.window = effectiveWindow(await compactSetting($, cwd, cfg), context.window)
    snap.tokens = compacted ? compacted.tokensAfter : context.tokens
    snap.ctx = snap.tokens !== undefined && snap.window ? (snap.tokens / snap.window) * 100 : compacted ? undefined : context.percent
    snap.ctxEstimate = compacted !== undefined && snap.tokens !== undefined
    snap.startedAt = startedAt
    snap.limits = rateLimits.map((w: any): Limit => ({ kind: w.kind, pct: w.percentUsed, resetsAt: w.resetsAt }))
    // The engine reports no windows in some profiles: the cache file has them. The shell status line writes
    // it where that runs; where it does not, or has stopped, the mod fetches the usage itself.
    if (snap.limits.length === 0) {
      const now = await $.clock.now()
      let cache = await usageCache($, cfg)
      if (cfg && needsFetch(cache, now) && (await fetchUsage($, cfg))) cache = await usageCache($, cfg)
      snap.limits = limitsFromCache(cache, now)
    }
    if (cost) {
      snap.usd = cost.usd
      snap.isEstimate = cost.hasUnknownPrice === true
    }
  } catch {}
  snap.buddy = await buddy($, cwd, cfg, sid)
  return snap
}

async function refresh($: any, compacted?: { tokensAfter?: number }): Promise<void> {
  const snap = await gather($, compacted)
  await update($, snapAtom, () => snap)
  $.ui.status(undefined) // clears the plain line an earlier version pinned
}

// ---- drawing: one text with SGR, the one prop the engine lets hold escape sequences ------------

const E = '\x1b['
const RESET = `${E}0m`
const DIM = `${E}2m`
const BOLD = `${E}1m`
const color = (code: number, s: string) => `${E}38;5;${code}m${s}${RESET}`
const BADGE = `${E}48;5;53m${E}38;5;177m` // the statusline plugin's model and profile badge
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
  if (mins >= 1440) return `${Math.floor(mins / 1440)}d${Math.floor((mins % 1440) / 60)}h`
  if (mins >= 60) return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`
  return `${mins}m`
}

type Seg = { key: string; text: string }

function gauge(key: string, label: string, pct: number, tail = '', bar = true): Seg {
  const filled = Math.max(0, Math.min(BAR, Math.round((pct / 100) * BAR)))
  const c = tone(pct)
  return {
    key,
    text:
      `${DIM}${label} ${RESET}` +
      (bar ? color(c, '▰'.repeat(filled)) + `${DIM}${'▱'.repeat(BAR - filled)}${RESET} ` : '') +
      `${BOLD}${color(c, `${Math.round(pct)}%`)}` +
      (tail ? `${DIM} ${tail}${RESET}` : ''),
  }
}

// The branch with its marks (`✱` changed paths, `↑` ahead, `↓` behind): it sits beside the recon badge.
function branchLabel(s: Snap): string {
  if (!s.branch) return ''
  const marks = `${s.dirty ? ` ✱${s.dirty}` : ''}${s.ahead ? ` ↑${s.ahead}` : ''}${s.behind ? ` ↓${s.behind}` : ''}`
  return `${BOLD}${color(CYAN, `⎇ ${s.branch}`)}${marks ? color(s.dirty ? YELLOW : GREEN, marks) : ''}`
}

// The first row: model, the gauges, the time the session has run, the profile, the cost last.
function segments(s: Snap, now: number): Seg[] {
  const out: Seg[] = []
  if (s.model) out.push({ key: 'model', text: `${BADGE} ${s.model}${s.effort ? ` (${s.effort})` : ''} ${RESET}` })
  if (s.ctx !== undefined) {
    const used = s.tokens !== undefined && s.window ? `${s.ctxEstimate ? '~' : ''}${fmtTokens(s.tokens)}/${fmtTokens(s.window)}` : ''
    out.push(gauge('ctx', 'ctx', s.ctx, used))
  }
  for (const w of s.limits) {
    const scoped = w.kind.startsWith('seven_day_') // a per-model weekly window: the percentage only
    const reset = !scoped && (w.kind === 'five_hour' || w.kind === 'seven_day') && w.resetsAt
    out.push(gauge(w.kind, w.label ?? LABEL[w.kind] ?? w.kind, w.pct, reset ? `↻${until(w.resetsAt, now)}` : '', !scoped))
  }
  if (s.startedAt !== undefined) out.push({ key: 'time', text: `${DIM}⏱ ${fmtDuration(now - s.startedAt)}${RESET}` })
  if (s.codeMode) out.push({ key: 'mode', text: `${BADGE} code mode ${RESET}` })
  if (s.profile) out.push({ key: 'profile', text: `${BADGE} ${s.profile} ${RESET}` })
  if (s.usd !== undefined) out.push({ key: 'cost', text: color(ORANGE, `$${s.usd.toFixed(2)}${s.isEstimate ? '~' : ''}`) })
  return out
}

// The rows under the first, one for each thing buddy has: `buddies: …`, `cs: …` (the recon badge
// and the branch end it, both being what a codescout session is working on), `skills: …`. A part there
// is none of is left out; the branch alone still gets a row.
function buddyRows(b: Buddy, branch: string): string[] {
  const part = (line: string) => {
    const at = line.indexOf(': ')
    return at < 0 ? line : `${DIM}${line.slice(0, at)}: ${RESET}${line.slice(at + 2)}`
  }
  const recon = b.recon ? `${E}${b.recon.includes('•') ? 95 : 35}m${b.recon}${RESET}` : ''
  const rows: string[] = []
  if (b.buddies) rows.push(`${DIM}buddies: ${RESET}${b.buddies}`)
  const cs = [b.cs ? part(b.cs) : '', recon, branch].filter(Boolean).join(' ')
  if (cs) rows.push(cs)
  if (b.skills) rows.push(part(b.skills))
  return rows
}

// Least important segments go first when the row is narrow. The model badge and the code mode badge are never dropped.
const DROP = ['seven_day', 'spend_limit', 'time', 'five_hour', 'profile', 'ctx']
const SEP = `${DIM} │ ${RESET}`

// While a turn runs a yellow dot leads the first row.
function compose(s: Snap, now: number, cols: number, maxRows: number, isWorking = false): string {
  let segs = segments(s, now)
  const lead = isWorking ? `${color(YELLOW, '●')} ` : ''
  const width = () => segs.reduce((n, x) => n + visible(x.text), 0) + 3 * Math.max(0, segs.length - 1) + visible(lead)
  for (const key of DROP) {
    if (width() <= cols - 2) break
    segs = segs.filter(x => x.key !== key && !(key === 'seven_day' && x.key.startsWith('seven_day_')))
  }
  const rows = [` ${lead}${segs.map(x => x.text).join(SEP)}`]
  for (const row of buddyRows(s.buddy, branchLabel(s)).slice(0, Math.max(0, maxRows - 1))) rows.push(` ${row}`)
  return rows.join('\n')
}

async function rememberEffort($: any, model: string, level: string | null) {
  const previous = await read($, effortAtom)
  const reading = model && level !== null ? { model, level } : null
  if (previous?.model !== reading?.model || previous?.level !== reading?.level) {
    await update($, effortAtom, () => reading)
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      await refresh($)
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.step', async function* ($, e, next) {
    if (e.agentId === undefined) {
      try {
        await rememberEffort($, e.model, e.effort === undefined ? null : String(e.effort))
      } catch {}
    }
    return yield* next(e)
  })

  on('command.run', { command: 'effort' }, async ($, e, next) => {
    const result = await next(e)
    try {
      const level = effortInReply(result.text)
      if (level !== undefined) await rememberEffort($, await $.session.model(), level)
    } catch {}
    return result
  }).catch(($, e, next) => next(e))

  // /compact runs no turn, so no turn.complete follows it; the line is redrawn here. The ahead-of-time
  // `precompute` installs nothing, a subagent's compaction is not the main window, and a skip changed nothing.
  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && e.trigger !== 'precompute' && result.skip === undefined) {
      try {
        await refresh($, { tokensAfter: result.tokensAfter })
      } catch {}
    }
    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    try {
      await refresh($)
    } catch {}
    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    try {
      const snap = await read($, snapAtom)
      if (!snap || e.props.isManaged || e.props.maxRows < 1) return next(e)
      // The model is read live: /model changes it between turns, when no refresh runs.
      let model = snap.model
      let modelId: string | undefined
      try {
        modelId = await $.session.model()
        model = prettyModel(modelId) || model
      } catch {}
      const reading = await read($, effortAtom)
      const effort = reading?.model === modelId ? reading?.level : undefined
      const text = compose({ ...snap, model, effort }, await $.clock.now(), e.props.columns, e.props.maxRows, e.props.isWorking)
      return next({ ...e, props: { ...e.props, text } })
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))
}
