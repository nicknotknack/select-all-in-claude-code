# Select all in Claude Code (Cmd+A for your prompt)

## Install

Paste this into Claude Code:

```
Install https://github.com/nicknotknack/select-all-in-claude-code for me. Follow INSTALL.md in that repo.
```

That's it. Your agent does the rest.

<img src="https://raw.githubusercontent.com/nicknotknack/select-all-in-claude-code/media/demo.gif" width="640" alt="Pressing Cmd+A in Claude Code selects the whole prompt, then typing replaces it">

**Cmd+A not working in Claude Code?** You typed 20 lines, you want to copy or delete them, and Command+A selects your whole terminal instead. Pain.

This plugin fixes it. Cmd+A selects your prompt. Just your prompt.

✅ Tested on a Mac, in **Ghostty**.

## What you get

| Press | What happens |
|---|---|
| `Cmd+A` | selects your whole prompt |
| then `Cmd+C` | copies it |
| then `Cmd+X` | cuts it |
| then `Backspace` | deletes it |
| then just type | replaces it |
| then `Esc` | never mind |
| `Cmd+A` in an empty prompt | brings back the one you just deleted |

## FAQ

**Why does Cmd+A select the whole terminal in Claude Code?**
Ghostty takes the shortcut before Claude Code sees it, and Claude Code has no select all of its own. This adds one.

**What about Ctrl+A?**
In Claude Code, Ctrl+A jumps to the start of the line. This plugin leaves it alone and uses Cmd+A.

**Can I still select the whole terminal screen with Cmd+A?**
No. That's the trade.

**Does it copy pasted blocks like `[Pasted text #1]`?**
Yes, on a Mac: `Cmd+A`, `Cmd+C` copies the text inside, not the label. Images stay as `[Image #1]`. Blocks pasted before a plugin reload or brought back from history are copied as labels.

**Does it copy links from Claude's replies?**
Yes. Select a reply with the mouse and press Cmd+C: links are copied as Markdown, `[name](address)`, not just the name. Links inside tables may be copied without the address.

**Does it work in kitty, WezTerm or iTerm2?**
It should, but nobody has tested it yet. Tried it? Open an issue and tell us.

**What does it install?**
One small file. No dependencies. Nothing leaves your computer.

## Contributing

Want to make this tool better? We appreciate any pull request. Bugs and ideas go to [issues](https://github.com/nicknotknack/select-all-in-claude-code/issues).

## Uninstall

```
Uninstall the select-all plugin. Follow INSTALL.md in https://github.com/nicknotknack/select-all-in-claude-code
```

MIT
