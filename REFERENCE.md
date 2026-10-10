# Vim Mode Reference

A Vim compatibility layer for ttt, implemented entirely as a Lua plugin.
Tracks [issue #386](https://github.com/eugenioenko/ttt/issues/386).

> **Requires ttt 1.1.0 or newer.** The plugin depends on core changes that ship
> in 1.1.0 — the key interceptor's precedence over Escape (needed to leave
> insert mode) and the `ttt.command_line` API (needed for `:` and `/`). On
> older builds Esc will not return you to normal mode and the command line will
> not open.

**Which keys are supported, and how well they are tested, lives in
[SPEC.md](SPEC.md).** This document covers how the supported features behave
where that differs from what the key name suggests, why the known gaps exist,
and the design constraints anyone changing `init.lua` needs to know.

## Configuration

Settings live in `settings.json` under a `vim` object and are read through the
`ttt.settings` API (the manifest requests the `settings` permission with a
`vim.enabled` / `vim.clipboard` allowlist). Missing keys fall back to the
default, so an absent `vim` object leaves everything at its default.

| Key | Type | Default | Effect |
|---|---|---|---|
| `vim.enabled` | bool | `true` | When `false`, the plugin starts with Vim mode **off**. It can still be toggled on from the command palette (`Vim: Enable Vim Mode` / `Vim: Toggle Vim Mode`). |
| `vim.clipboard` | bool | `false` | When `true`, every unnamed yank/delete (a plain `y`, `d`, `x`, …) is also mirrored to the system clipboard, reusing the same `editor.copy` path as the `"+` / `"*` registers. When `false`, only explicit `"+` / `"*` touch the clipboard. |

Example:

```json
{
  "vim": { "enabled": true, "clipboard": true }
}
```

**`vim.timeoutlen` is intentionally not supported.** The dispatcher has no
pending-key timer — multi-key sequences (`gg`, `dw`, `]c`, …) resolve on the
next key, not on a timeout — so a timeout length would be a no-op. There is
nothing to configure.

Commands: `Vim: Toggle Vim Mode`, `Vim: Enable Vim Mode`, `Vim: Disable Vim Mode`.

## Behaviour

### Modes and keys

Leaving insert mode steps the cursor one column left and clamps it onto a
character, as Vim does. Printable keys in normal mode are swallowed, never
typed. Every motion accepts a `{count}` prefix.

Normal mode overrides `Ctrl-D`, `Ctrl-U`, `Ctrl-E`, `Ctrl-F`, `Ctrl-Y`,
`Ctrl-A`, `Ctrl-X` and `Ctrl-R`, which core binds to `multicursor.selectNext`,
`editor.autocomplete`, `editor.redo`, `search.find`, `editor.selectAll`,
`editor.cut` and `search.replace`. `Ctrl-V` (`editor.paste`) is overridden the
same way, for visual block mode, and `Ctrl-W` (`tab.close`) is a prefix. Those
commands remain reachable from insert mode, the menus, the command palette, and
with Vim mode disabled. Close-tab also stays on the tab bar.

### Operators and motions

Full `{count}{operator}{count}{motion|textobject}` composition — the two counts
multiply, so `2d3w` deletes six words. Every motion is a valid operator target,
including `f`/`t`, marks and `/` searches.

Exclusive/inclusive is modelled explicitly, so `dw` stops before the character
it lands on while `de`, `d$`, `dfx` and `d%` include it, and `dtx` excludes the
target. Both of Vim's exclusive-motion adjustments are implemented (a motion
ending in column 1 backs up to the end of the previous line, and becomes
linewise when it started at or before the first non-blank), which is what makes
`d}` delete whole paragraph lines. `cw` on a non-blank behaves like `ce`, and a
`w` motion whose last word ends a line stops there instead of eating the
newline.

A motion that fails aborts the operator, as in Vim: `dk` on line 1, `cb` at the
start of the buffer, `c;` with no previous find and a counted `{` from the top
paragraph change nothing. A failed find also discards a pending `"{reg}` prefix.

