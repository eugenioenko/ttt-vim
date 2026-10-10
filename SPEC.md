# Vim Feature Spec

Coverage checklist for ttt-vim, following the structure of
[ibhagwan/vim-cheatsheet](https://github.com/ibhagwan/vim-cheatsheet) (vendored
as `cheatsheet.md`), plus a few ttt-vim extras. How the supported features
behave, and why the gaps exist, is in [REFERENCE.md](REFERENCE.md).

| Column | Meaning |
|---|---|
| **Impl** | ttt-vim implements it |
| **Unit** | covered by the vitest suite (`tests/vim-*.test.js`) |
| **Fuzz** | checked against real Vim: in the random alphabet (`tests/fuzz/alphabet.js`) or a fixed differential case in `tests/fuzz/differential.test.js` or a feature test |

✅ done · 🟡 partial (only some keys in the row, or see the note in the action) · ⬜ not yet · 🚫 needs a ttt core feature first · — not applicable

**Totals:** 360 items. 201 implemented, 10 partial,
121 not yet, 28 blocked on ttt core. 181 fully
unit tested, 80 fully fuzz tested.

## Saving & Exiting

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:w` | write the current file | ✅ | ✅ | ⬜ |
| `:w {file}` | write to {file} (only inside a workspace folder: plugin fs API is workspace-scoped) | 🟡 | ✅ | ⬜ |
| `:wq {file}` | write to {file} and quit | ✅ | ⬜ | ⬜ |
| `:saveas {file}` | write to {file} and edit it | ⬜ | ⬜ | ⬜ |
| `:update` | write only if the buffer was modified | ⬜ | ⬜ | ⬜ |
| `:w !sudo tee %` | write the current file using sudo | ⬜ | ⬜ | ⬜ |
| `:wq` `:x` | write the current file and quit | ✅ | ✅ | ⬜ |
| `ZZ` | write the current file and quit (same handler as `:x`) | ✅ | ✅ | ⬜ |
| `:q` | quit (prompts when there are unsaved changes) | ✅ | ✅ | ⬜ |
| `:q!` | quit and throw away unsaved changes | ✅ | ✅ | ⬜ |
| `ZQ` | quit and throw away unsaved changes | ✅ | ✅ | ⬜ |
| `:cq` | quit with an error exit code | ⬜ | ⬜ | ⬜ |

## Navigation

### Movement

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `h` `j` `k` `l` | left, down, up, right | ✅ | ✅ | ✅ |
| `+` `-` | first non-blank of the line below, above | ✅ | ✅ | ⬜ |
| `H` `M` `L` | high, middle, low line of the window | ✅ | ✅ | ⬜ |
| `{n}H` `{n}L` | line {n} from the top, bottom of the window | ✅ | ✅ | ⬜ |
| `b` `w` | beginning of word left, right | ✅ | ✅ | ✅ |
| `B` `W` | beginning of WORD left, right | ✅ | ✅ | ✅ |
| `e` `ge` | end of word right, left | ✅ | ✅ | 🟡 |
| `E` `gE` | end of WORD right, left | ✅ | ✅ | 🟡 |
| `0` | start of the line | ✅ | ✅ | ✅ |
| `g0` | start of the visual (wrapped) line | ⬜ | ⬜ | ⬜ |
| `^` | first non-blank character of the line | ✅ | ✅ | ✅ |
| `g^` | first non-blank of the visual line | ⬜ | ⬜ | ⬜ |
| `$` | end of the line | ✅ | ✅ | ✅ |
| `g$` | end of the visual line | ⬜ | ⬜ | ⬜ |
| `_` `g_` | first, last non-blank character of the line | ✅ | ✅ | ⬜ |
| `{n}_` | down {n-1} lines, on the first non-blank | ✅ | ✅ | ⬜ |
| `gm` | middle of the line | ⬜ | ⬜ | ⬜ |
| `{n}gg` `{n}G` | go to line {n}; default first, last line | ✅ | 🟡 | 🟡 |
| `:{n}<CR>` | go to line {n} | ✅ | ✅ | ⬜ |
| `{n}%` | go to {n} percent of the buffer | ⬜ | ⬜ | ⬜ |
| `{n}\|` | go to screen column {n} | ⬜ | ⬜ | ⬜ |
| `f{c}` `F{c}` | next, previous occurrence of {c} | ✅ | ✅ | ✅ |
| `t{c}` `T{c}` | till next, previous occurrence of {c} | ✅ | ✅ | ✅ |
| `;` `,` | repeat the last `f` `F` `t` `T`, same, opposite direction | ✅ | ✅ | ✅ |
| `(` `)` | previous, next sentence | ✅ | ✅ | ⬜ |
| `{` `}` | previous, next paragraph | ✅ | ✅ | 🟡 |
| `%` | matching bracket | ✅ | ✅ | ⬜ |
| `[[` `]]` | backward, forward section start | ⬜ | ⬜ | ⬜ |
| `[]` `][` | backward, forward section end | ⬜ | ⬜ | ⬜ |
| `[(` `])` | backward, forward unclosed `(`, `)` | ✅ | ✅ | ✅ |
| `[{` `]}` | backward, forward unclosed `{`, `}` | ✅ | ✅ | ✅ |
| `gj` `gk` | down, up one visual (wrapped) line | ⬜ | ⬜ | ⬜ |

### Scrolling

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `zz` | center the screen on the cursor | ✅ | ✅ | ⬜ |
| `z.` | center the screen, cursor on the first non-blank | ✅ | ✅ | ⬜ |
| `zb` | cursor line at the bottom | ✅ | ✅ | ⬜ |
| `z-` | cursor line at the bottom, cursor on the first non-blank | ✅ | ✅ | ⬜ |
| `zt` | cursor line at the top | ✅ | ✅ | ⬜ |
| `z<CR>` | cursor line at the top, cursor on the first non-blank | ✅ | ✅ | ⬜ |
| `zh` `zl` | scroll one character left, right | ⬜ | ⬜ | ⬜ |
| `zH` `zL` | scroll half a screen left, right | ⬜ | ⬜ | ⬜ |
| `Ctrl-B` | back one full screen (core reserves it for `sidebar.toggle`; `PgUp` works) | 🚫 | — | — |
| `Ctrl-F` | forward one full screen | ✅ | ✅ | ⬜ |
| `Ctrl-D` | forward half a screen | ✅ | ✅ | ⬜ |
| `Ctrl-U` | back half a screen | ✅ | ✅ | ⬜ |
| `Ctrl-E` | scroll the screen up one line | ✅ | ✅ | ⬜ |
| `Ctrl-Y` | scroll the screen down one line | ✅ | ✅ | ⬜ |
| `PgDn` `PgUp` | forward, back one full screen | ✅ | ✅ | ⬜ |
| `Ctrl-O` | previous location in the jump list, with counts | ✅ | ✅ | ✅ |
| `Ctrl-I` | next location in the jump list (`Tab` is its terminal alias) | ✅ | ✅ | ✅ |
| ` `` ` | jump to the last jump location | ✅ | ✅ | ⬜ |
| `` `. `` | jump to the last edit location | ✅ | ✅ | ⬜ |
| `'.` | jump to the start of the line of the last edit | ✅ | ⬜ | ⬜ |
| `g;` `g,` | backward, forward through the buffer's change list, with counts | ✅ | ✅ | ✅ |

## Editing

### Insert & Exit

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `Esc` `Ctrl-[` | exit insert mode | ✅ | 🟡 | 🟡 |
| `Ctrl-C` | exit insert mode without repeating a counted insertion | ✅ | ✅ | ✅ |
| `i` `a` | insert before, after the cursor | ✅ | ✅ | ✅ |
| `I` `A` | insert at the start, end of the line | ✅ | ✅ | ✅ |
| `gi` | insert at the last insert location | ✅ | ✅ | ⬜ |
| `gI` | insert at the first column | ✅ | ✅ | ✅ |
| `o` `O` | open a line below, above | ✅ | ✅ | ✅ |
| `R` | replace mode | ✅ | ✅ | ⬜ |
| `gR` | virtual replace mode | ⬜ | ⬜ | ⬜ |
| `{n}i` `{n}a` `{n}o` | repeat the inserted text {n} times | ✅ | ✅ | ⬜ |

### Undo & Repeat

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `u` | undo | ✅ | ✅ | ✅ |
| `U` | restore the last changed line | ⬜ | ⬜ | ⬜ |
| `Ctrl-R` | redo | ✅ | ✅ | ✅ |
| `.` | repeat the last change, including visual operators | ✅ | ✅ | ✅ |
| `{n}.` | repeat the last change with count {n} | ✅ | ✅ | ⬜ |

### Basic Editing

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `x` `X` | delete the character under, before the cursor | ✅ | ✅ | ✅ |
| `{n}x` `{n}X` | delete {n} characters | ✅ | 🟡 | ✅ |
| `r{c}` | replace the character under the cursor with {c} | ✅ | ✅ | ✅ |
| `gr{c}` | virtual replace one character | ⬜ | ⬜ | ⬜ |
| `~` | switch case of the character under the cursor | ✅ | ✅ | ✅ |
| `g~{m}` | switch case over motion {m} | ✅ | ✅ | ⬜ |
| `gu{m}` `gU{m}` | lower, upper case over motion {m} | ✅ | ✅ | 🟡 |
| `J` `gJ` | join lines with, without a space | ✅ | ✅ | 🟡 |
| `dd` `D` | delete the line, to the end of the line | ✅ | ✅ | ✅ |
| `dw` | delete to the next word | ✅ | ✅ | ✅ |
| `cc` `C` | change the line, to the end of the line | ✅ | ✅ | ✅ |
| `cw` | change to the end of the word | ✅ | ✅ | ✅ |
| `caw` `ciw` | change a word, inner word | ✅ | 🟡 | ✅ |
| `ce` `cb` `c0` `c$` | change to word end, word start, line start, line end | ✅ | 🟡 | ✅ |
| `c/pattern` | change up to the next match of `pattern` | ✅ | ✅ | ⬜ |
| `s` | delete the character and insert (`cl`) | ✅ | ✅ | ✅ |
| `S` | delete the line and insert (`cc`) | ✅ | ✅ | ⬜ |
| `xp` `ylxp` `vyxp` | transpose two characters | ✅ | 🟡 | 🟡 |
| `>>` `<<` | indent, dedent the line | ✅ | ✅ | ⬜ |
| `==` | reindent the line (heuristic: ttt has no indent engine) | 🟡 | ✅ | ⬜ |
| `=%` | reindent the current block | 🟡 | 🟡 | ⬜ |
| `gg=G` | reindent the whole buffer | 🟡 | 🟡 | ⬜ |
| `Ctrl-A` `Ctrl-X` | increment, decrement the number at or after the cursor | ✅ | ✅ | ⬜ |
| `{n}Ctrl-A` | increment by {n} | ✅ | ✅ | ⬜ |
| `{count}:` | open the command line with a `.,.+{count-1}` range | ⬜ | ⬜ | ⬜ |

### Insert Mode Keys

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `Ctrl-W` | delete the word before the cursor (consumes core's tab-close binding) | ✅ | ✅ | ✅ |
| `Ctrl-U` | delete back to the start of the insert, or the line start if no new text precedes the cursor | ✅ | ✅ | ✅ |
| `Ctrl-H` | backspace, including soft tabs and joining lines | ✅ | ✅ | ✅ |
| `Ctrl-T` `Ctrl-D` | indent, dedent the line (shiftwidth 4) | ✅ | ✅ | ✅ |
| `Ctrl-Y` `Ctrl-E` | insert the character above, below the cursor | ⬜ | ⬜ | ⬜ |
| `Ctrl-R {reg}` | insert text and read-only registers; clipboard delegates to core (expression register is separate below) | ✅ | ✅ | ✅ |
| `Ctrl-G u` | break the undo chain | ⬜ | ⬜ | ⬜ |
| `Ctrl-V {c}` | insert {c} literally | ⬜ | ⬜ | ⬜ |
| `Ctrl-V {n}` `Ctrl-V u{n}` | insert a character by code | ⬜ | ⬜ | ⬜ |
| `Ctrl-A` | insert the previously inserted text | ⬜ | ⬜ | ⬜ |
| `Ctrl-@` | insert the previously inserted text and leave insert mode | ⬜ | ⬜ | ⬜ |
| `Ctrl-P` `Ctrl-N` | keyword completion | ⬜ | ⬜ | ⬜ |
| `Ctrl-O {cmd}` | run one complete normal-mode command, then resume insertion | ✅ | ✅ | ✅ |
| `Alt-{cmd}` | run one normal-mode command | ⬜ | ⬜ | ⬜ |
| `Ctrl-X Ctrl-E` `Ctrl-X Ctrl-Y` | scroll up, down | ⬜ | ⬜ | ⬜ |

### Cut, Copy & Paste

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `p` `P` | paste after, before the cursor | ✅ | ✅ | ✅ |
| `]p` `[P` | paste with the indent adjusted (`]P` and `[p` alias `[P`) | ✅ | ✅ | ✅ |
| `gp` `gP` | paste, leaving the cursor after the new text | ✅ | ✅ | ✅ |
| `yy` `{n}yy` | yank a line, {n} lines | ✅ | ✅ | ✅ |
| `yl` `vy` | yank one character | ✅ | 🟡 | 🟡 |
| `yw` `yiw` `yaw` | yank to the next word, inner word, a word | ✅ | 🟡 | ✅ |
| `y$` `Y` | yank to the end of the line (`Y` is `y$`, as in Neovim) | ✅ | ✅ | ✅ |
| `dd` `{n}dd` | delete a line, {n} lines | ✅ | ✅ | ✅ |
| `dw` `D` `d$` `d^` `d0` | delete to the next word, line end, first non-blank, line start | ✅ | 🟡 | ✅ |
| `d/pattern` | delete up to the next match of `pattern` | ✅ | ✅ | ⬜ |
| `"+p` `"+y` | system clipboard (no clipboard API for plugins: no register kind, one undo step per count) | 🟡 | ✅ | ⬜ |
| `"0p` | paste the last yank | ✅ | ✅ | ⬜ |
| `"{reg}p` | paste register {reg} | ✅ | ✅ | ✅ |
| `"{reg}yy` | yank the line into register {reg} | ✅ | ✅ | ✅ |
| `"{A-Z}` | append to a named register | ✅ | ✅ | ⬜ |
| `"_dd` | delete the line into the blackhole register | ✅ | ✅ | ⬜ |
| `"1`–`"9` | the delete ring | ✅ | ✅ | ⬜ |
| `"-` | the last small delete | ✅ | ⬜ | ⬜ |
| `"1pu.u.` | cycle through the delete ring with `.` after `"1p` | ⬜ | ⬜ | ⬜ |

### Ex Copy & Move

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:{range}y` | yank {range}, with optional register and count | ✅ | ✅ | ✅ |
| `:{range}m{line}` | move {range} below {line}, preserving marks on moved lines | ✅ | ✅ | ✅ |
| `:{range}co{line}` `:{range}t{line}` | copy {range} below {line} | ✅ | ✅ | ✅ |
| `+n` `-n` addresses | relative line addresses, including offsets after marks and semicolon ranges | ✅ | ✅ | ✅ |

## Visual Mode

### Selections

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `Esc` | exit visual mode | ✅ | ✅ | ⬜ |
| `Ctrl-C` | exit visual mode | ⬜ | ⬜ | ⬜ |
| `v` `V` `Ctrl-V` | charwise, linewise, blockwise visual mode | ✅ | ✅ | ⬜ |
| `o` | move to the other end of the selection | ✅ | ✅ | ⬜ |
| `O` | move to the other corner of the block | ✅ | ✅ | ⬜ |
| `$` | select to the end of the line | ✅ | ✅ | ⬜ |
| `g_` | select to the last non-blank | ✅ | ⬜ | ⬜ |
| `aw` `ab` `aB` `ib` `iB` | select a text object | ✅ | 🟡 | ⬜ |
| `gv` | reselect the last visual selection | ✅ | ✅ | ⬜ |
| `I` `A` (block) | insert, append on every row of the block (`A` does not pad short rows) | ✅ | ✅ | ⬜ |
| `X` `D` `S` `C` `R` `Y` | force the operation linewise | ✅ | 🟡 | ⬜ |
| repeated text object | grow the selection (`vi(` then `i(` selects the outer block) | ⬜ | ⬜ | ⬜ |
| `:` | prefill `:'<,'>` | ✅ | ✅ | ✅ |
| `/` `?` `n` `N` | extend the selection to a match, with preview/cancellation and counts | ✅ | ✅ | ✅ |
| `.` after a visual operator | repeat on a same-sized region (a new dot count is ignored, as in Vim) | ✅ | ✅ | ✅ |
| `Ctrl-V` `}A;` then `.` | repeat a block append | ✅ | ✅ | ✅ |

### Operators

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `~` | switch case | ✅ | ✅ | ✅ |
| `d` | delete | ✅ | ✅ | ✅ |
| `c` | change | ✅ | ✅ | ✅ |
| `y` | yank | ✅ | ✅ | ✅ |
| `>` | indent | ✅ | ✅ | ⬜ |
| `<` | dedent | ✅ | ✅ | ⬜ |
| `!` | filter through an external command | ⬜ | ⬜ | ⬜ |
| `=` | reindent | ✅ | ✅ | ⬜ |
| `gq` | format lines to `textwidth`, cursor at the end | ⬜ | ⬜ | ⬜ |
| `gw` | format lines to `textwidth`, cursor in place | ⬜ | ⬜ | ⬜ |
| `gu` | lower case | ✅ | ✅ | ⬜ |
| `gU` | upper case | ✅ | ✅ | 🟡 |
| `v Ctrl-A` | increment the number in the selection | ⬜ | ⬜ | ⬜ |
| `{n}Ctrl-A` `{n}Ctrl-X` | increment, decrement each selected line by {n} | ⬜ | ⬜ | ⬜ |
| `{n}g Ctrl-A` | increment selected lines progressively | ⬜ | ⬜ | ⬜ |

### Text Objects

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `aw` `iw` | a word, inner word | ✅ | ✅ | ✅ |
| `aW` `iW` | a WORD, inner WORD | ✅ | ✅ | ✅ |
| `as` `is` | a sentence, inner sentence | ✅ | ✅ | ⬜ |
| `ap` `ip` | a paragraph, inner paragraph | ✅ | ✅ | ⬜ |
| `a"` `i"` | a double-quoted string, inner | ✅ | ✅ | ✅ |
| `a'` `i'` | a single-quoted string, inner | ✅ | ✅ | ✅ |
| ``a` `` ``i` `` | a back-quoted string, inner | ✅ | ✅ | ⬜ |
| `a)` `ab` `i)` `ib` | a parenthesized block, inner | ✅ | 🟡 | 🟡 |
| `a]` `i]` | a bracketed block, inner | ✅ | 🟡 | ⬜ |
| `a}` `aB` `i}` `iB` | a brace block, inner | ✅ | 🟡 | ⬜ |
| `at` `it` | a tag block, inner (500-line search window) | ✅ | ✅ | ⬜ |
| `a>` `i>` | an angle-bracket block, inner | ✅ | 🟡 | ⬜ |
| `d2i(` | counted text objects reach enclosing blocks | ✅ | ✅ | ⬜ |
| `gn` `cgn` | select or change the current/next search match; counts select the nth match | ✅ | ✅ | ✅ |

## Search & Replace

### Search

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `*` `#` | search the word under the cursor forward, backward | ✅ | ✅ | ⬜ |
| `g*` `g#` | like `*` `#`, matching partial words | ✅ | ✅ | ✅ |
| `/pattern` | search forward | ✅ | ✅ | ⬜ |
| `?pattern` | search backward | ✅ | ✅ | ⬜ |
| `/pattern Ctrl-G` `/pattern Ctrl-T` | next, previous match while typing | ⬜ | ⬜ | ⬜ |
| `/pattern/{+-n}` | land {n} lines below, above the match | ⬜ | ⬜ | ⬜ |
| `/pattern/e{+-n}` | land relative to the match end | ⬜ | ⬜ | ⬜ |
| `/pattern/b{+-n}` | land relative to the match start | ⬜ | ⬜ | ⬜ |
| `/<CR>` `?<CR>` | repeat the last search forward, backward | ✅ | ⬜ | ⬜ |
| `/ Ctrl-R /` | insert the last search pattern | ⬜ | ⬜ | ⬜ |
| `/ Ctrl-R Ctrl-W` `/ Ctrl-R Ctrl-A` | insert the word, WORD under the cursor | ⬜ | ⬜ | ⬜ |
| `/\v{pattern}` | very magic patterns | ⬜ | ⬜ | ⬜ |
| `n` `N` | repeat the search, same, opposite direction | ✅ | ✅ | ⬜ |
| `{n}n` | skip {n} matches | ✅ | ✅ | ⬜ |
| `:noh` | clear search highlights | ✅ | ✅ | ⬜ |

### Substitute

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:s/old/new/` | replace the first match on the line | ✅ | ✅ | ⬜ |
| `:s/old/new/i` | ignore case | ✅ | ✅ | ⬜ |
| `:s/old/new/g` | every match on the line | ✅ | ✅ | ⬜ |
| `:%s/old/new` `:%s/old/new/g` | whole file | ✅ | ✅ | ⬜ |
| `:%s/old/new/gc` | confirm each match | ✅ | ✅ | ⬜ |
| `:%s/old/'&'/g` | `&` in the replacement is the whole match | ✅ | ✅ | ⬜ |
| `:{range}s/old/new/` | lines {range} | ✅ | ✅ | ⬜ |
| `:{num},$s/old/new/` | line {num} to the end | ✅ | ✅ | ⬜ |
| `:s#a#b#` | any delimiter | ✅ | ✅ | ⬜ |
| `:%s/\s\+$//e` | strip trailing whitespace (`e` flag is ignored) | ✅ | ⬜ | ⬜ |
| `:s/\%Vold/new/` | only inside the visual selection | ⬜ | ⬜ | ⬜ |
| `&` `:&&` | repeat the last substitute on the line | ⬜ | ⬜ | ⬜ |
| `g&` | repeat the last substitute on all lines | ⬜ | ⬜ | ⬜ |
| `:'a,'b` | mark addresses, including saved visual marks | ✅ | ✅ | ✅ |
| `:s/fred/Ctrl-R a/g` | insert a register into the command line | ⬜ | ⬜ | ⬜ |
| `:s/x/\=expr/` | expression replacement | ⬜ | ⬜ | ⬜ |
| `\r` `\n` in the replacement | split or join lines | ⬜ | ⬜ | ⬜ |
| `cmd \| cmd` | chain ex commands | ⬜ | ⬜ | ⬜ |

### Global

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:g/regex/{ex}` | run a supported Ex command on each originally matching line, using the supported regex subset | ✅ | ✅ | ✅ |
| `:g!/regex/{ex}` `:v/regex/{ex}` | run a supported Ex command on every non-matching line | ✅ | ✅ | ✅ |
| `:g/regex/y {reg}` | yank matching lines into {reg}; use an uppercase register to append | ✅ | ✅ | ✅ |
| `:g/regex/m $` | move matching lines to the end | ✅ | ✅ | ✅ |
| `:g/regex/-1j` | join the line above each match | ⬜ | ⬜ | ⬜ |
| `:g/^/m0` | reverse the buffer | ✅ | ✅ | ✅ |
| `:v/./d` | delete empty lines | ✅ | ✅ | ✅ |

### Regex

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `^` `$` `.` `*` | anchors, any character, zero or more | ✅ | ✅ | ⬜ |
| `[A-J]` `[^abc]` | character classes | ✅ | ✅ | ⬜ |
| `\+` `\?` `\=` | one or more, zero or one | ✅ | 🟡 | ⬜ |
| `\s` `\d` `\w` and friends | character class escapes | ✅ | 🟡 | ⬜ |
| `\(` `\)` `\1`–`\9` | capture groups (a group cannot be quantified) | 🟡 | ✅ | ⬜ |
| `\<` `\>` | word boundaries (only at the pattern edges) | 🟡 | ✅ | ⬜ |
| `\c` `\C` | force case insensitive, sensitive | ✅ | 🟡 | ⬜ |
| `\\|` | alternation | ⬜ | ⬜ | ⬜ |
| `\{n,m}` `\{-}` | counted and non-greedy repeats | ⬜ | ⬜ | ⬜ |
| `\_.` `\_s` | match across lines | ⬜ | ⬜ | ⬜ |
| `\%>10l` `\%<20l` | line-range atoms | ⬜ | ⬜ | ⬜ |
| `\%u{xxxx}` | Unicode code point | ⬜ | ⬜ | ⬜ |
| `\@=` `\@!` | lookaround | ⬜ | ⬜ | ⬜ |
| `\zs` `\ze` | match start, end | ⬜ | ⬜ | ⬜ |
| `\n` in the pattern | multi-line patterns | ⬜ | ⬜ | ⬜ |

## Multiple Files

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:vimgrep /pattern/ {file}` | search files with vimgrep | ⬜ | ⬜ | ⬜ |
| `:grep pattern {file}` | search files with an external program | ⬜ | ⬜ | ⬜ |
| `:copen` | open the quickfix window | ⬜ | ⬜ | ⬜ |
| `:cn` `:cp` | next, previous quickfix match | ⬜ | ⬜ | ⬜ |
| `:cdo` `:cfdo` | run a command on each quickfix entry, file | ⬜ | ⬜ | ⬜ |
| `:lgrep` | search into the location list | ⬜ | ⬜ | ⬜ |
| `:wall` | write all buffers | ⬜ | ⬜ | ⬜ |

## Macros

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `q{a-z}` | record into register {a-z} | ✅ | ✅ | ⬜ |
| `q{A-Z}` | append to register {a-z} | ✅ | ✅ | ⬜ |
| `q` | stop recording | ✅ | ✅ | ⬜ |
| `@{a-z}` | run macro {a-z} | ✅ | ✅ | ⬜ |
| `{count}@{a-z}` | run macro {a-z} {count} times | ✅ | ✅ | ⬜ |
| `@@` | run the last macro again | ✅ | ✅ | ⬜ |
| recursive macros | `qqq`, `qq…@qq`, `@q` until failure (depth capped at 10) | ✅ | ✅ | ⬜ |
| `:@{reg}` | run {reg} as an ex command | ⬜ | ⬜ | ⬜ |
| `@:` | repeat the last ex command, with counts | ✅ | ✅ | ✅ |
| `:[range]normal[!] {keys}` | execute normal commands, finishing insert sessions automatically | ✅ | ✅ | ✅ |
| `@.` | run the last inserted text as a macro | ⬜ | ⬜ | ⬜ |
| `@='cmds'` | run commands from the expression register | ⬜ | ⬜ | ⬜ |
| `:'<,'>normal @q` `:%norm @q` | run a macro over a range | ✅ | ✅ | ✅ |
| `"{a-z}p` | paste a macro as text (macros are not stored in the text registers) | ⬜ | ⬜ | ⬜ |
| `"{a-z}y$` | edit a macro by yanking text into its register | ⬜ | ⬜ | ⬜ |

## Marks

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:marks` | list marks | ✅ | ✅ | ⬜ |
| `m{a-z}` | set a file mark | ✅ | ✅ | ⬜ |
| `m{A-Z}` | set a global (cross-file) mark (stored like `a-z`, not global) | 🟡 | ⬜ | ⬜ |
| `'{a-zA-Z}` | go to the first non-blank of the mark's line | ✅ | ✅ | ⬜ |
| `` `{a-zA-Z} `` | go to the mark's exact position | ✅ | ✅ | ⬜ |
| `` d`a `` `d'a` | marks as operator targets | ✅ | ✅ | ⬜ |

## Files & Windows

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:e {file}` | edit a file (opens a new tab) | ✅ | ✅ | ⬜ |
| `:find {file}` | find and open a file in `path` | ⬜ | ⬜ | ⬜ |
| `gf` | open the file under the cursor | ⬜ | ⬜ | ⬜ |
| `gF` | open the file under the cursor at its line number | ⬜ | ⬜ | ⬜ |
| `:cd` `:lcd` | change the working directory | ⬜ | ⬜ | ⬜ |
| `:ls` | list buffers | ⬜ | ⬜ | ⬜ |
| `:bnext` `:bn` `:bprev` `:bp` | next, previous buffer | ⬜ | ⬜ | ⬜ |
| `:bd` | close a buffer | ⬜ | ⬜ | ⬜ |
| `:bufdo {ex}` | run {ex} in every buffer | ⬜ | ⬜ | ⬜ |
| `:sp {file}` `:vsp {file}` | split, vertical split (ttt has no editor splits) | 🚫 | — | — |
| `:windo {ex}` | run {ex} in every window (no window model) | 🚫 | — | — |
| `:on` `Ctrl-W o` | close every other window (no window model) | 🚫 | — | — |
| `:hide` | close the current window (no window model) | 🚫 | — | — |
| `:new` `:vnew` | new window in a split (no editor splits) | 🚫 | — | — |
| `Ctrl-W w` `Ctrl-W W` | next, previous window (cycles editor groups) | 🟡 | 🟡 | ⬜ |
| `Ctrl-W r` | swap windows (no window model) | 🚫 | — | — |
| `Ctrl-W q` | close a window (no window model) | 🚫 | — | — |
| `Ctrl-W s` `Ctrl-W v` | split horizontally, vertically (no editor splits) | 🚫 | — | — |
| `Ctrl-W h` `Ctrl-W j` `Ctrl-W k` `Ctrl-W l` | move to the window left, below, above, right (no window model) | 🚫 | — | — |
| `Ctrl-^` | alternate buffer | ⬜ | ⬜ | ⬜ |
| `Ctrl-G` `1 Ctrl-G` `2 Ctrl-G` | show the file name, full path, buffer number | ⬜ | ⬜ | ⬜ |

## Tabs

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:tabnew` `:tabnew {file}` | open a new tab | ⬜ | ⬜ | ⬜ |
| `Ctrl-W T` | move the window into its own tab (no window model) | 🚫 | — | — |
| `gt` `gT` | next, previous tab | ✅ | ✅ | ⬜ |
| `:tabnext` `:tabn` `:tabprev` `:tabp` | next, previous tab | ⬜ | ⬜ | ⬜ |
| `{num}gt` | go to tab {num} (`{n}gt` currently moves forward {n} tabs) | ⬜ | ⬜ | ⬜ |
| `:tabmove {num}` | move the tab to position {num} | ⬜ | ⬜ | ⬜ |
| `:tabclose` `:tabc` | close the tab | ⬜ | ⬜ | ⬜ |
| `:tabonly` `:tabo` | close every other tab | ⬜ | ⬜ | ⬜ |
| `:tabdo {ex}` | run {ex} in every tab | ⬜ | ⬜ | ⬜ |

## Terminal

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:term` | open a terminal | ⬜ | ⬜ | ⬜ |
| `:vert term` `:split term://` `:vsplit term://` | terminal in a split (no editor splits) | 🚫 | — | — |
| `Ctrl-\ Ctrl-N` | terminal to normal mode | ⬜ | ⬜ | ⬜ |
| `Ctrl-Z` `:suspend` `:stop` | suspend the editor | ⬜ | ⬜ | ⬜ |

## Spellcheck

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:set spell` `:set nospell` | toggle spellcheck (ttt has no spellchecker) | 🚫 | — | — |
| `:set spelllang={lang}` | spellcheck language (ttt has no spellchecker) | 🚫 | — | — |
| `[s` `]s` | previous, next misspelled word (ttt has no spellchecker) | 🚫 | — | — |
| `z=` `{n}z=` | suggestions, accept suggestion {n} (ttt has no spellchecker) | 🚫 | — | — |
| `zg` `zw` | mark a word good, bad (ttt has no spellchecker) | 🚫 | — | — |
| `zug` `zuw` | undo `zg`, `zw` (ttt has no spellchecker) | 🚫 | — | — |

## Misc Commands

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `K` | look up the keyword under the cursor | ⬜ | ⬜ | ⬜ |
| `ga` | show the character's decimal, hex, octal value | ⬜ | ⬜ | ⬜ |
| `g8` | show the character's UTF-8 bytes | ⬜ | ⬜ | ⬜ |
| `g?` `g?g?` | rot13 encode | ⬜ | ⬜ | ⬜ |
| `g<` | show the last command output | ⬜ | ⬜ | ⬜ |
| `Ctrl-L` | redraw and clear the message | ⬜ | ⬜ | ⬜ |
| `Ctrl-G` `g Ctrl-G` | show the file and cursor position | ⬜ | ⬜ | ⬜ |
| `:help {keyword}` `:helpgrep` | help | ⬜ | ⬜ | ⬜ |
| `:read {file}` | insert {file} below the cursor | ⬜ | ⬜ | ⬜ |
| `:!{cmd}` | run a shell command | ⬜ | ⬜ | ⬜ |
| `:!%` `:!%:p` | run the current file | ⬜ | ⬜ | ⬜ |
| `:.!{cmd}` `!!{cmd}` | filter the line through {cmd} | ⬜ | ⬜ | ⬜ |
| `:read !{cmd}` | insert {cmd} output below the cursor | ⬜ | ⬜ | ⬜ |
| `q:` `q/` `q?` `:Ctrl-F` | command-line window | ⬜ | ⬜ | ⬜ |
| `:set {opt}` `:set {opt}?` `:echo &{opt}` | options | ⬜ | ⬜ | ⬜ |
| `:source` | run a file of ex commands | ⬜ | ⬜ | ⬜ |
| `:retab` | retab the buffer | ⬜ | ⬜ | ⬜ |
| `:earlier {time}` `:later {time}` | time-based undo (ttt undo has no timestamps) | 🚫 | — | — |
| `:Ctrl-B` `:Ctrl-E` | command line start, end | ⬜ | ⬜ | ⬜ |

## Registers & Expression Register

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:registers` `:display` | show the registers | ✅ | ✅ | ⬜ |
| `:registers {reg}` `:display {reg}` | show only {reg} | ⬜ | ⬜ | ⬜ |
| `:{line}put` `:put {reg}` | put a text register linewise (`:put!` puts before the line) | ✅ | ✅ | ✅ |
| `:put={expr}` | put an expression below the line | ⬜ | ⬜ | ⬜ |
| `:let @{reg}={expr}` | assign a register | ⬜ | ⬜ | ⬜ |
| `Ctrl-R {reg}` | insert a register (insert mode implemented; command line not yet) | 🟡 | 🟡 | 🟡 |
| `Ctrl-R ={expr}` | insert an expression | ⬜ | ⬜ | ⬜ |
| `Ctrl-R %` `Ctrl-R -` | insert the file name, last small delete in insert mode | ✅ | ✅ | ✅ |
| `:Ctrl-R Ctrl-W` `Ctrl-R Ctrl-A` `Ctrl-R Ctrl-L` | insert the word, WORD, line under the cursor | ⬜ | ⬜ | ⬜ |
| `:Ctrl-R Ctrl-F` `Ctrl-R Ctrl-P` | insert the file path under the cursor | ⬜ | ⬜ | ⬜ |
| `Ctrl-R Ctrl-O {reg}` | insert a register literally for `.` | ⬜ | ⬜ | ⬜ |
| `"={expr}` `"={expr}p` `"={expr}P` | expression register | ⬜ | ⬜ | ⬜ |
| `"%` `":` `".` `"/` | current file, last Ex command, inserted text, search pattern | ✅ | ✅ | ✅ |

## Diff

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `:windo diffthis` `:windo diffoff` | enter, leave diff mode (ttt diff views are git-only) | 🚫 | — | — |
| `:diffput` `:diffget` | push, pull a diff hunk (ttt diff views are git-only) | 🚫 | — | — |
| `do` `dp` | diff obtain, put (ttt diff views are git-only) | 🚫 | — | — |
| `[c` `]c` | previous, next change (git gutter hunks) | ✅ | ✅ | ⬜ |
| `]f` `[f` | next, previous changed file (ttt extra) | ✅ | ⬜ | ⬜ |
| `:windo set scrollbind` | bind window scrolling (no window model) | 🚫 | — | — |

## Folding

| Key | Action | Impl | Unit | Fuzz |
|---|---|:-:|:-:|:-:|
| `zo` `zO` | open the fold, recursively (core has toggle only) | 🚫 | — | — |
| `zc` `zC` | close the fold, recursively (core has toggle only) | 🚫 | — | — |
| `za` | toggle the fold | ✅ | ✅ | ⬜ |
| `zA` | toggle the fold recursively | ⬜ | ⬜ | ⬜ |
| `zM` | close all folds | ✅ | ✅ | ⬜ |
| `zR` | open all folds | ✅ | ✅ | ⬜ |
| `zn` `zN` `zi` | disable, enable, toggle folding | ⬜ | ⬜ | ⬜ |
| `zf{motion}` `{visual}zf` | create a fold (core computes fold ranges; no manual folds) | 🚫 | — | — |
| `{n}zF` `:{range}fold` | create a fold over lines (no manual folds) | 🚫 | — | — |
| `zd` `zD` `zE` | delete a fold, recursively, all folds (no manual folds) | 🚫 | — | — |
| `foldmethod` | manual, indent, expr, marker, syntax, diff | ⬜ | ⬜ | ⬜ |
