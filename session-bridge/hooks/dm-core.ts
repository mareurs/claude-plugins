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

// The one row `to` names: a key, a session id, an id prefix of 4 or more characters, or a name. Zero or
// several matches give undefined, and the bridge answers those (it says which).
export function pickTarget(rows: readonly Row[], to: string): Row | undefined {
  const hit = rows.filter(
    r => r.key === to || r.session === to || (to.length >= 4 && r.session.startsWith(to)) || (r.name !== '-' && r.name === to),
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