`>`, `<` and `=` are always linewise. `D`, `C` and `Y` are `d$`, `c$` and `y$`.

### Text objects

Text objects are valid after an operator and in visual mode. After an operator,
`"` is the quote object rather than a register prefix, so `d"` is `da"`.

Bracket objects nest and span lines, and take a count (`d2i(` reaches the
enclosing pair). When the cursor is before the block on the same line, the
object scans forward to it, as Vim does. An inner block whose open brace ends a
line and whose close brace starts one becomes linewise, which is what makes
`di{` clear a code body without leaving a blank line.

Counted `iw`/`aw` cross line breaks with Vim's odd/even rule: white space and
words alternate as separate chunks for `iw`, and punctuation runs are their own
chunk. A counted `ap` that runs past the last paragraph deletes nothing.

Sentences (`(`, `)`, `is`, `as`) use a whole-buffer scan. Blank lines end a
sentence and are themselves the next sentence start, an ellipsis always ends
one, and a single period followed by a lowercase word is an abbreviation.

### Visual modes

The same mode key again exits visual mode; a different one switches mode and
keeps the anchor. Visual mode is *inclusive*, so `vwd` deletes the character
`w` lands on, unlike normal-mode `dw`. `p` replaces the selection with the
register, and the replaced text becomes the new unnamed register.

A text object *sets* the selection to the object, so `viw` selects a word and
`vipd` deletes a paragraph. A linewise object switches the mode to
`-- VISUAL LINE --`.

Blockwise `I`, `A` and `c` place a cursor on every row and hand typing to ttt's
native multi-cursor path, so the whole thing — the block edit plus everything
typed before `Esc` — is a single undo step. Rows too short to reach the block's
left edge are skipped rather than padded.

### Registers

A register holds text plus a *kind* — charwise, linewise or blockwise. A
linewise register pastes onto a new line below / above, a charwise one after /
before the cursor, and a blockwise one re-inserts its rectangle (padding short
rows with spaces and creating lines past the end of the buffer).
`"{register}` prefixes an operator, a `p` / `P`, or a visual-mode operator.

| Register | Meaning |
|---|---|
| `""` | Unnamed — every yank and delete lands here |
| `"a`–`"z` | Named. `"A`–`"Z` *append* to the same slot. |
| `"0` | The last yank, untouched by deletes |
| `"1`–`"9` | The delete ring: each linewise or multi-line delete shifts it down |
| `"-` | The last small (single-line, charwise) delete |
| `"_` | Blackhole — writes are discarded and the unnamed register is left alone |
| `"+` `"*` | System clipboard (see the gaps below) |

### Marks

Marks are settable and jumpable from visual mode too, where a jump extends the
selection. Line numbers are kept correct across edits: an insert or delete above
a mark shifts it, and a mark inside a deleted span collapses onto the start of
that span. Backtick marks are exclusive charwise operator targets, `'` marks
linewise.

### Macros

Recording captures canonical *tokens*, the same normalized form `token_of()`
produces, so a replay is literally "feed the tokens back through the dispatcher".
A replay is not itself recorded, recursion is capped at a depth of 10, and a
20000-key budget stops a macro that loops without recursing. Each operation in a
replay is its own undo step, as in Vim.

### Dot repeat

`.` repeats the last buffer-changing command, and `{count}.` re-runs it with a
new count. It replays a *resolved payload* — operator, target (motion, text
object, find, mark or doubled key), count, register and any text typed in insert
mode — rather than replaying keystrokes, so `.` is always exactly one undo step.
A yank changes nothing, so it leaves `.` armed with the previous change rather
than disarming it.

Counts on insert-entry commands work off the same change log: `3i`, `5a` and
`3o` type their text once and repeat it on `Esc`, all inside one undo step.

### Search

The cursor previews the first match as you type; `Enter` confirms, `Esc`
restores the position you started from. The preview only moves the cursor and
scrolls; it never edits the buffer. `n` / `N` wrap and say so
(`search hit BOTTOM, continuing at TOP`). An empty pattern reuses the last one.

