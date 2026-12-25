import type { EngineInterface as Engine, Register } from 'claude-code'

// The prompt box has no selection of its own, so this mod emulates one:
// `selected` holds the draft it painted, and the next key decides what happens.
// Cmd keys never reach `ui.key`; ~/.claude/keybindings.json runs the commands.

const HIGHLIGHT = '#2f5d9b'
const ROWS = ['/selall', '/selcopy', '/selcut']

let selected = ''
let removed = '' // last draft deleted or replaced here; Cmd+A in an empty box restores it

// Running a command shows the spinner for a moment, which makes the whole chat
// jump by three rows. It is hidden for these commands only, never in a turn.
let isTurn = false
let quietUntil = 0
const hush = () => {
  quietUntil = Date.now() + 500
}

async function select($: Engine) {
  const { text } = await $.prompt.read()
  if (!text) {
    if (!removed) return
    await $.prompt.fill({ text: removed })
    removed = ''
    $.ui.toast('Prompt restored')
    return
  }
  const { isPainted } = await $.prompt.paint({
    text,
    decorations: [{ start: 0, end: text.length, backgroundColor: HIGHLIGHT, color: '#ffffff' }],
  })
  selected = isPainted ? text : ''
}

async function clear($: Engine) {
  removed = selected
  selected = ''
  await $.prompt.paint({ decorations: [] })
  await $.prompt.fill({ text: '', mode: 'replace' })
}

const LINK = /\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g
const BULLET = /^(?:[⏺●•◦▎-]|\w{1,3}\.)\s+/

// One line of a reply as the screen shows it, and where its links sit in it.
function show(line: string) {
  const links: { start: number; end: number; url: string }[] = []
  let shift = 0
  const text = line.replace(/\*\*|`/g, '').replace(LINK, (all: string, label: string, url: string, at: number) => {
    const start = at - shift
    shift += all.length - label.length
    if (label !== url) links.push({ start, end: start + label.length, url })
    return label
  })
  return { text, links }
}

// The screen shows only a link's label. The address is in the reply's Markdown,
// so each selected line is looked up there, newest reply first.
async function withLinks($: Engine, text: string) {
  const messages = await $.session.messages({ last: 400 })
  if ('deny' in messages) return text
  const lines = messages
    .filter(m => m.role === 'assistant')
    .reverse()
    .flatMap(m => m.text.split('\n').map(show))
  if (!lines.some(l => l.links.length)) return text
  return text
    .split('\n')
    .map(line => {
      const body = line.trim().replace(BULLET, '')
      const source = body && lines.find(l => l.text.includes(body))
      if (!source) return line
      const from = source.text.indexOf(body)
      let out = body
      for (const { start, end, url } of [...source.links].reverse()) {
        if (start < from || end > from + body.length) continue
        out = `${out.slice(0, start - from)}[${source.text.slice(start, end)}](${url})${out.slice(end - from)}`
      }
      return line.replace(body, () => out)
    })
    .join('\n')
}

// Copies the selected draft, or else what the mouse selected, as Cmd+C did before.
async function copy($: Engine) {
  const isDraft = selected !== ''
  const mouse = isDraft ? undefined : await $.ui.selection()
  let text = isDraft ? selected : (mouse?.text ?? '')
  if (!text) return false
  // Tool output is copied as is: a file name there is not a link.
  if (!isDraft && !mouse?.requestId?.startsWith('toolu_')) text = await withLinks($, text)
  const { isCopied } = await $.ui.copy({ text })
  if (!isCopied) $.ui.toast('Could not copy')
  else if (isDraft && text.includes('[Pasted text #'))
    $.ui.toast('Copied, but without what is inside [Pasted text]')
  else $.ui.toast('Copied')
  return isCopied
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'selall', description: 'Select the whole draft (Cmd+A)', immediate: true, isHidden: true })
    await $.command.register({ name: 'selcopy', description: 'Copy the selection (Cmd+C)', immediate: true, isHidden: true })
    await $.command.register({ name: 'selcut', description: 'Cut the selected draft (Cmd+X)', immediate: true, isHidden: true })
    return next(e)
  })

  on('command.run', { command: 'selall' }, async $ => {
    hush()
    await select($)
    return {}
  })
  on('command.run', { command: 'selcopy' }, async $ => {
    hush()
    await copy($)
    return {}
  })
  on('command.run', { command: 'selcut' }, async $ => {
    hush()
    if (selected && (await copy($))) await clear($)
    return {}
  })

  on(
    'ui.key',
    { component: 'Prompt', key: ['backspace', 'delete', 'escape', 'left', 'right', 'up', 'down'] },
    async ($, e, next) => {
      if (!selected) return next(e)
      if (e.key === 'backspace' || e.key === 'delete') {
        await clear($)
        return {}
      }
      selected = ''
      await $.prompt.paint({ decorations: [] })
      // Up and Down would recall history over the draft: here they only deselect.
      return e.key === 'left' || e.key === 'right' ? next(e) : {}
    },
  )

  // Typing or a short paste replaces the selected draft.
  on('prompt.edit', async ($, e, next) => {
    if (!selected) return next(e)
    const was = selected
    selected = ''
    // The box keeps paint on characters an edit leaves in place, so a new text
    // starting with the same letter would stay highlighted.
    await $.prompt.paint({ decorations: [] })
    if (was !== e.text || !e.inputText) return next(e)
    removed = was
    return { text: e.inputText, cursor: e.inputText.length, decorations: [] }
  })

  // A large paste lands without `prompt.edit`, appended to the draft.
  on('prompt.change', async ($, e, next) => {
    const was = selected
    if (was && e.origin.kind === 'engine' && e.text.length > was.length && e.text.startsWith(was)) {
      selected = ''
      removed = was
      await $.prompt.fill({ text: e.text.slice(was.length), mode: 'replace' })
    } else if (e.text !== was) selected = ''
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    quietUntil = 0
    return next(e)
  })
  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) isTurn = true
    return next(e)
  })
  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) isTurn = false
    return next(e)
  })
  on('ui.render', { component: 'Spinner' }, ($, e, next) => {
    if (isTurn || Date.now() > quietUntil) return next(e)
    const { Box } = $.ui.resolve(e)
    return Box({})
  })

  // Each shortcut would leave a "/selall" row in the chat.
  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    if (!ROWS.includes(e.props.text.trim())) return next(e)
    const { Box } = $.ui.resolve(e)
    return Box({})
  })
}
