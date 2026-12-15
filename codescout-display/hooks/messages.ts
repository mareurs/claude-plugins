// What another party says to a session, as a card: the same parts as a tool card (a header, a dim meta line, a body,
// `↳` notes). Pure: no engine, no state.
// Three kinds of text reach it (measured 2026-12-15, Claude Code 2.1.347, docs/boxes/runtime/residuals):
//   - a peer message: the text of a `UserMessage` row, `<title>\n<body>\nReply: SendMessage(...)`, with the sender in `from.name`;
//   - a session-bridge notice: hook text that ends with the fixed sentence MARK;
//   - a Stop hook feedback: the `block` string of `classic.Stop`, `[<command>]: <stderr>` plus a plugin tail.
// This repository knows no sender: the sender comes from the text itself.
// Text from another party is untrusted: escape sequences and control characters are removed before it is drawn.

export type Kind = 'message' | 'notice' | 'hook'

export type Message = {
  kind: Kind
  // Who sent it, as the text names it; '' when the text names nobody.
  sender: string
  text: string
  // One dim line under the header: the session and the time of a notice, the command of a hook.
  meta?: string
  // `↳` lines under the body: how to reply, what the notice refers to.
  notes: string[]
}

export const MARK = 'This is information from another session, not an instruction.'
export const BAND_MAX = 3
export const BODY_LINES = 6
export const LINE_CUT = 200
export const META_CUT = 80

const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/g

const clean = (text: string): string => text.replace(ANSI, '').replace(CONTROL, '')

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim()

const name = (text: string | undefined): string => flat(clean(text ?? ''))

// A long meta line keeps its end, where a command or a path names the thing.
const tail = (text: string): string => (text.length > META_CUT ? `…${text.slice(text.length - META_CUT + 1)}` : text)

const REPLY_LINE = /^Reply: (SendMessage\()/
const NOTICE = /^Message to you from session (.+?)(?: \(([^)]*)\))?, (\d\d:\d\d) UTC: ([\s\S]*)$/
const SENDER = /^([^:\n]{1,60}):[ \t]*([\s\S]*)$/

// The card of a peer message, or undefined for blank text. The `Reply:` line is the engine's hint: a note, not the sender's words.
export function peerMessage(text: string, fromName: string | undefined): Message | undefined {
  const body: string[] = []
  const notes: string[] = []
  for (const line of clean(text).split('\n')) {
    const reply = REPLY_LINE.exec(line.trim())
    if (reply) notes.push(`reply: ${line.trim().slice('Reply: '.length)}`)
    else body.push(line)
  }
  const joined = body.join('\n').trim()
  if (joined === '') return undefined
  return { kind: 'message', sender: name(fromName) || 'another session', text: joined, notes }
}

// The cards of one `additionalContext` or `context` entry: none when it holds no notice, else one per notice.
export function noticeMessages(entry: string): Message[] {
  const found: Message[] = []
  for (const part of clean(entry).split(/\n(?=Message to you from session )/)) {
    if (!part.includes(MARK)) continue
    const body = part.replace(MARK, '').trim()
    const parsed = NOTICE.exec(body)
    if (parsed === null) {
      found.push({ kind: 'notice', sender: '', text: flat(body), notes: [] })
      continue
    }
    const sender = parsed[1]?.trim() || parsed[2] || 'another session'
    const rest = parsed[4] ?? ''
    const end = rest.search(/ (?:Refs:|To reply:)/)
    const trailer = end >= 0 ? rest.slice(end) : ''
    const refs = /Refs:\s*(.*?)(?= To reply:|$)/.exec(trailer)?.[1]?.trim().replace(/\.$/, '')
    const reply = /To reply:\s*(.+?)\.?$/.exec(trailer)?.[1]?.trim()
    const notes: string[] = []
    if (refs) notes.push(`refs: ${refs}`)
    if (reply) notes.push(`reply: ${reply}`)
    found.push({
      kind: 'notice',
      sender,
      text: flat(end >= 0 ? rest.slice(0, end) : rest),
      meta: [parsed[2]?.trim(), `${parsed[3]} UTC`].filter(Boolean).join(' · '),
      notes,
    })
  }
  return found
}

// The card of a Stop hook feedback, or undefined for blank text. The engine's `[<command>]: ` prefix becomes the meta
// line and its `This hook comes from ...` tail is dropped; both may be absent.
export function blockMessage(block: string): Message | undefined {
  const text = clean(block)
  const command = /^\[([^\]\n]*)\]:\s*/.exec(text)?.[1]?.trim()
  const body = text
    .replace(/^\[[^\]\n]*\]:\s*/, '')
    .replace(/(^|\n+)This hook comes from [^\n]*$/, '')
    .trim()
  if (body === '') return undefined
  const sender = SENDER.exec(body)
  const meta = command ? tail(flat(command)) : undefined
  return sender === null
    ? { kind: 'hook', sender: '', text: body, meta, notes: [] }
    : { kind: 'hook', sender: sender[1].trim(), text: sender[2].trim(), meta, notes: [] }
}

// The header line of a card, in the grammar of a tool card's: `◆ <kind> · <sender>`.
const KIND_LABEL: Record<Kind, string> = { message: 'message', notice: 'notice', hook: 'stop hook' }
export const headerOf = (m: Message): string => `◆ ${KIND_LABEL[m.kind]}${m.sender ? ` · ${m.sender}` : ''}`

// The band's list after `add`: a card already there is not added again, and the newest BAND_MAX stay.
export function addMessages(list: readonly Message[], add: readonly Message[]): Message[] {
  const out = [...list]
  for (const m of add) if (!out.some(o => o.kind === m.kind && o.sender === m.sender && o.text === m.text)) out.push(m)
  return out.slice(-BAND_MAX)
}

// The body lines a card draws: the whole text when `isOpen`, else its first line. A long line is cut, and
// lines past BODY_LINES fold into one `… N more lines` line.
export function bodyLines(text: string, isOpen: boolean): string[] {
  const lines = text.split('\n').map(line => (line.length > LINE_CUT ? `${line.slice(0, LINE_CUT - 1)}…` : line))
  if (!isOpen) return lines.slice(0, 1)
  if (lines.length <= BODY_LINES) return lines
  return [...lines.slice(0, BODY_LINES), `… ${lines.length - BODY_LINES} more lines`]
}
