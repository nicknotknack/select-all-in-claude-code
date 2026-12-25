import type { EngineInterface as Engine, PromptEditInput, Register, UiKeyInput } from 'claude-code'

// The prompt box has no selection of its own, so this mod emulates one: `sel`
// is what it painted over the draft, and the next key decides what happens.
// Cmd keys never reach `ui.key`; ~/.claude/keybindings.json runs the commands.

type Selection = {
  text: string // the draft it was made in
  anchor: number // the end that stays
  head: number // the end Shift+arrows move
  mouse: string // what the mouse had selected before, so a newer one is told apart
}

const HIGHLIGHT = '#2f5d9b'
const ROWS = ['/selall', '/selcopy', '/selcut']

let sel: Selection | undefined
let removed = '' // last whole draft deleted or replaced here; Cmd+A in an empty box restores it

const from = (s: Selection) => Math.min(s.anchor, s.head)
const to = (s: Selection) => Math.max(s.anchor, s.head)
const isWhole = (s: Selection) => from(s) === 0 && to(s) === s.text.length
const paint = (s: Selection) => [{ start: from(s), end: to(s), backgroundColor: HIGHLIGHT, color: '#ffffff' }]

// Running a command shows the spinner for a moment, which makes the whole chat
// jump by three rows. It is hidden for these commands only, never in a turn.
let isTurn = false
let quietUntil = 0
const hush = () => {
  quietUntil = Date.now() + 500
}

// One quiet line by the prompt: no box, no movement.
const say = ($: Engine, text: string, timeoutMs = 1500) =>
  $.ui.toast(text, { place: 'bar', key: 'select-all', timeoutMs })

async function mouseMark($: Engine) {
  const mouse = await $.ui.selection()
  return mouse ? `${mouse.requestId ?? ''}:${mouse.text}` : ''
}

async function select($: Engine) {
  const { text } = await $.prompt.read()
  if (!text) {
    if (!removed) return
    await $.prompt.fill({ text: removed })
    removed = ''
    return
  }
  const next = { text, anchor: 0, head: text.length, mouse: await mouseMark($) }
  const { isPainted } = await $.prompt.paint({ text, decorations: paint(next) })
  sel = isPainted ? next : undefined
}

async function deselect($: Engine) {
  sel = undefined
  await $.prompt.paint({ decorations: [] })
}

// The draft with `s` replaced by `input`, and where the caret lands.
function replaced(s: Selection, input = '') {
  if (isWhole(s)) removed = s.text
  return { text: s.text.slice(0, from(s)) + input + s.text.slice(to(s)), cursor: from(s) + input.length }
}

async function clear($: Engine, s: Selection) {
  await deselect($)
  await $.prompt.fill({ ...replaced(s), mode: 'replace' })
}

// Shift+Up and Shift+Down: the same column one line away, or the end of the draft.
export function vertical(text: string, at: number, isUp: boolean) {
  const start = text.slice(0, at).lastIndexOf('\n') + 1
  const end = text.indexOf('\n', at)
  if (isUp) return start === 0 ? 0 : Math.min(text.slice(0, start - 1).lastIndexOf('\n') + 1 + at - start, start - 1)
  if (end === -1) return text.length
  const nextEnd = text.indexOf('\n', end + 1)
  return Math.min(end + 1 + at - start, nextEnd === -1 ? text.length : nextEnd)
}

async function extendVertically($: Engine, isUp: boolean) {
  const { text, cursor } = await $.prompt.read()
  const now = sel?.text === text ? sel : undefined
  // Claude Code changes the effort level with these keys: a one-line draft keeps that.
  if (!now && !text.includes('\n')) return false
  const next = {
    text,
    anchor: now?.anchor ?? cursor,
    head: vertical(text, now?.head ?? cursor, isUp),
    mouse: now?.mouse ?? (await mouseMark($)),
  }
  sel = next.head === next.anchor ? undefined : next
  const box = await $.prompt.fill({ text, mode: 'replace', cursor: next.head, decorations: sel ? paint(sel) : [] })
  // The caret cannot stand inside a [Pasted text] label: the selection ends where it does.
  if (sel && box.isFilled && box.cursor !== sel.head) {
    sel = { ...sel, head: box.cursor }
    await $.prompt.paint({ text, decorations: paint(sel) })
  }
  return true
}

