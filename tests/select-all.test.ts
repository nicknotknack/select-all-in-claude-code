import type { On } from 'claude-code'
import { type Engine, expect, test } from 'claude-code/testing'

import { vertical } from '../hooks/register'

// The kit cannot press keys at the prompt (`ui.key`): Backspace, Escape and plain
// arrows are checked by hand in a real session.

type Mouse = { text: string; requestId?: string }
type Row = { role: 'user' | 'assistant'; text: string; toolUses: []; uuid?: string }

const LINK = '[docs](https://x.dev/docs)'
const reply = (text: string, uuid?: string): Row => ({ role: 'assistant', text, toolUses: [], uuid })

// Stands for the engine: a prompt box, a clipboard, the mouse and a transcript.
function engine(on: On, given: { draft?: string; cursor?: number; mouse?: Mouse; rows?: Row[]; clipboard?: string } = {}) {
  const draft = given.draft ?? ''
  const s = {
    text: draft,
    cursor: given.cursor ?? draft.length,
    mouse: given.mouse,
    copied: undefined as string | undefined,
    painted: [] as string[],
  }
  const show = (runs: readonly { start: number; end: number }[] = []) => {
    s.painted = runs.map(r => s.text.slice(r.start, r.end))
  }
  on('command.run', () => ({}))
  on('prompt.read', () => ({ value: { text: s.text, cursor: s.cursor } }))
  on('prompt.paint', (_, e) => {
    show(e.decorations)
    return { value: { isPainted: true, text: s.text, cursor: s.cursor } }
  })
  on('prompt.fill', (_, e) => {
    s.text = e.text
    s.cursor = e.cursor ?? e.text.length
    show(e.decorations)
    return { isFilled: true, text: s.text, cursor: s.cursor }
  })
  on('ui.selection', () => ({ value: s.mouse }))
  on('ui.copy', (_, e) => {
    s.copied = e.text
    return { value: { isCopied: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('session.messages', () => ({ value: given.rows ?? [] }))
  on('process.run', () => ({
    value: { stdout: given.clipboard ?? '', stderr: '', exitCode: 0, isStdoutTruncated: false, isStderrTruncated: false },
  }))
  on('prompt.edit', (_, e) => ({
    text: e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end),
    cursor: e.start + e.inputText.length,
  }))
  on('prompt.change', (_, e) => ({ text: e.text }))
  return s
}

const run = ($: Engine, command: 'selall' | 'selcopy' | 'selcut') => $.command.run({ command, args: '' } as never)

// The kit raises these two, its types leave them out.
type Box = { text: string; cursor: number; decorations?: { start: number; end: number }[] }
type Raise = { edit: (e: object) => Promise<Box>; change: (e: object) => Promise<unknown> }
const prompt = ($: Engine) => $.prompt as unknown as Raise
const change = ($: Engine, text: string, cursor: number) => prompt($).change({ text, cursor, origin: { kind: 'engine' } })

// One edit as the box raises it, its answer put back in the box.
async function edit($: Engine, s: ReturnType<typeof engine>, start: number, end: number, inputText = '', held?: object) {
  const r = await prompt($).edit({
    origin: { kind: 'composer' }, text: s.text, cursor: s.cursor, start, end, inputText, ...(held && { key: held }),
  })
  s.text = r.text
  s.cursor = r.cursor
  if (r.decorations) s.painted = r.decorations.map(d => r.text.slice(d.start, d.end))
}
const shiftTo = ($: Engine, s: ReturnType<typeof engine>, to: number) =>
  edit($, s, to, to, '', { key: to < s.cursor ? 'left' : 'right', shift: true })

test('Cmd+A paints the whole draft, Cmd+C copies it', async ($, on) => {
  const s = engine(on, { draft: 'one\ntwo' })
  await run($, 'selall')
  expect(s.painted).toEqual(['one\ntwo'])
  await run($, 'selcopy')
  expect(s.copied).toBe('one\ntwo')
  expect(s.text).toBe('one\ntwo')
})

test('Cmd+X cuts, Cmd+A in the empty box brings the draft back', async ($, on) => {
  const s = engine(on, { draft: 'hello' })
  await run($, 'selall')
  await run($, 'selcut')
  expect(s.copied).toBe('hello')
  expect(s.text).toBe('')
  await run($, 'selall')
  expect(s.text).toBe('hello')
})

test('typing replaces the selection', async ($, on) => {
  const s = engine(on, { draft: 'hello' })
  await run($, 'selall')
  await edit($, s, 5, 5, 'x')
  expect(s.text).toBe('x')
  expect(s.painted).toEqual([])
})

test('Ctrl+W, Ctrl+U and Ctrl+K delete the whole selection', async ($, on) => {
  const s = engine(on, { draft: 'one two' })
  for (const [name, start, end] of [['w', 4, 7], ['u', 0, 7], ['k', 7, 7]] as const) {
    s.text = 'one two'
    s.cursor = 7
    await run($, 'selall')
    await edit($, s, start, end, '', { key: name, ctrl: true })
    expect(s.text).toBe('')
  }
})

test('a large paste replaces the selection, wherever the caret was', async ($, on) => {
  const label = '[Pasted text #1 +29 lines]'
  const s = engine(on, { draft: 'one two', cursor: 3 })
  await run($, 'selall')
  s.text = `one${label} two`
  await change($, s.text, 3 + label.length)
  expect(s.text).toBe(label)
})

test('text inside a pasted block is copied, not its label', async ($, on) => {
  const clipboard = 'a\nb\nc'
  const s = engine(on, { draft: 'see [Pasted text #1 +2 lines]', clipboard })
  await change($, s.text, s.cursor)
  await run($, 'selall')
  await run($, 'selcopy')
  expect(s.copied).toBe(`see ${clipboard}`)
})

test('Shift+Left and Shift+Right select by character', async ($, on) => {
  const s = engine(on, { draft: 'hello' })
  await shiftTo($, s, 4)
  await shiftTo($, s, 3)
  expect(s.painted).toEqual(['lo'])
  await run($, 'selcopy')
  expect(s.copied).toBe('lo')
  await shiftTo($, s, 4)
  expect(s.painted).toEqual(['o'])
  await run($, 'selcut')
  expect(s.text).toBe('hell')
  expect(s.cursor).toBe(4)
})

test('typing over a part keeps the rest', async ($, on) => {
  const s = engine(on, { draft: 'one two', cursor: 0 })
  await shiftTo($, s, 3)
  await edit($, s, 3, 3, 'six')
  expect(s.text).toBe('six two')
  expect(s.cursor).toBe(3)
})

test('Shift+Up and Shift+Down keep the column and stop at the ends', () => {
  const text = 'abcd\nef\n\nghij'
  expect(vertical(text, 12, true)).toBe(8)
  expect(vertical(text, 7, true)).toBe(2)
  expect(vertical(text, 3, true)).toBe(0)
  expect(vertical(text, 4, false)).toBe(7)
  expect(vertical(text, 5, false)).toBe(8)
  expect(vertical(text, 8, false)).toBe(9)
  expect(vertical(text, 10, false)).toBe(13)
  expect(vertical('', 0, true)).toBe(0)
  expect(vertical('\nab', 0, false)).toBe(1)
  expect(vertical('\nab', 2, true)).toBe(0)
})

test('a newer mouse selection wins over the draft, an older one does not', async ($, on) => {
  const s = engine(on, { draft: 'draft', mouse: { text: 'old' } })
  await run($, 'selall')
  await run($, 'selcopy')
  expect(s.copied).toBe('draft')
  s.mouse = { text: 'new' }
  await run($, 'selcopy')
  expect(s.copied).toBe('new')
})

test('a link is looked up only in the reply it was selected in', async ($, on) => {
  const rows = [reply(`Read ${LINK}.`, 'm1'), reply('The docs are fine.', 'm2')]
  const s = engine(on, { mouse: { text: 'docs', requestId: 'm2' }, rows })
  await run($, 'selcopy')
  expect(s.copied).toBe('docs')
  s.mouse = { text: 'docs', requestId: 'm1' }
  await run($, 'selcopy')
  expect(s.copied).toBe(LINK)
})

test('a link is found after the same word in plain text', async ($, on) => {
  const rows = [reply(`The docs moved: ${LINK}`, 'm1')]
  const s = engine(on, { mouse: { text: 'docs', requestId: 'm1' }, rows })
  await run($, 'selcopy')
  expect(s.copied).toBe(LINK)
})

test('a selection across replies keeps its links', async ($, on) => {
  const rows = [reply(`- Read ${LINK} and [api](https://x.dev/a_(b)) first`), reply('Then **run** `make`.')]
  const s = engine(on, { mouse: { text: '  • Read docs and api first\n⏺ Then run make.\ndocs' }, rows })
  await run($, 'selcopy')
  expect(s.copied).toBe(`  • Read ${LINK} and [api](https://x.dev/a_(b)) first\n⏺ Then run make.\ndocs`)
})