A search is an ordinary exclusive charwise motion, so `d/pat` is a valid
operator target, and `.` repeats it against the *next* match, as in Vim.

Matches are highlighted editor-wide through `editor.set_search` (feature
detected, so older ttt builds skip highlighting); `:noh` clears them. Search is
case sensitive by default; `\c` anywhere in the pattern makes that one search
case insensitive, `\C` forces it back on.

### Ex commands

`:{n}`, `:$` and `:.` jump to a line; a bare range lands on its last address, so
`:1,5` goes to line 5. Relative paths in `:w` and `:e` are resolved against the
**directory of the file being edited**, not the process working directory — ttt
is normally launched from somewhere else entirely.

### Substitution

`:[range]s{delim}{pattern}{delim}{replacement}{delim}[flags]`. The delimiter is
whatever character follows the `s`, so `:s#a#b#` works as well as `:s/a/b/`.
Ranges are none (the current line), `%`, `{n}`, `{n},{m}` and `.,$`. Flags are
`g`, `i` and `c`; with `c` the command line becomes the prompt, and a single
`y`, `n`, `a` or `q` answers it — no Enter needed.

A whole run is **one undo step**, however many lines it touched: `:%s/a/b/g`
across a thousand lines undoes with a single `u`. With `c`, every match is
located up front and nothing is written until the last answer is in, so the
confirmed run is atomic too.

