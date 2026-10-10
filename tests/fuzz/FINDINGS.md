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

**Class:** missing feature. **Fixed** (2026-08-23): when the backward search
finds no block, the object scans forward on the current line for the next
opening bracket; counts keep reaching outward to the enclosing pair. Promoted
to a regular parity case in differential.test.js.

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

**Class:** ttt-vim bug. **Fixed** (2026-08-23).

After undo, ttt-vim placed the cursor at the change *end* (whatever core's
`editor.undo` restores) instead of Vim's change *start*. The buffer content
matched, but because subsequent edits started from a different position the
divergence cascaded.

Minimal repro: `["d","w","u"]` — after undo the cursor should return to the
original position but was off by one.

**Contract now implemented:** the plugin keeps a stack of change-boundary
positions in parallel with core's undo history. Each group records the
begin position (per Vim's rules below) plus an `after_pos` (the cursor when
`end_undo_group` runs) and an `insert` flag (set when the group closes via
`leave_insert`, i.e. i/I/a/A/o/O/s/S/C/c{motion}/R sessions). `step_back`
(`u`) restores the begin position; `step_forward` (`Ctrl-R`) restores the
begin position for insert groups and the `after_pos` for other groups. The
stack truncates the redo side on every new edit, exactly when core does;
counts step repeatedly and clamp at the end of history; a failed step (empty
history) moves nothing. The begin position follows Vim's rules:

- charwise ops and insert sessions (i/I/a/A/o/O/s/S/C/R/c): the press position
  (insert start), clamped to the post-undo buffer. Charwise `d`/`c` also begin
  at the range start rather than the press column (`4ld0` → column 1);
- linewise `d`/`c` with a motion (`d2j`, `cG`): start line, press column;
- doubled forms (`dd`, `cc`) and `S`: start line, first non-blank — except a
  press at column 1, which stays at column 1.

Clipboard paste (`"+p`, which core owns as its own undo step) gets a synthetic
stack entry so it stays in sync with core's history.

Known remaining divergence (not yet fixed): Vim's redo restores the same
change-start position as undo for *all* groups, but the `after_pos` model
lands redo on the post-change cursor for non-insert groups. This matches Vim
for charwise `d`/`c` (where the change start and the post-op cursor coincide)
but diverges for linewise deletes, indents, and visual groups (probes: `dd`
redo lands on the first non-blank of the start line in Vim, on the post-delete
line under the `after_pos` model). The differential suite compares file
content, not cursor position, so this is invisible to it; it needs a cursor
probe to surface.

**Oracle harness notes** (the differential suite's PTY oracle, `vim-oracle.js`,
needed three fixes while B6 was being verified):
- Vim processes an input burst as one batch and *drops* a redo that lands in
  the same batch as the undo it replays — the keyfile is now streamed in
  bursts with a pause after `u` and Ctrl-R;
- `script -qec` splits its command on spaces, so the whole Vim invocation must
  be shell-quoted as one word;
- `printf %b` octal escapes consume up to three digits, so `\0153x` became
  `kx` (the CR vanished into the following digit); control bytes are now
  emitted as `\xHH` (exactly two hex digits, never over-consumes).

### B7 — reverse-repeat find (`,`) loses inclusivity under an operator

**Class:** ttt-vim bug. Excluded from alphabet pending fix.

`d,` (delete to the reverse-repeat of the last `f`/`t`) should be inclusive
(matching `d;` semantics). ttt-vim treats `,` as exclusive under operators,
deleting one character fewer than Vim.

Minimal repro: `["f","a",",","d",","]` — the `d,` deletes one char short.

`,` is excluded from `REPEAT_FIND` in the v1 alphabet so this doesn't generate
noise.

## Class-D findings (text objects and sentence motions, 2026-08-23)

### C4 — `(` / `)` sentence motions missing

**Class:** missing feature. **Fixed.** `(` / `)` are now MOTIONS built on the
whole-buffer sentence scan: `)` jumps to the next sentence start (or the
paragraph end at the last sentence), `(` to the previous (failing at the first,
which aborts operators). Sentence boundaries follow Vim's rules: blank lines
end sentences (and are themselves the next sentence's start), an ellipsis
always ends a sentence, and a single period followed by whitespace + a
lowercase letter is an abbreviation, not an end. The scan is one whole-buffer
flatten per sentence op — a documented perf trade (REFERENCE.md).

### C5 — word text objects clamp at line end

**Class:** divergence. **Fixed** with Vim's verified counted-`iw` model:
words are iskeyword runs (punctuation is a separator), counts walk across
lines, an odd count consumes (count+1)/2 words with no trailing separator, an
even count consumes count/2 words plus the separator. Known residual: even
counts >= 22 crossing a line are one position off (Vim's own walk stutters at
line breaks) — the corpus seed 181 matches anyway.

### C6 — visual-mode `z` arms pending-z and swallows the next key

**Class:** divergence. **Fixed.** Vim has no z-commands in visual mode; only
`g` arms the pending prefix there.

### D1 — `d"` after an operator is the quote object, not a register prefix

**Class:** divergence. **Fixed.** `d"` == `da"` in Vim; a failed find motion
discards a pending register prefix (`"cFo` + `p` uses the unnamed register).

### D2 — counted `{` fails at the top paragraph; `3dap` overruns no-op

**Class:** divergence. **Fixed.** Vim's `5{` from the top paragraph's EOL
stays put (no paragraph boundary above), while a plain `{` still goes to the
paragraph start. A counted `ap` that overruns the available paragraphs
deletes nothing (3dap on a 2-paragraph buffer).

## Class-C findings (undo-granularity investigation)

A dedicated investigation into `u`/`Ctrl-R` parity that initially looked like
four ttt-vim bugs and turned out to be one harness artifact.

### C2 — undo-granularity divergences (seeds 121/144/46/17)

**Class:** harness artifact. **Resolved** (2026-08-23).

**Symptom:** seeds 121, 144, 46, and 17 diverged only in how many edits a
single `u` undid — ttt-vim undid one command per press, Vim undid whole
batches at once.

**Root cause:** the oracle ran `vim -s <keyfile>`. Vim feeds `-s` scripts as
*typeahead*, and Vim merges consecutive edits into one undo block for
typeahead input (verified with `:undolist` on this machine). Interactive Vim —
through a real terminal — records each command as its own undo block, which is
what ttt-vim implements. The fuzzer replays keys a user would type, so the
oracle itself was wrong, not the plugin.

**What was changed:** `vim-oracle.js` now drives Vim through a real PTY
(`script -qec 'vim -u NONE -N -i NONE -n <input>' /dev/null` with the keyfile
piped to stdin) instead of `-s`. Because Vim processes an input burst as one
batch, the keyfile is streamed in chunks split after every `u` and Ctrl-R byte
(~15 ms gaps) so redo replays correctly; control bytes are shell-escaped as
`\xHH` hex escapes, never octal (`\0153x` → `kx` — the octal escape swallows
the following digit). Full design rationale in `DESIGN.md`.

**Resolution:** seeds 121, 144, and 17 now match; previously-matching seeds
(1, 3, 5) still match — no false divergences introduced. Seed 46 still
diverges, but its residual difference is the genuine B6 post-`u` cursor bug
(see B6), not undo granularity.
