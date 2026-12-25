# Select all in Claude Code

**Cmd+A for the Claude Code prompt.** Finally.

You typed 20 lines. You want to copy them. Cmd+A selects your whole terminal instead. Pain.

This fixes it.

## Install

Paste this into Claude Code:

```
Install https://github.com/nicknotknack/select-all-in-claude-code for me. Follow INSTALL.md in that repo.
```

That's it. Your agent does the rest.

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

## Good to know

- Tested in **Ghostty** on macOS. Should also work in kitty, WezTerm and iTerm2, but I haven't tried. Works for you? Open an issue and tell me.
- Cmd+A stops selecting the whole terminal screen. That's the trade.
- `[Pasted text #1]` copies as that label, not the text inside it.
- One small file. No dependencies. Nothing leaves your computer.
- The installer may warn that a hook "may rewrite every tool call". Claude Code says that when it can't check a plugin's code by itself. This one never touches tool calls: [read it](hooks/register.ts).

## Uninstall

```
Uninstall select-all-in-claude-code. Follow INSTALL.md in https://github.com/nicknotknack/select-all-in-claude-code
```

MIT
