# Fuzzer findings

Divergences between ttt-vim and real Vim surfaced by the differential fuzzer.
Each is either a genuine ttt-vim bug, a fundamental model gap, or a documented
intentional difference. The v1 generator alphabet (`alphabet.js`) *excludes* the
commands that trivially trigger the known model gaps, so the batch signal stays
focused on new bugs rather than re-reporting these.

## Confirmed during bring-up

### F1 — trailing-empty-line buffer model (`G` lands one line past Vim)

**Class:** documented model difference, *not* a bug. Excluded from the alphabet.

This is **not** about the on-disk trailing newline — that is standard, and both
editors write it (`fixeol` / `insertFinalNewline`). The saved files are identical
and correct. The difference is one level up, in the **buffer model**:

- **Vim** treats a trailing `\n` as a line *terminator*: `"a\nb\nc\n"` → 3 lines;
  `G` lands on `c`.
- **ttt** treats it as a *separator*: the same file → 4 lines `["a","b","c",""]`
  with a navigable trailing empty line; `G` lands on that empty line.

So `Gdd` deletes different lines even though both then save a standard
trailing-newline file:

```
Gdd  →  vim: aaa / bbb        ttt: aaa / bbb / ccc
```

Both editor models are defensible (VS Code hides the terminator line; other
editors expose it). A plugin-side fix could clamp `G` / last-line linewise ops to
`line_count - 1` to match Vim in the common case, but it can only ever be a
*heuristic* — ttt's model can't distinguish this phantom line from a trailing
blank line the user genuinely typed (Vim can). Treated here as an intentional
model difference rather than a defect.

`G`, `H`, `M`, `L` and downward linewise ops that reach EOF are excluded from the
v1 alphabet on this basis. Canonical repro `["G","d","d"]` (top content
identical, off-by-one only at EOF) is guarded by a case in `differential.test.js`.

### F2 — block text objects don't scan forward on the line

**Class:** missing feature.

Vim's `i(` / `a(` (and `ib`/`iB` friends) search forward on the current line for
the block when the cursor is before it; ttt-vim only acts when the cursor is
already inside the block.

```
line:   foo(bar, baz) qux   (cursor at column 0, on 'f')
da(  →  vim: foo qux         ttt: foo(bar, baz) qux   (no-op)
```

Bracket text objects (`i( a( i[ a[ i{ a{`) are excluded from the v1 alphabet;
word and quote objects (`iw aw i" a"`) do not have this gap. Guarded by a case
in `differential.test.js`.

## Batch findings (120-seed run)

Surfaced by running `npm run fuzz` with seeds 1–120, then triaged and
delta-debugged to minimal repros. Each entry is a distinct bug class.

### B1 — `c` with zero-width motion doesn't enter insert mode

**Class:** ttt-vim bug.

When the target motion covers zero characters (e.g. `ch` at column 0, `cl` at
end of line on a one-char line), Vim still enters insert mode and deletes
nothing. ttt-vim stays in normal mode.

Minimal repro: `["c","h"]` with cursor at column 0.

### B2 — `aw`/`aW` on whitespace doesn't include the following word

**Class:** ttt-vim bug.

Vim's `aw` on a whitespace character includes the whitespace *plus* the adjacent
word. ttt-vim's `aw` on whitespace only grabs the whitespace, leaving the word.

Minimal repro: `["l","l","l","l","l","d","a","w"]` on `"alpha beta gamma"` —
cursor on the space between `alpha` and `beta`.

### B3 — `dl` at last character is a no-op

**Class:** ttt-vim bug.

`dl` (delete character under cursor via `d`+`l` motion) at the last character
of a line does nothing in ttt-vim. Vim deletes the character.

Minimal repro: `["$","d","l"]`.

### B4 — `dk`/`ck` at top line operates instead of aborting

**Class:** ttt-vim bug.

At line 1, `dk` should be a no-op (the `k` motion fails — there's no line
above). ttt-vim performs a linewise delete of the current line instead.

Minimal repro: `["d","k"]` on a file with cursor on line 1.

### B5 — `{count}D`/`d{count}$` leaves spurious empty line

**Class:** ttt-vim bug.

`2D` (or `d2$`) should delete from the cursor to end of the next line,
collapsing the two lines. ttt-vim leaves an empty line behind.

Minimal repro: `["2","D"]` on a multi-line file.

### B6 — post-`u` cursor positioned one column too far right

**Class:** ttt-vim bug.

After undo, ttt-vim places the cursor one column to the right of where Vim
places it. The buffer content matches, but because subsequent edits start from
a different position the divergence cascades.

Minimal repro: `["d","w","u"]` — after undo the cursor should return to the
original position but is off by one.

### B7 — reverse-repeat find (`,`) loses inclusivity under an operator

**Class:** ttt-vim bug. Excluded from alphabet pending fix.

`d,` (delete to the reverse-repeat of the last `f`/`t`) should be inclusive
(matching `d;` semantics). ttt-vim treats `,` as exclusive under operators,
deleting one character fewer than Vim.

Minimal repro: `["f","a",",","d",","]` — the `d,` deletes one char short.

`,` is excluded from `REPEAT_FIND` in the v1 alphabet so this doesn't generate
noise.
