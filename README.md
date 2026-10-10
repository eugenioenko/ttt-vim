# ttt-vim

A Vim compatibility layer for the [ttt](https://github.com/eugenioenko/ttt)
editor, implemented as a single Lua plugin. Modal editing, the operator ×
motion × text-object grammar, visual modes, registers, marks, macros,
dot-repeat, a `:` command line, and `/` search.

Originally built in [ttt#386](https://github.com/eugenioenko/ttt/issues/386).

> **Requires ttt 1.1.0 or newer.** The plugin depends on core additions in 1.1.0
> — the key interceptor's precedence over Escape (needed to leave insert mode)
> and the `ttt.command_line` API (needed for `:` and `/`). On older builds Esc
> will not return you to normal mode and the command line will not open. The
> manifest declares `api: 2`, so an older editor refuses to load it rather than
> running it half-broken.

## What's supported

The goal is full Vim parity. [SPEC.md](SPEC.md) is the per-key checklist
(implemented, unit tested, fuzz tested); this is the overview.

### Modes

`i`/`a`/`I`/`A`/`gI`/`o`/`O` enter insert, `R` replace, `gi` resumes insert where it
was last left, `Esc`/`Ctrl-[` return to normal. Printable keys are swallowed in
normal mode, never typed.

Insert mode handles `Ctrl-W` (delete word), `Ctrl-U` (delete the inserted line
prefix), `Ctrl-H` (backspace), `Ctrl-T`/`Ctrl-D` (indent/dedent), and `Ctrl-R`
followed by a register. `Ctrl-O` runs one complete normal command and resumes
insertion; `Ctrl-C` exits without expanding a counted insertion.

### Motions

Every motion accepts a `{count}` prefix. `h` `j` `k` `l` (with sticky goal
column), `w`/`W`/`b`/`B`/`e`/`E`/`ge`/`gE`, `0` `^` `$` `g_`, `gg`/`G` (with
`{n}gg`/`{n}G`), `f`/`F`/`t`/`T` + `;`/`,`, `%` bracket match, `{`/`}`
paragraphs, `H`/`M`/`L`, `Ctrl-D`/`Ctrl-U`/`Ctrl-F`/`Ctrl-B`, `PgUp`/`PgDn`,
`Ctrl-E`/`Ctrl-Y`, `zz`/`zt`/`zb` and `z.`/`z<CR>`/`z-`, unclosed bracket
motions `[(`/`])`/`[{`/`]}`, and jump-list navigation `Ctrl-O`/`Ctrl-I`.

### Operators

Full `{count}{operator}{count}{motion|textobject}` composition — the two counts
multiply, so `2d3w` deletes six words. `d` `c` `y`, `>` `<` `=`, `gu` `gU`
`g~`, doubled forms (`dd` `cc` `yy` `>>` `<<` `==`, `guu` `gUU` `g~~`), and the
`D` `C` `Y` shorthands. Exclusive/inclusive is modelled explicitly (`dw` stops
before the character it lands on; `de`, `d$`, `dfx`, `d%` include it), including
both of Vim's exclusive-motion adjustments.

### Text objects

`iw`/`aw`/`iW`/`aW` words, quoted strings (`i"` `a"` `i'` `a'` and backticks),
bracket blocks (`i(` `a(` `i[` `a[` `i{` `a{` `i<` `a<` — nest and span lines,
take counts), `it`/`at` tags, `ip`/`ap` paragraphs, `is`/`as` sentences.

### Visual modes

`v`/`V`/`Ctrl-V` with anchor swapping (`o`/`O`), `gv` reselect, every motion
extends the selection, and the selection is inclusive. Full operator set plus
`u`/`U`/`~` shorthands and `r{c}`. Blockwise adds `I`/`A`/`$` and runs edits on
ttt's native multi-cursor path — one undo step for the whole block edit.

### Registers

`""` unnamed, `"a`–`"z` named (`"A`–`"Z` append), `"0` last yank, `"1`–`"9`
delete ring, `"-` last small delete, `"_` blackhole, `"+`/`"*` system
clipboard. Registers carry a *kind* — charwise, linewise, or blockwise — so
pastes land the way Vim's do.

### Marks

`m{a-zA-Z}` sets a mark, `` ` `` jumps to the exact position, `'` to the first
non-blank, ``` `` ```/`''` jump back, `` `. ``/`'.` are the last change. Marks
are operator targets (`d`a`, `d'a`) and shift correctly across edits.

### Macros

`q{a-z}` records, `q{A-Z}` appends, `@` replays, `@@` replays the last one,
`{count}@` repeats. Recording captures canonical tokens and replays them
through the dispatcher; recursion is capped and a key budget stops runaway
loops.

### Dot repeat

`.` repeats the last buffer-changing command, including visual operators and
block insertions. Visual repeats preserve the region's size and ignore a new
dot count. Normal repeats accept `{count}.`, and counted insert-entry commands
(`3i`, `5a`) type once and repeat on `Esc` — one undo step for the whole edit.
`g;`/`g,` navigate the buffer's change list.

### Search

`/` and `?` with a live cursor preview, `n`/`N` (with `{count}`), `*`/`#` for
the word under the cursor, `g*`/`g#` for partial-word matches, and search as an
operator target (`d/pat`). Searches extend visual selections; `gn` selects a
match and `cgn` changes it, with `.` finding the next match. Matches are
highlighted editor-wide (`hlsearch`); `:noh` clears them.

### Ex commands

`:{n}`, `:$`, `:.`, `:w`, `:w {file}`, `:q`, `:q!`, `:wq`, `:x`, `:e {file}`,
`:noh`, `:reg`, `:marks`, `:m`, `:t`/`:co`, `:y`, `:put`, `:normal`, `@:`,
`:g`/`:v` over supported Ex commands, and `:[range]s/…` substitution with `g`/`i`/`c` flags
(a whole run is one undo step). Vim regexes are translated to Lua patterns and
anything untranslatable is **rejected with an error, never guessed at** — see
REFERENCE.md for the exact subset.

Visual `:` prefills `:'<,'>`. Ranges accept named/visual marks and relative
offsets (`'a+2`, `.-1`, `+3`). `ZZ` and `ZQ` use the existing `:x` and `:q!`
handlers. Paste variants `gp`/`gP` advance past the pasted text; `]p`/`[P`
adjust linewise indentation.

### Editor integration

`gt`/`gT` switch tabs, `za`/`zR`/`zM` toggle and expand/collapse folds,
`Ctrl-W w`/`Ctrl-W W` cycle focus, `]c`/`[c` and `]f`/`[f` jump between changed
hunks and files. `zo`/`zc` and `Ctrl-W` splits are deliberately absent — core
has no open/close-only fold command and no window model.

## Known gaps

The complete list lives in [REFERENCE.md](REFERENCE.md) — in short:

- `:s` can't add or remove lines (`\r` rejected); empty pattern and `~`
  semantics differ.
- Insert sessions with pass-through keys aren't repeatable. Clipboard insertions
  delegate to core and split undo history.
- Marks aren't per-buffer; uppercase marks aren't global.
- `"+`/`"*` round-trip through `editor.copy`/`paste`, so the register kind is
  lost; shiftwidth is hardcoded to 4; `o`/`O` don't autoindent; `==` is a
  heuristic.
- Intentional: `Y` is `y$` (Neovim-style), `cc`/`S` always preserve indent,
  `it`/`at` scan a 500-line window, `:w {file}` is workspace-scoped, `:q`
  quits the editor (no window model), and ttt's trailing-empty-line buffer
  model means `G` can land one line past Vim.

## Settings for full Vim parity

ttt's editing model is configured in `settings.json`; Vim's in options. For the
two to agree, the test harness pins both sides to one model, and you'll want
the same settings:

| `settings.json` (editor) | Vim option |
|---|---|
| `"editor.autoIndent": false` | `noautoindent` |
| `"editor.autoDedent": false` | `nosmartindent` |
| `"editor.insertSpaces": true` | `expandtab` |
| `"editor.tabSize": 4` | `shiftwidth=4 tabstop=4 softtabstop=4` |
| `"editor.insertFinalNewline": true` | `fixeol` |
| `"editor.trimTrailingWhitespace": false` | Vim never trims on write |
| `"editor.wordWrap": false` | `nowrap` |

```json
{
  "vim": { "enabled": true },
  "editor": {
    "autoIndent": false,
    "autoDedent": false,
    "insertSpaces": true,
    "tabSize": 4,
    "insertFinalNewline": true,
    "trimTrailingWhitespace": false,
    "wordWrap": false
  }
}
```

## Install

Copy this repo's plugin files into a plugin directory ttt scans — either
`~/.config/ttt/plugins/vim/` or `<workspace>/plugins/vim/`:

```
plugin.ttt.json
init.lua
```

On first launch ttt will prompt to approve the plugin's permissions
(`keybindings`, `editor.read`, `editor.write`, `commands`, `fs.write`,
`settings`).

## Configuration

Settings live under a `vim` object in `settings.json`:

| Key | Default | Effect |
|---|---|---|
| `vim.enabled` | `true` | Start with Vim mode active. |
| `vim.clipboard` | `false` | Mirror the unnamed register to the system clipboard. |

Commands: `Vim: Toggle Vim Mode`, `Vim: Enable Vim Mode`, `Vim: Disable Vim Mode`.

## Development & testing

The test suite drives the real ttt binary via its `--exec` debug harness. It
does not download a release — it builds ttt from source so the binary always
matches the ttt it is tested against.

```sh
npm install
npm test          # builds ttt, then runs the vitest suite
```

`npm test` runs `scripts/prepare-ttt.sh`, which resolves a binary into
`.ttt-bin/ttt` in this order:

1. `TTT_BIN=<path>` — use an existing binary as-is.
2. A sibling `../ttt` checkout — build it in place.
3. Otherwise clone `ttt` at `TTT_REF` (default `main`) and build it.

So with a local `../ttt` checkout, `npm test` just works. In CI the same script
clones and builds ttt (see `.github/workflows/test.yml`).

The plugin is one large `init.lua` by necessity: the ttt plugin sandbox cannot
`require` sibling `.lua` files, so everything lives in one file, organized into
`do … end` blocks (which also keep each scope under Lua 5.1's 200-local limit).

### Differential fuzzer

`tests/fuzz/` holds a seeded differential fuzzer that checks ttt-vim against
**real Vim** as the oracle: it generates a random key sequence from a seed,
replays it through both editors, and compares the saved files. Identical output
⇒ spec-compliant; a divergence is a ttt-vim bug or a documented gap. See
[`tests/fuzz/DESIGN.md`](tests/fuzz/DESIGN.md) for the architecture and
[`tests/fuzz/FINDINGS.md`](tests/fuzz/FINDINGS.md) for what it has found.

```sh
npm run fuzz                       # seeds 1..200, ~8 actions each
FUZZ_START=1 FUZZ_COUNT=500 npm run fuzz
FUZZ_SEED=1337 npm run fuzz        # one seed, verbose (prints tokens + diff)
```

Requires `vim` on `PATH` (the oracle). Divergences are written as reproducible
JSON reports under `tests/fuzz/reports/` (git-ignored) — each carries the seed,
token stream, both outputs, and a diff, so a failure reproduces from its seed
alone. The fuzzer is on-demand and not part of `npm test`; the deterministic
fixed-sequence parity check (`tests/fuzz/differential.test.js`) is.

To reduce a failing seed to a minimal repro:

```sh
node tests/fuzz/repro.mjs 40         # rerun one seed, print the diff
npm run fuzz:shrink 40               # delta-debug it to a minimal token sequence
```

## Docs

- [SPEC.md](SPEC.md) — every Vim command from the cheatsheet, with whether it
  is implemented, unit tested and fuzz tested against real Vim.
- [REFERENCE.md](REFERENCE.md) — how the supported features behave, the
  substitution regex subset, the complete known-gaps list, and design notes.
- [cheatsheet.md](cheatsheet.md) — vendored Vim cheatsheet that SPEC.md
  follows.