// A big paste shows up in the draft only as a label. The text itself is still on
// the clipboard at that moment, so it is kept here, by label, for Cmd+C.
const LABEL = /\[Pasted text #\d+(?: \+(\d+) lines?)?\]/g
const pasted = new Map<string, string>()

async function remember($: Engine, draft: string) {
  const fresh = [...draft.matchAll(LABEL)].filter(m => !pasted.has(m[0]))
  const [first] = fresh
  if (!first || fresh.length > 1) return
  const [label, lines = '0'] = first
  try {
    const { stdout, isStdoutTruncated } = await $.process.run(['pbpaste'], { env: { LC_ALL: 'en_US.UTF-8' } })
    const text = stdout.replace(/\r\n?/g, '\n')
    // Another line count, or a short line, means the clipboard holds something else.
    if (lines === '0' && text.length < 200) return
    if (!isStdoutTruncated && text.split('\n').length - 1 === Number(lines)) pasted.set(label, text)
  } catch {
    // No pbpaste here: the label is copied, as before.
  }
}

// Inline code, bold marks, or a link: what the screen shows without its Markdown.
const MARKS = /`([^`]+)`|\*\*|\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\)/g
const BULLET = /^(?:[⏺●•◦▎-]|\w{1,3}\.)\s+/

type Link = { start: number; end: number; url: string }

// One line of a reply as the screen shows it, and where its links sit in it.
function show(line: string) {
  const links: Link[] = []
  let shift = 0
  const text = line.replace(MARKS, (all: string, code: string, name: string, url: string, at: number) => {
    const shown = code ?? name?.replace(/\*\*|`/g, '') ?? ''
    const start = at - shift
    shift += all.length - shown.length
    if (url && shown !== url) links.push({ start, end: start + shown.length, url })
    return shown
  })
  return { text, links }
}

// `text` with its links back in Markdown; `at` is where it starts in the line.
function addLinks(text: string, at: number, links: Link[]) {
  let out = ''
  let done = 0
  for (const { start, end, url } of links) {
    out += `${text.slice(done, start - at)}[${text.slice(start - at, end - at)}](${url})`
    done = end - at
  }
  return out + text.slice(done)
}

// The screen shows only a link's label. The address is in the reply's Markdown,
// so each selected line is looked up there: in the reply it was selected in, or,
// when several were, in all of them, newest first.
async function withLinks($: Engine, text: string, requestId?: string) {
  const messages = await $.session.messages({ last: 400 })
  if ('deny' in messages) return text
  const own = messages.find(m => requestId !== undefined && m.uuid === requestId)
  const replies = own ? [own] : messages.filter(m => m.role === 'assistant').reverse()
  if (!replies.some(m => m.text.includes(']('))) return text
  const lines = replies.flatMap(m => m.text.split('\n').map(show))
  return text
    .split('\n')
    .map(line => {
      const body = line.trim().replace(BULLET, '')
      if (!body) return line
      for (const { text: source, links } of lines) {
        // A word or two can be in any reply by chance, so there it must be the whole line.
        if (!own && body.length < 16 && source.trim().replace(BULLET, '') !== body) continue
        for (let at = source.indexOf(body); at !== -1; at = source.indexOf(body, at + 1)) {
          const inside = links.filter(l => l.start >= at && l.end <= at + body.length)
          if (inside.length) return line.replace(body, () => addLinks(body, at, inside))
        }
        // Here without a link: the same words with one belong to another reply.
        if (!own && source.includes(body)) return line
      }
      return line
    })
    .join('\n')
}

async function put($: Engine, text: string, note = 'Copied', timeoutMs?: number) {
  const { isCopied } = await $.ui.copy({ text })
  say($, isCopied ? note : 'Could not copy', isCopied ? timeoutMs : undefined)
  return isCopied
}

async function copyDraft($: Engine, s: Selection) {
  const part = s.text.slice(from(s), to(s))
  const isPartial = part.match(LABEL)?.some(label => !pasted.has(label))
  const text = part.replace(LABEL, label => pasted.get(label) ?? label)
  return isPartial ? put($, text, 'Copied, but without what is inside [Pasted text]', 4000) : put($, text)
}

