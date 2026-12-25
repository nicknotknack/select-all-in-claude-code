# Select all in Claude Code (Cmd+A for your prompt)

## Install

Paste this into Claude Code:

```
Install https://github.com/nicknotknack/select-all-in-claude-code for me. Follow INSTALL.md in that repo.
```

That's it. Your agent does the rest.

<img src="https://raw.githubusercontent.com/nicknotknack/select-all-in-claude-code/media/demo.gif" width="640" alt="Pressing Cmd+A in Claude Code selects the whole prompt, then typing replaces it">

### Manual install

Needs macOS and Claude Code 2.1.358 or later.

**1.** Install the plugin:

```sh
claude plugin marketplace add nicknotknack/select-all-in-claude-code
claude plugin install select-all@select-all
```

**2.** Add the keys to `~/.claude/keybindings.json`. If you already have the file, merge them in:

```json
{
  "bindings": [
    {
      "context": "Chat",
      "bindings": {
        "cmd+a": "command:selall",
        "cmd+c": "command:selcopy",
        "cmd+x": "command:selcut"
      }
    }
  ]
}
```

**3.** Add this to your Ghostty config:

```
keybind = super+a=unbind
keybind = super+key_a=unbind
keybind = performable:super+c=copy_to_clipboard:mixed
keybind = performable:super+key_c=copy_to_clipboard:mixed
```

**4.** Reload Ghostty with `Cmd+Shift+,` and restart Claude Code.

Other terminals, non-Latin layouts and config paths are in [INSTALL.md](INSTALL.md).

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
