import type { Register } from 'claude-code'

import { asNotice, dmText, labelOf, outOfBounds, parseRows, pickTarget, wakeAllowed } from './dm-core'

// A direct message by `post_notice(to=...)` or `send_message(target=...)` becomes a native SendMessage to the target's socket when the
// target is a Claude Code session with one. The native message lands in the inbox at once, wakes an idle
// session, and reaches the target's `session.receive` (where a mod such as session-toast shows it), none of
// which the hook queue does without the opt-in file. Everything else is the bridge's, unchanged: no `to`
// (a broadcast), a Codex or OpenCode target, a session with no socket, an ambiguous name, yourself, a
// bound the bridge enforces, or any failure here. The hook only ever answers when the send succeeded.

type Block = { type: string; text?: string }
const textOf = (res: { content?: Block[] }): string =>
  (res.content ?? []).map(b => (b.type === 'text' ? (b.text ?? '') : '')).join('\n')

export const register: Register = on => {
  on('tool.call', { tool: /^mcp__(?:plugin_)?session-bridge(?:_session-bridge)?__(?:post_notice|send_message)$/ }, async ($, e, next) => {
    const a = asNotice(e as unknown as Record<string, unknown>)
    if (typeof a.to !== 'string' || a.to === '' || outOfBounds(a)) return next(e)
    const server = String((e as any).tool).replace(/^mcp__/, '').replace(/__(?:post_notice|send_message)$/, '')
    let rows
    try {
      rows = parseRows(textOf(await $.mcp.call(server, 'list_sessions', { all: true })))
    } catch {
      return next(e)
    }
    const target = pickTarget(rows, a.to)
    if (!target || target.you || !target.uds) return next(e) // only a Claude Code row has a socket
    // The wake plafond, per target, kept in the store so a reload of the module does not forget it. Over it,
    // the bridge takes the notice: it queues it and wakes only within its own plafond.
    const key = 'sends:' + target.session
    let history: number[] = []
    try {
      const stored = await $.store.get(key)
      history = Array.isArray(stored) ? stored.filter((t): t is number => typeof t === 'number') : []
    } catch {
      history = []
    }
    const allowed = wakeAllowed(history, await $.clock.now())
    if (!allowed.ok) return next(e)
    const own = rows.find(r => r.you)?.uds
    try {
      const sent: any = await $.tool.call({ tool: 'SendMessage', to: 'uds:' + target.uds, message: dmText(a, own) } as any)
      if (sent.deny !== undefined || sent.isError) return next(e)
    } catch {
      return next(e)
    }
    try {
      await $.store.set(key, allowed.times)
    } catch {
      // the message is sent; an unrecorded send only weakens the plafond
    }
    const who = target.name !== '-' ? target.name + ' (' + labelOf(target) + ')' : labelOf(target)
    return {
      result: [
        {
          type: 'text',
          text: 'Sent to ' + who + ' by SendMessage: it is in that session\'s inbox and wakes it when idle. The answer comes as a message of its own.',
        },
      ],
    } as never
  }).catch(($, e, next) => next(e))
}