// Copies what was selected last: the draft's selection, or what the mouse selected.
async function copy($: Engine) {
  const mouse = await $.ui.selection()
  if (sel && (!mouse?.text || `${mouse.requestId ?? ''}:${mouse.text}` === sel.mouse)) return copyDraft($, sel)
  if (!mouse?.text) return false
  if (sel) await deselect($)
  // Tool output is copied as is: a file name there is not a link.
  const isTool = mouse.requestId?.startsWith('toolu_')
  return put($, isTool ? mouse.text : await withLinks($, mouse.text, mouse.requestId))
}

// Deletions the editor makes by a word or a line: Ctrl+W, Ctrl+U, Ctrl+K.
const isDeletion = (e: PromptEditInput) =>
  e.inputText === '' && (e.end > e.start || (e.key?.ctrl === true && ['w', 'u', 'k'].includes(e.key.key)))
const isShiftMove = (e: PromptEditInput) =>
  e.key?.shift === true && e.inputText === '' && e.start === e.end && ['left', 'right', 'home', 'end'].includes(e.key.key)
const isVertical = (e: UiKeyInput) => e.key === 'up' || e.key === 'down'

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
    const s = sel
    if (s && (await copyDraft($, s))) await clear($, s)
    return {}
  })

  on(
    'ui.key',
    { component: 'Prompt', key: ['backspace', 'delete', 'escape', 'left', 'right', 'up', 'down', 'home', 'end'] },
    async ($, e, next) => {
      if (e.shift && isVertical(e)) return (await extendVertically($, e.key === 'up')) ? {} : next(e)
      const s = sel
      // Shift with the other arrows moves the caret: `prompt.edit` takes it from there.
      if (!s || (e.shift && e.key !== 'backspace' && e.key !== 'delete')) return next(e)
      if (e.key === 'backspace' || e.key === 'delete') {
        await clear($, s)
        return {}
      }
      await deselect($)
      if ((e.key === 'left' || e.key === 'right') && !e.meta && !e.ctrl) {
        // As everywhere on a Mac: the caret goes to that end of the selection.
        await $.prompt.fill({ text: s.text, mode: 'replace', cursor: e.key === 'left' ? from(s) : to(s) })
        return {}
      }
      // Up and Down would recall history over the draft: here they only deselect.
      return e.key === 'escape' || isVertical(e) ? {} : next(e)
    },
  )

  on('prompt.edit', async ($, e, next) => {
    const s = sel?.text === e.text ? sel : undefined
    if (isShiftMove(e)) {
      const r = await next(e)
      const anchor = s?.anchor ?? e.cursor
      sel =
        r.text === e.text && r.cursor !== anchor
          ? { text: r.text, anchor, head: r.cursor, mouse: s?.mouse ?? (await mouseMark($)) }
          : undefined
      if (!sel) await $.prompt.paint({ decorations: [] })
      return { ...r, decorations: [...(r.decorations ?? []), ...(sel ? paint(sel) : [])] }
    }
    if (!sel) return next(e)
    // The box keeps paint on characters an edit leaves in place, so a new text
    // starting with the same letter would stay highlighted.
    await deselect($)
    // Typing or a short paste replaces the selection, Ctrl+W and the like delete it.
    if (!s || (!e.inputText && !isDeletion(e))) return next(e)
    return { ...replaced(s, e.inputText), decorations: [] }
  })

  // A large paste lands without `prompt.edit`, at the caret.
  on('prompt.change', async ($, e, next) => {
    const s = sel
    if (s && e.text !== s.text) {
      sel = undefined
      const added = e.text.length - s.text.length
      const at = e.cursor - added
      const isPaste = e.origin.kind === 'engine' && added > 0 && at >= 0
      if (isPaste && e.text.slice(0, at) + e.text.slice(e.cursor) === s.text)
        await $.prompt.fill({ ...replaced(s, e.text.slice(at, e.cursor)), mode: 'replace' })
    }
    // Numbers start over in a new chat, and history brings back other pastes.
    if (e.origin.kind === 'clear' || e.origin.kind === 'history') pasted.clear()
    else if (e.origin.kind === 'engine') await remember($, e.text)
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