In the replacement, `&` and `\0` stand for the whole match, `\1`–`\9` for the
groups, and `\&` `\\` for literal `&` and `\`.

#### Which regex subset is supported

**Vim regexes are not Lua patterns, and Lua patterns are not a regex engine.**
Rather than silently misreading a pattern, anything that cannot be represented
is *rejected* with a message. What is translated:

| Vim | Meaning |
|---|---|
| `.` `*` `^` `$` | Any character, zero-or-more, start-of-line, end-of-line |
| `[abc]` `[^abc]` `[a-z]` | Character class, including `\d`-style escapes inside it |
| `\+` | One or more |
| `\?` `\=` | Zero or one |
| `\( \)` | Capture group — but a Lua group **cannot be quantified**, so it is only useful for capturing, never as `\(ab\)\+` |
| `\d \D \s \S \a \A \l \L \u \U \x \X \o` | Character classes |
| `\w \W` | Word character, Vim's definition (`[A-Za-z0-9_]`) |
| `\n \t \e` | Literal control characters |
| `\c` `\C` | Force case insensitive / sensitive for this pattern |
| `\< \>` | Word boundary, **only at the very start / end of the pattern** |
| `( ) + ? { } \| ~ &` | Literal, as in Vim's default "magic" mode |

Rejected with an error, never guessed at:

- `\|` alternation
- `\{n,m}` counted repeats
- `\@=` `\@!` and the rest of the lookaround family
- `\%(` groups, `\zs`, `\ze`
- `\<` or `\>` anywhere except the pattern edges
- a replacement containing `\r` or `\n` (a substitution cannot split a line)

Two further deviations worth knowing:

- **`\<` / `\>` are not compiled into the pattern.** gopher-lua has no `%f`
  frontier pattern, so the boundary is checked against the neighbouring byte
  after a match is found. That is why they only work at the edges. `*` and `#`
  use the same mechanism, so they are reliably whole-word.
- **Empty matches are skipped.** Vim would accept them; here they are useless
  for `n` and dangerous for `:s`.

### Editor integration

Everything here delegates to a core command: `gt`/`gT` → `tab.next`/`tab.prev`,
`za`/`zR`/`zM` → `fold.toggle`/`fold.expandAll`/`fold.collapseAll`,
`Ctrl-W w`/`Ctrl-W W` → `focus.nextGroup`/`focus.prevGroup`, `]c`/`[c` →
`diff.nextHunk`/`diff.prevHunk`, `]f`/`[f` → `changes.nextFile`/`changes.prevFile`.

`]c` / `[c` jump between changed hunks in the current file (the git-gutter
`LineChanges`); with the gutter disabled or the file untracked they are silent
no-ops. `]f` / `[f` cycle through the files in the Changes panel, wrapping
around. Keys with **no core equivalent are deliberately absent** rather than
approximated (see the gaps below).

## Known gaps

### Needs ttt core

- **`Ctrl-B` does not reach the plugin.** Core registers it as a *force key*
  for `sidebar.toggle`, and force keys are checked before the plugin key
  interceptor by design (`internal/ui/root.go`). `PgUp` is the equivalent. The
  binding is still in the motion table, so rebinding `sidebar.toggle` makes
  `Ctrl-B` work.
- **`zo` / `zc` are not implemented.** Core registers `fold.toggle`,
  `fold.expandAll` and `fold.collapseAll`, but no open-only or close-only
  command, and mapping both `zo` and `zc` onto a toggle would be wrong.
- **`Ctrl-W` splits are not implemented.** ttt has no editor split or window
  model; `ContentSplit` is a fixed editor/bottom-panel layout. Only the two
  focus-cycling commands have a genuine analogue.
- **`:q` quits the editor rather than closing a window.** ttt has no window
  model, and `editor.quit` is the command that already prompts on unsaved
  changes. `:q!` goes through `ttt.quit()`, since no force-quit command is
  registered.
- **`:w {file}` is scoped to the workspace roots.** It goes through
  `ttt.fs.write`, and `PluginFilesystemAPI` refuses any path outside a workspace
  folder (`internal/app/plugin_api.go`). Opening a bare *file* rather than a
  folder therefore leaves `:w {file}` with nowhere to write. There is no core
  command that saves to a supplied path — `file.saveAs` opens its own dialog and
  cannot be given one, because `command.Command.Handler` is `func()` and takes
  no arguments.
- **`"+` / `"*` cannot read or write text directly.** There is no clipboard
  binding in the plugin Lua API (`internal/core/clipboard` exists on the Go side
  but is not exposed), so `"+y` selects the range and runs `editor.copy`, and
  `"+p` positions the cursor and runs `editor.paste`. Two consequences: the
  clipboard carries no register kind, so `"+p` pastes whatever core makes of the
  text rather than honouring linewise/blockwise; and `{count}"+p` is one undo
  step per repetition, because core opens its own transaction and undo groups do
  not nest. The `vim.clipboard` setting routes plain unnamed yanks/deletes
  through this same `editor.copy` path, so it inherits the same limitations.
- **The character under the cursor is not painted in a forward charwise
  selection.** ttt renders a selection as `Selection.Start` .. *live cursor*
  (`internal/core/selection`), so the anchor is the only value the plugin can
  choose. Keeping the real cursor on the Vim cursor means a forward range paints
  `[anchor, cursor)` and the cursor block itself stands in for the last
  character. A *backward* selection has no such problem — the anchor is shifted
  one column right and the range is exactly Vim's. Operators are unaffected:
  `visual_range()` is always inclusive.
- **`Ln, Col` is not the Vim cursor in `V` and `Ctrl-V` modes.** Linewise
  parks the real cursor at the end (or start) of the outer line so the whole
  line highlights, and blockwise draws its rows with `add_cursor`. The true Vim
  cursor is kept in Lua, so motions and operators are correct; only the status
  bar reading differs.
- **`G` can land one line past Vim.** ttt's buffer always carries a trailing
  empty line, so `G` reaches it where Vim stops on the last content line
  (`tests/fuzz/FINDINGS.md` F1).

### Plugin-side, not done yet

- **`:s` cannot add or remove lines.** The replacement is applied with
  `editor.set_line`, so `\r` in a replacement is rejected rather than splitting
  the line.
- **`:s` with an empty pattern reuses the last *search* pattern**, not the last
  *substitute* pattern, and `~` in a replacement is a literal tilde rather than
  the previous replacement.
- **`/`, `?`, `n`, `N` and `:` are normal-mode only.** In visual mode they fall
  through; Vim would extend the selection to the match and prefill `:'<,'>`.
- **Only `{n}`, `.`, `$` and `%` are valid addresses.** `:/pat/`, `:'a,'b`,
  `:+3` and `:-2` are not parsed.
- **Blockwise `A` does not pad short rows.** Vim fills with spaces out to the
  block's right edge; here the append clamps to the end of the row.
- **Text objects replace the selection rather than growing it.** `viw` selects
  the word; repeating `iw` re-selects the same word instead of extending to the
  next one.
- **`.` does not repeat a visual-mode operator.** Vim re-applies it to a
  same-sized region from the cursor; here a visual operator records no payload,
  so `.` keeps repeating the last normal-mode change instead.
- **A macro only replays keys the plugin owns.** Pass-through keys (arrows,
  `Ctrl-S`, chords) are recorded but do nothing on replay, because the replay
  feeds tokens to the plugin dispatcher rather than to the terminal. Text typed
  in insert mode *is* replayed — the dispatcher inserts it directly.
- **An insert session containing an unrepeatable key is not repeatable.** Arrow
  keys or a paste inside insert mode mark the session dirty, and `.` then keeps
  the previous change rather than repeating a half-known one.
- **Marks are not per-buffer and uppercase marks are not global.** `m{A-Z}` sets
  a mark in the same table as `m{a-z}`; switching tabs does not switch marks.
- **A mark inside deleted text collapses rather than being invalidated.** Vim
  drops such a mark; here it moves to the start of the deleted span.
- **`o` / `O` do not autoindent.** They open a column-1 line, matching vanilla
  Vim without `autoindent`.
- **`==` is a heuristic, not an indent engine.** ttt has none, so `==` copies
  the previous non-blank line's (space) indent, adds one shiftwidth if that line
  ends with `{`/`(`/`[`/`:`, and removes one if this line starts with a closing
  bracket.
- **Shiftwidth is hardcoded to 4 spaces.** Reading `editor.tabSize` needs it in
  the manifest's `settings_keys` allowlist. The manifest requests `settings`,
  but scoped to `vim.enabled` / `vim.clipboard` only, so `editor.tabSize` is
  still out of reach — wiring it is a separate change.
- **`it` / `at` scan a 500-line window** around the cursor rather than the whole
  buffer, to keep the key-press path bounded. Tags nested further apart than
  that are not found.
- **Sentence motions and objects flatten the whole buffer on every keypress.**
  Fine for normal files, potentially laggy on very large ones.
- **Even `iw` counts of 22 or more that cross a line can be one position off.**
  Vim's own walk stutters at line breaks (`tests/fuzz/FINDINGS.md` C5).

### Intentional differences

- **`Y` is `y$`, not `yy`.** ttt follows Neovim's default rather than Vim's, so
  `Y` lines up with `D` and `C`.
- **`cc` / `S` always preserve indentation**, where Vim only does so with
  `autoindent` set.
- **`{n}gt` moves forward {n} tabs** instead of jumping to tab {n}.

## Design notes

**Single file.** The plugin sandbox strips `package.loaders` down to the preload
loader (`internal/plugin/sandbox.go`), so a plugin cannot `require` sibling
`.lua` files. `init.lua` is therefore one file, organized into delimited
sections.

**Key normalization.** `key.press` delivers `{key, rune, mod}`. Ctrl+letter
arrives with *both* `key="Ctrl-D"` and `mod="ctrl"`, so `token_of` normalizes
off the key name first. Canonical tokens: runes keep case (`g` vs `G`), named
keys lowercase (`esc`), control keys collapse to `ctrl-d`.

**Pass-through discipline.** The core key interceptor sits above Escape
handling and chords (`internal/ui/root.go`), so this plugin must return `false`
for every key it does not own — otherwise it silently breaks global bindings.
Two rules follow from that:

- Esc is passed through when there is nothing Vim-side to cancel, so core
  `EscapeDismissers` still run.
- Core skips the interceptor while a chord is in flight, so `ctrl+k s` and
  friends keep working without the plugin needing to know about chords.

**Cursor semantics.** Normal mode puts the cursor *on* a character, so columns
clamp to `#line`; insert mode allows one past the end. `leave_insert()` runs on
the insert → normal transition: it records the position for `gi`, steps the
cursor one column left the way Vim does, then clamps.

**Undo atomicity.** Every Vim operation is exactly one undo step — `3x` undoes
as one `u`. Each edit is bracketed by `editor.begin_undo_group()` /
`end_undo_group()`. Undo transactions do **not** nest: `BeginTransaction` resets
the transaction start index (`internal/core/undo/undo.go`), so a second `begin`
mid-operation silently drops everything before it from the group. Commands that
edit *and then* enter insert mode (`o`, `C`, `s`, `S`, `gi`) therefore open the
group themselves and let `leave_insert()` close it on `Esc`, which is what makes
`o` + typing + `Esc` a single undo.

**`o` on the last line.** `PluginEditorAPI.Insert` rejects `line >= len(Lines)`
(`internal/app/plugin_api.go`), so `o` cannot address the line *after* the last
one. It appends `"\n"` at the end of the current line instead, which produces
the same buffer.

**Marks ride on an editor shim.** There is no buffer-change event to hang mark
adjustment off, so `init.lua` wraps `editor.insert`, `editor.replace` and
`editor.set_line` in a table that forwards everything else to the real module
through `__index`. The wrappers shift mark line numbers by the newline delta of
the edit and record the `.` mark. The module itself is never mutated, so no
other plugin sees the override.

**Cursor writes scroll.** `set_cursor` calls `EnsureCursorVisible` on the Go
side, so every scrolling routine moves the cursor *first* and calls `scroll_to`
*last* — the other order gets silently undone.

**gopher-lua does not swap.** Multiple assignment is *not* simultaneous when a
target also appears on the right-hand side: `a, b = b, a` evaluates to `b, b`,
and `sl, sc, el, ec = el, ec, sl, sc` to `el, ec, el, ec`. This is a gopher-lua
register-allocation bug, not a Lua semantic — real Lua 5.1 swaps correctly. Every
swap in `init.lua` therefore goes through explicit temporaries. It is a silent
wrong-answer bug, so treat any `x, y = y, x` in a ttt plugin as broken.

**200 locals per function.** The main chunk is a single Lua function, and Lua
5.1 allows at most 200 local variables in one — `init.lua` is now within a
handful of slots of that ceiling. Phase 6 is therefore wrapped in a `do ... end`
block, which releases its registers at `end`, and re-exports the handful of
names the dispatcher needs through one `vim6` table. Without it the whole file
fails to load with `compile error: too many local variables`, which surfaces as
the plugin simply not being there — no status indicator, every key passed
through. Future phases should follow the same pattern.

**Lua 5.1.** gopher-lua implements 5.1 — no `%g` character class, no `goto`.
Errors thrown inside a `key.press` listener are swallowed and the key falls
through, which reads exactly like "the plugin ignored my key". Suspect a Lua
error first when a binding mysteriously does nothing.

## Development

See the README for how `npm test` and `npm run fuzz` resolve a ttt binary. A
manual probe:

```sh
bin/ttt --size 100x30 --plugin /abs/path/to/ttt-vim/init.lua /abs/path/file.txt \
  --exec "wait 300; type ihello; key esc; wait 100; screenshot /tmp/s.txt; quit"
```

If this checkout lives inside a plugin directory ttt scans (e.g.
`~/.config/ttt/plugins/ttt-vim`), ttt also auto-discovers it and raises a
one-time permission dialog — for the *discovered* copy, which is a second
instance alongside the `--plugin` one. That modal swallows every keystroke, so
a manual `--exec` probe launched from a scanned directory looks like the plugin
is ignoring keys. Launch probes from a scratch directory (with absolute
`--plugin` and file paths) to avoid it; the test suite runs from `tests/`,
which ttt does not scan.
