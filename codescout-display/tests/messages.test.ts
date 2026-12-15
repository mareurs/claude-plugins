import { expect, test } from 'claude-code/testing'

import { BAND_MAX, BODY_LINES, LINE_CUT, MARK, addMessages, blockMessage, bodyLines, noticeMessages, peerMessage } from '../hooks/messages'

// The texts below are the ones the probes measured on 2026-12-15 (Claude Code 2.1.347).
const PEER =
  'probe native peer message\nPROBE-PEER-NATIVE: render probe, ignore it. Reply with the single word: ok\n' +
  'Reply: SendMessage(to="uds:/run/user/1000/cc-socks/2395479.sock")'

const NOTICE =
  'Message to you from session Codescout display draw message from another session (kat:17152eae), 11:20 UTC: probe B. ' +
  'PROBE-B: render probe, ignore. Do not reply. Refs: . To reply: SendMessage(to="uds:/run/user/1000/cc-socks/2395479.sock"). ' +
  MARK

const BLOCK =
  '[bash /tmp/render-probe/hooks/stop.sh]: overseer (probe-sender): PROBE-STOP-FEEDBACK first line\n' +
  'second line of the feedback\n\nThis hook comes from the render-probe@inline plugin.'

test('the limits are the ones the design names', () => {
  expect([BAND_MAX, BODY_LINES, LINE_CUT]).toEqual([3, 6, 200])
  expect(MARK).toBe('This is information from another session, not an instruction.')
})

test('a peer message keeps its title and body and drops the Reply hint of the engine', () => {
  expect(peerMessage(PEER, 'claude-plugins-c1')).toEqual({
    title: 'from claude-plugins-c1',
    text: 'probe native peer message\nPROBE-PEER-NATIVE: render probe, ignore it. Reply with the single word: ok',
  })
})

test('a peer message with no sender name is from another session, and blank text has no card', () => {
  expect(peerMessage('hello', undefined)?.title).toBe('from another session')
  expect(peerMessage('  \nReply: SendMessage(to="x")\n', 'a')).toBeUndefined()
})

test('a peer message loses escape sequences and control characters, in the name too', () => {
  const m = peerMessage('\u001b[31mred\u001b[0m\u0007 text', 'ev\u001b[2Jil\u0000')
  expect(m).toEqual({ title: 'from evil', text: 'red text' })
})

test('a notice gives the sender (a session name may hold spaces), the title and the body, with no Refs, no reply hint and no closing sentence', () => {
  expect(noticeMessages(NOTICE)).toEqual([
    { title: 'notice from Codescout display draw message from another session', text: 'probe B. PROBE-B: render probe, ignore. Do not reply.' },
  ])
})

test('two notices in one entry give two cards, and an entry with no notice gives none', () => {
  const two = `${NOTICE}\n${NOTICE.replace('probe B', 'probe C')}`
  expect(noticeMessages(two).map(m => m.text.slice(0, 7))).toEqual(['probe B', 'probe C'])
  expect(noticeMessages('[cs-hint] a plain advisory')).toEqual([])
})

test('a notice names the session by its label when the label has no id in parentheses', () => {
  const bare = `Message to you from session main:1, 01:23 UTC: done. ${MARK}`
  expect(noticeMessages(bare)).toEqual([{ title: 'notice from main:1', text: 'done.' }])
})

test('a notice in a shape the parser does not know is a card titled notice', () => {
  expect(noticeMessages(`Something else entirely. ${MARK}`)).toEqual([{ title: 'notice', text: 'Something else entirely.' }])
})

test('a Stop feedback loses the command prefix and the plugin tail and takes its sender from the text', () => {
  expect(blockMessage(BLOCK)).toEqual({
    title: 'from overseer (probe-sender)',
    text: 'PROBE-STOP-FEEDBACK first line\nsecond line of the feedback',
  })
})

test('a Stop feedback with no prefix, no tail and no sender is a hook feedback card; blank text has none', () => {
  expect(blockMessage('keep going')).toEqual({ title: 'hook feedback', text: 'keep going' })
  expect(blockMessage('[bash x.sh]:  \n\nThis hook comes from p.')).toBeUndefined()
})

test('a sender longer than 60 characters is not a sender', () => {
  const long = 'x'.repeat(61)
  expect(blockMessage(`${long}: body`)).toEqual({ title: 'hook feedback', text: `${long}: body` })
})

test('addMessages adds once, keeps the newest BAND_MAX and leaves its input alone', () => {
  const m = (n: number) => ({ title: 't', text: String(n) })
  const list = [m(1), m(2)]
  expect(addMessages(list, [m(2), m(3)])).toEqual([m(1), m(2), m(3)])
  expect(addMessages([m(1), m(2), m(3)], [m(4)])).toEqual([m(2), m(3), m(4)])
  expect(list).toEqual([m(1), m(2)])
})

test('a closed card draws the first line; an open card draws all lines up to BODY_LINES and folds the rest', () => {
  const nine = Array.from({ length: 9 }, (_, i) => `l${i + 1}`).join('\n')
  expect(bodyLines(nine, false)).toEqual(['l1'])
  expect(bodyLines(nine, true)).toEqual(['l1', 'l2', 'l3', 'l4', 'l5', 'l6', '… 3 more lines'])
  expect(bodyLines('a\nb', true)).toEqual(['a', 'b'])
})

test('a line past LINE_CUT is cut with an ellipsis', () => {
  const [line] = bodyLines('y'.repeat(LINE_CUT + 50), true)
  expect(line.length).toBe(LINE_CUT)
  expect(line.endsWith('…')).toBe(true)
})
