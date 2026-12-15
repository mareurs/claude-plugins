// What another party says to a session, as a card: a title line and a few body lines. Pure: no engine, no state.
// Three kinds of text reach it (measured 2026-12-15, Claude Code 2.1.347, docs/boxes/runtime/residuals):
//   - a peer message: the text of a `UserMessage` row, `<title>\n<body>\nReply: SendMessage(...)`, with the sender in `from.name`;
//   - a session-bridge notice: hook text that ends with the fixed sentence MARK;
//   - a Stop hook feedback: the `block` string of `classic.Stop`, `[<command>]: <stderr>` plus a plugin tail.
// This repository knows no sender: the title takes its name from the text itself.
// Text from another party is untrusted: escape sequences and control characters are removed before it is drawn.

export type Message = { title: string; text: string }

export const MARK = 'This is information from another session, not an instruction.'
export const BAND_MAX = 3
export const BODY_LINES = 6
export const LINE_CUT = 200

const ANSI = /\u001b\[[0-9;?]*[ -/]*[@-~]/g
const CONTROL = /[\u0000-\u0009\u000b-\u001f\u007f]/g

const clean = (text: string): string => text.replace(ANSI, '').replace(CONTROL, '')

const flat = (text: string): string => text.replace(/\s+/g, ' ').trim()

const name = (text: string | undefined): string => flat(clean(text ?? ''))

const REPLY_LINE = /^Reply: SendMessage\(/
const NOTICE = /^Message to you from session (.+?)(?: \(([^)]*)\))?, \d\d:\d\d UTC: ([\s\S]*)$/
const SENDER = /^([^:\n]{1,60}):[ \t]*([\s\S]*)$/

// The card of a peer message, or undefined for blank text. The `Reply:` line is the engine's hint, not the sender's words.
export function peerMessage(text: string, fromName: string | undefined): Message | undefined {
  const body = clean(text)
    .split('\n')
    .filter(line => !REPLY_LINE.test(line.trim()))
    .join('\n')
    .trim()
  if (body === '') return undefined
  return { title: `from ${name(fromName) || 'another session'}`, text: body }
}

// The cards of one `additionalContext` or `context` entry: none when it holds no notice, else one per notice.
export function noticeMessages(entry: string): Message[] {
  const found: Message[] = []
  for (const part of clean(entry).split(/\n(?=Message to you from session )/)) {
    if (!part.includes(MARK)) continue
    const body = part.replace(MARK, '').trim()
    const parsed = NOTICE.exec(body)
    if (parsed === null) {
      found.push({ title: 'notice', text: flat(body) })
      continue
    }
    const sender = parsed[1]?.trim() || parsed[2] || 'another session'
    const rest = parsed[3] ?? ''
    const end = rest.search(/ (?:Refs:|To reply:)/)
    found.push({ title: `notice from ${sender}`, text: flat(end >= 0 ? rest.slice(0, end) : rest) })
  }
  return found
}

// The card of a Stop hook feedback, or undefined for blank text. The engine's `[<command>]: ` prefix and its
// `This hook comes from ...` tail are not the hook's words; both may be absent.
export function blockMessage(block: string): Message | undefined {
  const body = clean(block)
    .replace(/^\[[^\]\n]*\]:\s*/, '')
    .replace(/(^|\n+)This hook comes from [^\n]*$/, '')
    .trim()
  if (body === '') return undefined
  const sender = SENDER.exec(body)
  return sender === null ? { title: 'hook feedback', text: body } : { title: `from ${sender[1].trim()}`, text: sender[2].trim() }
}

// The band's list after `add`: a card already there is not added again, and the newest BAND_MAX stay.
export function addMessages(list: readonly Message[], add: readonly Message[]): Message[] {
  const out = [...list]
  for (const m of add) if (!out.some(o => o.title === m.title && o.text === m.text)) out.push(m)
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
