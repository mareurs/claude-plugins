// Pure core of the direct-message mod (dm.ts): read the rows of list_sessions, pick the one session a
// post_notice `to` names, and write the text of the native message. No engine, no state.

export type Row = { key: string; you: boolean; harness: string; session: string; name: string; uds?: string }

export const MAX_TITLE = 120
export const MAX_BODY = 4000
// The bridge accepts a fifth more and refuses beyond that with the count to cut: the same bounds here, so
// a message the bridge would refuse is left to the bridge to refuse.
export const slack = (n: number): number => Math.floor(n * 1.2)

const FIELD = /(\w+)=(\S+)/g

// One row per line of list_sessions: `<key>[ (you)] harness=<h> session=<id> name=<n> ... [uds=<path>]`.
export function parseRows(text: string): Row[] {
  const rows: Row[] = []
  for (const line of text.split('\n')) {
    if (!line.includes(' harness=')) continue
    const key = line.trim().split(/\s+/)[0] ?? ''
    const f: Record<string, string> = {}
    for (const m of line.matchAll(FIELD)) f[m[1] as string] = m[2] as string
    if (!key || !f.harness || !f.session) continue
    rows.push({ key, you: line.includes(' (you) '), harness: f.harness, session: f.session, name: f.name ?? '-', uds: f.uds })
  }
  return rows
}

// The one row `to` names: a key, a `<profile>:<id8>` label, a session id, an id prefix of 4 or more characters, or a name. Zero or
// several matches give undefined, and the bridge answers those (it says which).
// The label a notice carries: the profile and the first 8 characters of the session id.
export const labelOf = (r: Row): string => (r.key.split(':')[0] ?? '') + ':' + r.session.slice(0, 8)

export function pickTarget(rows: readonly Row[], to: string): Row | undefined {
  const hit = rows.filter(
    r => r.key === to || labelOf(r) === to || r.session === to || (to.length >= 4 && r.session.startsWith(to)) || (r.name !== '-' && r.name === to),
  )
  return hit.length === 1 ? hit[0] : undefined
}

export type Notice = { title?: unknown; body?: unknown; refs?: unknown }

// The native message: the title, the body, the refs, and the way back when the sender has a socket.
export function dmText(n: Notice, ownUds: string | undefined): string {
  const refs = Array.isArray(n.refs) ? n.refs.map(String).filter(r => r !== '') : []
  const parts = [String(n.title ?? ''), String(n.body ?? '')]
  if (refs.length > 0) parts.push('Refs: ' + refs.join(', '))
  if (ownUds) parts.push('Reply: SendMessage(to="uds:' + ownUds + '")')
  return parts.filter(p => p !== '').join('\n')
}

// A message this mod hands on to the bridge unsent: no target, or a bound the bridge enforces.
export function tooLong(n: Notice): boolean {
  return String(n.title ?? '').length > slack(MAX_TITLE) || String(n.body ?? '').length > slack(MAX_BODY)
}

// The wake plafond of the bridge (mcp-server/src/wake.rs GUARD_MIN_INTERVAL_MS and GUARD_MAX_PER_HOUR), kept
// for the native route, which has none of its own: two agents answering each other would loop. Per target.
export const MIN_GAP_MS = 60_000
export const MAX_PER_HOUR = 10
const HOUR_MS = 3_600_000

// Whether a message to a target may be sent now, given the times of the earlier ones. `times` is the
// history to store: the sends of the last hour, plus this one when it is allowed.
export function wakeAllowed(times: readonly number[], now: number): { ok: boolean; times: number[] } {
  const recent = times.filter(t => now - t < HOUR_MS)
  const last = recent.length > 0 ? Math.max(...recent) : undefined
  if ((last !== undefined && now - last < MIN_GAP_MS) || recent.length >= MAX_PER_HOUR) return { ok: false, times: recent }
  return { ok: true, times: [...recent, now] }
}
