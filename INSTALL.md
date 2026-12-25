# Install guide for AI agents

You are installing a Claude Code plugin that adds Cmd+A to the prompt. It needs three things: the plugin, key bindings, and a terminal that lets Cmd+A through.

Before you edit a config file, back it up. Change only what is listed here and keep everything else in the file.

Requires macOS and Claude Code 2.1.358 or later, the version it was tested on (`claude --version`). If it is older, run `claude update` first.

## 1. Plugin

```sh
claude plugin marketplace add nicknotknack/select-all-in-claude-code
claude plugin install select-all@select-all
```

## 2. Key bindings

Merge these into the `Chat` context of `~/.claude/keybindings.json`. Create the file if it does not exist. If one of these keys is already bound to something else, ask the user first.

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

If the user also types in a non-Latin layout, bind the letters that sit on the same A, C and X keys too. For Russian and Ukrainian (all Cyrillic letters):

```json
"cmd+ф": "command:selall",
"cmd+с": "command:selcopy",
"cmd+ч": "command:selcut"
```

## 3. Terminal

The terminal must pass Cmd+A to Claude Code instead of using it itself.

**Ghostty** (tested). Use the config file that already exists:

- `~/Library/Application Support/com.mitchellh.ghostty/config.ghostty`
- `~/Library/Application Support/com.mitchellh.ghostty/config`
- `~/.config/ghostty/config.ghostty`
- `~/.config/ghostty/config`

Skip the lines that are already there. Remove any `select_all` binding for `super+a` or `super+key_a`, and any `copy_to_clipboard` binding for `super+c` or `super+key_c`. Then add:

```
keybind = super+a=unbind
keybind = super+key_a=unbind
keybind = performable:super+c=copy_to_clipboard:mixed
keybind = performable:super+key_c=copy_to_clipboard:mixed
```

`performable:` keeps normal Cmd+C working when text is selected with the mouse.

Shift+arrows need nothing: Ghostty passes them on by default. If the user has their own `shift+arrow_…` bindings, tell them those keys will not select in the prompt.

Check it with `/Applications/Ghostty.app/Contents/MacOS/ghostty +validate-config`.

**Other terminals** (not tested). The terminal must support the Kitty keyboard protocol, with the protocol turned on. Free Cmd+A, and let Cmd+C through when the terminal has nothing selected. Look up how in that terminal's docs. If it cannot be done, say so.

## 4. Tell the user

1. Reload the terminal config (Ghostty: `Cmd+Shift+,`).
2. Restart Claude Code, or run `/reload-plugins` in open sessions.
3. Type something and press Cmd+A, then Shift+Left.

## Uninstall

1. `claude plugin uninstall select-all@select-all`
2. `claude plugin marketplace remove select-all`
3. Remove the `selall`, `selcopy` and `selcut` bindings from `~/.claude/keybindings.json`.
4. Remove the four Ghostty lines from step 3.
