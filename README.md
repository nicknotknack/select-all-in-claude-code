# Select all in Claude Code (Cmd+A for your prompt)

## Install

Paste this into Claude Code:

```
Install https://github.com/nicknotknack/select-all-in-claude-code for me. Follow INSTALL.md in that repo.
```

That's it. Your agent does the rest.

<img src="https://raw.githubusercontent.com/nicknotknack/select-all-in-claude-code/media/demo.gif" width="640" alt="Pressing Cmd+A in Claude Code selects the whole prompt, then typing replaces it">

### Manual install

No agent, just your terminal. Needs macOS 15+, Ghostty and Claude Code 2.1.358 or later.

**1. Plugin**

```sh
claude plugin marketplace add nicknotknack/select-all-in-claude-code
claude plugin install select-all@select-all
```

**2. Keys** (keeps your other shortcuts, saves a backup next to the file)

```sh
f=~/.claude/keybindings.json
[ -s "$f" ] && cp "$f" "$f.bak" || echo '{"bindings":[]}' > "$f"
jq '.bindings |= (map(select(.context != "Chat")) + [{context: "Chat", bindings: ((map(select(.context == "Chat").bindings) | add // {}) + {"cmd+a": "command:selall", "cmd+c": "command:selcopy", "cmd+x": "command:selcut"})}])' "$f" > "$f.tmp" && cat "$f.tmp" > "$f"; rm -f "$f.tmp"
```

**3. Ghostty** (lets Cmd+A through to Claude Code)

```sh
d="$HOME/Library/Application Support/com.mitchellh.ghostty"
for g in "$d/config.ghostty" "$d/config" ~/.config/ghostty/config.ghostty ~/.config/ghostty/config; do [ -f "$g" ] && break; done
mkdir -p "$(dirname "$g")"; [ -f "$g" ] && cp "$g" "$g.bak"
printf '\nkeybind = %s' super+a=unbind super+key_a=unbind performable:super+c=copy_to_clipboard:mixed performable:super+key_c=copy_to_clipboard:mixed >> "$g"; echo >> "$g"
```

**4.** Press `Cmd+Shift+,` in Ghostty and restart Claude Code. Done.

Other terminals and non-Latin layouts: [INSTALL.md](INSTALL.md).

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
