import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import { PREFIX, buildCard, pendingCard, toolName, tokenLevel, tokenParts } from './cards'
import type { Card } from './cards'
import { addMessages, blockMessage, bodyLines, headerOf, noticeMessages, peerMessage } from './messages'
import type { Message } from './messages'

const ACCENT = 'suggestion' // a theme key: the card follows the person's theme
// The token row: theme keys for green, orange and red.
const LEVEL_COLOR = { low: 'success', mid: 'warning', high: 'error' } as const

// Ids of the cards the person has opened. A new tag declines what an older version stored.
const open = atom({ plugin: 'codescout-display', key: 'open' } as const, [] as string[], { shape: 'open-1' })
const finalReply = atom({ plugin: 'codescout-display', key: 'finalReply' } as const, '', { shape: 'final-reply-1' })
// The notices and Stop hook feedbacks the band above the prompt shows. The next prompt empties it.
const inbox = atom({ plugin: 'codescout-display', key: 'inbox' } as const, [] as Message[], { shape: 'inbox-1' })

// The first non-empty line of a hook note: a closed card shows a note as one dim line.
const firstLine = (note: string): string => note.split('\n').find(l => l.trim() !== '') ?? ''

// Recognize explicit URIs and file references in plain tool output. Bare words and box keys
// carry no destination. Backticks let a local filename contain spaces.
const LINK_CANDIDATE = /(^|[\s(<[{="'“])(\x60[^\x60\n]+\x60|(?:https?|file):\/\/[^\s<>"'\x60]+|(?:[A-Z]:[\\/]|\.{0,2}[\\/])?[\w.@%+~-]+(?:[\\/][\w.@%+~-]+)*(?=[:\s,;)\]}>.!?]|$)(?::\d+(?::\d+)?)?)/gi

const isAbsolute = (path: string): boolean => /^(?:\/|[a-z]:[\\/])/i.test(path)

const joinPath = (base: string, path: string): string =>
  isAbsolute(path) || !base ? path : path ? base.replace(/[\\/]$/, '') + '/' + path : base

function fileHref(path: string, cwd: string): string | undefined {
  if (!path || /[\x00-\x1f\x7f…*?]/.test(path) || path.startsWith('@') || /^[a-z][a-z\d+.-]*:(?![\\/])/i.test(path)) return
  const full = joinPath(cwd, path)
  if (!isAbsolute(full)) return

  // Encode path components first so a literal percent, hash or space stays in the filename.
  const windows = /^[a-z]:[\\/]/i.test(full)
  const normalized = windows ? full.replace(/\\/g, '/') : full
  const encoded = normalized.split('/').map((part, i) => windows && i === 0 ? part : encodeURIComponent(part)).join('/')
  return new URL(windows ? 'file:///' + encoded : 'file://' + encoded).href
}

type TextPart = string | { href: string; label: string }
type LinkedText = string | TextPart[]
type DrawLine = (text: LinkedText, style?: Record<string, unknown>) => any
type OpenFile = (href: string) => Promise<void>

const escapeMarkdown = (text: string) => text.replace(/[!-/:-@[\x5c\x5d\x5e\x5f\x60{-~]/g, '\\$&')

function lineRenderer(els: any, openFile: OpenFile): DrawLine {
  const { Text, Link, Markdown } = els
  let linkRow = 0
  return (value, style = {}) => {
    if (typeof value === 'string') return <Text {...style}>{value}</Text>

    const files = value.flatMap(part => typeof part !== 'string' && part.href.startsWith('file:') ? [part.href] : [])
    if (!files.length) {
      return <Text {...style}>{value.map(part => typeof part === 'string' ? part : <Link href={part.href} label={part.label} />)}</Text>
    }

    const markdown = value.map(part => typeof part === 'string'
      ? escapeMarkdown(part)
      : '[' + escapeMarkdown(part.label) + '](<' + part.href + '>)').join('')
    return <Markdown
      key={'file-links-' + linkRow++}
      text={style.bold ? '**' + markdown + '**' : markdown}
      dimColor={style.dimColor === true}
      pressableLinks={files}
      onLinkPress={(link: { href: string }) => openFile(link.href)}
    />
  }
}

function linkNodes(line: string, cwd: string): LinkedText {
  const nodes: TextPart[] = []
  let end = 0
  for (const match of line.matchAll(LINK_CANDIDATE)) {
    const [, prefix, candidate] = match
    const quoted = candidate.startsWith('\x60')
    let label = quoted ? candidate.slice(1, -1) : candidate.replace(/[.,;!?]+$/, '')
    let href: string | undefined
    if (/^(?:https?|file):\/\//i.test(label)) {
      const parentheses = (label.match(/\(/g) ?? []).length
      while (label.endsWith(')') && (label.match(/\)/g) ?? []).length > parentheses) label = label.slice(0, -1)
      const url = URL.canParse(label) ? new URL(label) : undefined
      if (url && (url.protocol !== 'file:' || !url.hostname)) href = url.href
    } else {
      const path = label.replace(/:\d+(?::\d+)?$/, '')
      const located = path !== label && /\.[\w-]+$/.test(path)
      const file = isAbsolute(path) || /^\.{1,2}[\\/]/.test(path) ||
        /\.[\w-]+$/.test(path) && !/^[\w.-]+\.(?:com|org|net|io)$/i.test(path)
      if (located || file) href = fileHref(path, cwd)
    }

    if (!href || href.length > 2048) continue
    const start = match.index + prefix.length + Number(quoted)
    if (start > end) nodes.push(line.slice(end, start))
    nodes.push({ href, label })
    end = start + label.length
  }
  if (!nodes.length) return line
  if (end < line.length) nodes.push(line.slice(end))
  return nodes
}

function drawDocument(Markdown: any, source: string, path: string | undefined, cwd: string, openFile: OpenFile): any {
  const fullPath = path ? joinPath(cwd, path) : ''
  const directory = fullPath ? fullPath.slice(0, Math.max(fullPath.lastIndexOf('/'), fullPath.lastIndexOf('\\')) + 1) : cwd
  const files = new Set<string>()
  let fence = ''
  const markdown = source.split('\n').map(line => {
    const marker = /^ {0,3}(\x60{3,}|~{3,})/.exec(line)?.[1]
    if (marker) {
      if (!fence) fence = marker
      else if (marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = ''
      return line
    }
    if (fence || /^(?: {4}|\t)/.test(line)) return line

    // Inline links; code spans and images keep their original destinations.
    return line.replace(/(\x60+).*?\1|(!?\[[^\]\n]*\]\()(?:<([^>\n]+)>|([^\s()]+))\)/g,
      (original, code, start, angle, bare) => {
        if (code || start.startsWith('!')) return original
        const target: string = angle ?? bare
        let href: string | undefined
        if (/^file:\/\//i.test(target)) {
          const url = URL.canParse(target) ? new URL(target) : undefined
          if (url && !url.hostname) href = url.href
        } else if (!target.startsWith('#') && !target.startsWith('//') && !/^[a-z][a-z\d+.-]*:/i.test(target)) {
          try {
            const [filename, anchor] = target.split(/#(.*)/, 2)
            href = fileHref(decodeURIComponent(filename), directory)
            if (href && anchor) href += '#' + anchor
          } catch {
            return original
          }
        }
        if (!href || href.length > 2048 || /[<>]/.test(href)) return original
        files.add(href)
        return start + '<' + href + '>)'
      })
  }).join('\n')

  return files.size
    ? <Markdown key="document-links" text={markdown} pressableLinks={[...files]} onLinkPress={(link: { href: string }) => openFile(link.href)} />
    : <Markdown text={source} />
}

function drawToolText(els: any, source: string, cwd: string, drawLine: DrawLine): any {
  const { Box, Code } = els
  const lines = source.split('\n').map(line => linkNodes(line, cwd))
  if (lines.every(line => typeof line === 'string')) return <Code source={source} />

  const children: any[] = []
  let plain: string[] = []
  for (const line of lines) {
    if (typeof line === 'string') {
      plain.push(line)
      continue
    }
    if (plain.length) children.push(<Code source={plain.join('\n')} />)
    plain = []
    children.push(drawLine(line))
  }
  if (plain.length) children.push(<Code source={plain.join('\n')} />)
  return <Box flexDirection="column">{children}</Box>
}

async function openLocalFile($: any, href: string): Promise<void> {
  try {
    const url = new URL(href)
    if (url.protocol !== 'file:' || url.hostname) return
    const { platform, isWorkspaceRemote, isHosted } = await $.session.info()
    if (isWorkspaceRemote || isHosted) {
      $.ui.toast('This file is on the session host.')
      return
    }

    const raw = decodeURIComponent(url.pathname)
    const path = platform === 'windows' ? raw.replace(/^\/([a-z]:)/i, '$1').replace(/\//g, '\\') : raw
    const file = await $.fs.stat(path, { resolve: true })
    if (!file.realPath || file.kind === 'other') {
      $.ui.toast('Local file unavailable: ' + path)
      return
    }

    const opener = platform === 'macos' ? 'open' : platform === 'windows' ? 'explorer.exe' : platform === 'wsl' ? 'wslview' : 'xdg-open'
    const result = await $.process.run([opener, file.realPath], { timeoutMs: 5000 })
    if (result.exitCode !== 0 && !(opener === 'explorer.exe' && result.exitCode === 1)) {
      $.ui.toast('Could not open: ' + path)
    }
  } catch {
    $.ui.toast('Could not open the local file.')
  }
}

function linkPath(label: string, path: string, cwd: string): TextPart {
  const href = fileHref(path, cwd)
  return href && href.length <= 2048 ? { href, label } : label
}

// Maps a Card to the surface's element table returned by `$.ui.resolve(e)`.
function drawCard(els: any, card: Card, isOpen: boolean, cwd: string, inputPath: string | undefined, openFile: OpenFile, toggle?: () => unknown, status?: string): any {
  const { Box, Text, Code, Markdown, Button } = els
  const drawLine = lineRenderer(els, openFile)
  const showPath = inputPath && card.title.endsWith('  ' + inputPath) && inputPath !== '.'
  const title = showPath
    ? [card.title.slice(0, -inputPath.length), linkPath(inputPath, inputPath, cwd)]
    : linkNodes(card.title, cwd)
  const children: any[] = [drawLine(title, { bold: true, color: card.isMutating ? 'warning' : ACCENT })]
  if (card.params !== '') children.push(drawLine(linkNodes(card.params, cwd), { dimColor: true, wrap: 'truncate-end' }))
  const { body, command, recordMetadata } = card

  if (recordMetadata) {
    const today = Date.parse(new Date().toISOString().slice(0, 10))
    for (const { label, value, date, warning } of recordMetadata.rows) {
      const days = date && label !== 'Revisit by' ? (today - Date.parse(date)) / 86400000 : undefined
      const age = days === 0 ? ' (today)' : days === 1 ? ' (1 day ago)' : days !== undefined && days > 1 ? ` (${days} days ago)` : ''
      children.push(
        <Text dimColor={!warning} color={warning ? 'warning' : undefined} wrap="truncate-end">
          {`${label}${value ? `  ${value}` : ''}${age}`}
        </Text>,
      )
    }
  }

  if (command) {
    children.push(<Code source={isOpen ? command.full : command.source} language="bash" />)
    if (!isOpen && command.extra > 0) children.push(<Text dimColor>{`… ${command.extra} more command lines`}</Text>)
  }

  if (isOpen && (body.kind === 'text' || body.kind === 'fields')) {
    children.push(drawToolText(els, card.full, cwd, drawLine))
  } else if (body.kind === 'text') {
    for (const [index, line] of body.head.entries()) {
      const path = card.previewPaths?.get(index)
      children.push(drawLine(path ? [linkPath(line, path, cwd)] : linkNodes(line, cwd), { wrap: 'truncate-end' }))
    }
  } else if (body.kind === 'fields') {
    children.push(drawLine(linkNodes(body.line, cwd), { dimColor: true }))
  } else if (body.kind === 'diff') {
    children.push(<Code source={isOpen ? card.full : body.source} format="diff" path={body.path} />)
  } else if (body.kind === 'symbols') {
    for (const row of isOpen ? body.all : body.head) {
      if (row.type === 'code') {
        children.push(<Code source={row.source} path={row.path} />)
      } else if (row.type === 'label') {
        children.push(
          <Text wrap="truncate-end">
            <Text dimColor>{`${' '.repeat(row.indent)}${row.kind} `}</Text>
            <Text bold color={ACCENT}>{row.name}</Text>
            <Text dimColor>{`  ${row.range}`}</Text>
          </Text>,
        )
      } else {
        children.push(drawLine(row.type === 'file' ? [linkPath(row.path, row.path, cwd)] : linkNodes(row.text, cwd), { dimColor: true, wrap: 'truncate-end' }))
      }
    }
  } else {
    const source = isOpen ? card.full : body.source
    if (source !== '') {
      children.push(
        body.isMarkdown ? (
          drawDocument(Markdown, source, body.path, cwd, openFile)
        ) : (
          <Code source={source} path={body.path} startLine={body.startLine} />
        ),
      )
    }
  }

  if (card.result) children.push(drawLine(linkNodes(card.result, cwd), { dimColor: true }))
  if (status) children.push(<Text dimColor>{status}</Text>)
  if (!isOpen && card.hidden > 0) children.push(<Text dimColor>{`… ${card.hidden} more lines hidden`}</Text>)
  for (const note of card.notes) {
    if (isOpen) {
      for (const line of note.split('\n')) if (line.trim() !== '') children.push(drawLine(linkNodes(`↳ ${line}`, cwd), { dimColor: true }))
    } else {
      children.push(drawLine(linkNodes(`↳ ${firstLine(note)}`, cwd), { dimColor: true, wrap: 'truncate-end' }))
    }
  }

  if (toggle) {
    const extra = command?.extra ?? 0
    const closed =
      card.hidden > 0
        ? `open (${card.hidden} more lines)`
        : extra > 0
          ? `open (${extra} more command lines)`
          : card.isCut
            ? 'open (full reply)'
            : 'open notes'
    children.push(<Button key="toggle" label={isOpen ? 'fold' : closed} onPress={toggle} />)
  }

  if (card.tokens) {
    children.push(
      <Box justifyContent="flex-end">
        <Text color={LEVEL_COLOR[tokenLevel('input', card.tokens.input)]}>{tokenParts(card.tokens).input}</Text>
        <Text dimColor>{' · '}</Text>
        <Text color={LEVEL_COLOR[tokenLevel('output', card.tokens.output)]}>{tokenParts(card.tokens).output}</Text>
      </Box>,
    )
  }

  return (
    <Box flexDirection="column" borderStyle="round" borderColor={ACCENT} paddingX={1} {...(command ? { width: '100%' } : {})}>
      {children}
    </Box>
  )
}

// Adds the notices in a hook's context to the band. It reads only: the hook returns what `next(e)` returned.
const keepNotices = async ($: any, entries: readonly string[] | undefined) => {
  const found = (entries ?? []).flatMap(noticeMessages)
  if (found.length > 0) await update($, inbox, list => addMessages(list, found))
}

// One message from another party, with the parts of a tool card: a header in the theme's accent (a hook feedback, which
// wants attention, in the warning color), a dim meta line, the body, and `↳` notes. The body is plain text with links to
// local files only, never Markdown: the sender's words must not hide a link's destination behind a label.
function drawMessage(els: any, message: Message, isOpen: boolean, cwd: string, openFile: OpenFile, key?: string): any {
  const { Box, Text } = els
  const drawLine = lineRenderer(els, openFile)
  const children: any[] = [drawLine(headerOf(message), { bold: true, color: message.kind === 'hook' ? 'warning' : ACCENT, wrap: 'truncate-end' })]
  if (message.meta) children.push(drawLine(message.meta, { dimColor: true, wrap: 'truncate-end' }))
  for (const line of bodyLines(message.text, isOpen)) {
    children.push(
      line.startsWith('… ') && line.endsWith(' more lines')
        ? <Text dimColor>{line}</Text>
        : drawLine(linkNodes(line, cwd), { wrap: 'truncate-end' }),
    )
  }
  for (const note of message.notes) {
    children.push(drawLine(linkNodes(`↳ ${isOpen ? note : firstLine(note)}`, cwd), { dimColor: true, wrap: 'truncate-end' }))
  }
  return (
    <Box key={key} flexDirection="column" borderStyle="round" borderColor={message.kind === 'hook' ? 'warning' : ACCENT} paddingX={1}>
      {children}
    </Box>
  )
}

export const register: Register = on => {
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined || e.reason !== 'answer' || !e.answer.trim()) return result

    const messages = await $.session.messages({ last: 1 }).catch(() => undefined)
    const message = Array.isArray(messages) ? messages[0] : undefined
    if (message?.role === 'assistant' && message.uuid && message.toolUses.length === 0) {
      await update($, finalReply, () => message.uuid!)
    }
    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.isSummary || !e.props.text.trim()) return next(e)
    if ((await read($, finalReply)) !== e.requestId) return next(e)

    const { Box, Markdown } = $.ui.resolve(e)
    const cwd = await $.session.cwd().catch(() => '')
    return (
      <Box flexDirection="column" borderStyle="round" borderColor={ACCENT} paddingX={1}>
        {drawDocument(Markdown, e.props.text, undefined, cwd, href => openLocalFile($, href))}
      </Box>
    )
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const p = e.props
    if (e.surface !== 'terminal' || p.isExpanded !== true) return next(e)
    if (toolName(p.tool) === undefined || p.isErrored || p.isInterrupted) return next(e)

    const input = p.input as { path?: unknown; workspace?: unknown; cwd?: unknown } | undefined
    const workspace = typeof input?.workspace === 'string' ? input.workspace : ''
    const base = isAbsolute(workspace) ? workspace : joinPath(await $.session.cwd().catch(() => ''), workspace)
    const cwd = p.tool === PREFIX + 'run_command' && typeof input?.cwd === 'string' ? joinPath(base, input.cwd) : base
    const inputPath = typeof input?.path === 'string' ? input.path : undefined
    const openFile = (href: string) => openLocalFile($, href)

    // No output yet: the frame, drawn from the first render so the border stays when the tool ends. No state read.
    if (p.output === undefined) return drawCard($.ui.resolve(e), pendingCard(p.tool, p.input), false, cwd, inputPath, openFile, undefined, p.isRunning ? 'running…' : undefined)
    if (p.isRunning) return next(e)

    const card = buildCard(p.tool, p.input, p.output)
    if (!card) return next(e)

    if (!card.openable) return drawCard($.ui.resolve(e), card, false, cwd, inputPath, openFile)

    const isOpen = (await read($, open)).includes(p.tool_use_id)
    const toggle = () => update($, open, ids => (isOpen ? ids.filter(id => id !== p.tool_use_id) : [...ids, p.tool_use_id]))

    return drawCard($.ui.resolve(e), card, isOpen, cwd, inputPath, openFile, toggle)
  }).catch(($, e, next) => next(e))

  // A message from another party (`from` is set): a card in place of the engine's row. A rewrite changes the drawing only;
  // the stored message and the text the model reads stay as they were. The person's own prompt has no `from`.
  on('ui.render', { component: 'UserMessage' }, async ($, e, next) => {
    const p = e.props
    if (e.surface !== 'terminal' || p.origin.kind === 'composer' || p.from === undefined) return next(e)
    const message = peerMessage(p.text, p.from.name)
    if (!message) return next(e)
    const cwd = await $.session.cwd().catch(() => '')
    return drawMessage($.ui.resolve(e), message, p.isExpanded, cwd, href => openLocalFile($, href))
  }).catch(($, e, next) => next(e))

  // The band above the prompt: the notices and Stop hook feedbacks the hooks below collected, newest last.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.hasSurvey) return next(e)
    const list = await read($, inbox)
    if (list.length === 0) return next(e)
    const els = $.ui.resolve(e)
    const { Box } = els
    const cwd = await $.session.cwd().catch(() => '')
    return (
      <Box flexDirection="column">
        {list.map((message, i) => drawMessage(els, message, true, cwd, href => openLocalFile($, href), String(i)))}
      </Box>
    )
  }).catch(($, e, next) => next(e))

  // A session-bridge notice reaches a session on four routes; a team organization bypasses `classic.*` for a user-level
  // mod, so `tool.call` and `prompt.submit` are read too. A notice seen on two routes is added once (addMessages).
  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    await keepNotices($, result.context)
    return result
  }).catch(($, e, next) => next(e))

  // The band empties when the person sends a prompt, before the notices of that prompt arrive: the classic hook
  // runs inside `next(e)` (measured 2026-12-15).
  on('prompt.submit', async ($, e, next) => {
    await update($, inbox, () => [])
    const result = await next(e)
    await keepNotices($, result.context)
    return result
  }).catch(($, e, next) => next(e))

  on('classic.PostToolUse', async ($, e, next) => {
    const result = await next(e)
    await keepNotices($, result.additionalContext)
    return result
  }).catch(($, e, next) => next(e))

  on('classic.UserPromptSubmit', async ($, e, next) => {
    const result = await next(e)
    await keepNotices($, result.additionalContext)
    return result
  }).catch(($, e, next) => next(e))

  // A Stop hook's feedback (exit 2): the engine draws it as part of its `Ran N stop hooks` block, which no mod can change.
  on('classic.Stop', async ($, e, next) => {
    const result = await next(e)
    const message = typeof result.block === 'string' ? blockMessage(result.block) : undefined
    if (message) await update($, inbox, list => addMessages(list, [message]))
    return result
  }).catch(($, e, next) => next(e))
}
