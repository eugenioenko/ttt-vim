# Differential fuzzer — ttt-vim vs. real Vim

A seeded, property-based conformance test. It generates a random sequence of
Vim keystrokes, applies it to **ttt-vim** and to **real Vim** (the oracle),
saves both resulting files, and compares them. Identical output ⇒ spec-
compliant for that sequence. Divergence ⇒ a bug in ttt-vim (or a *known,
allowlisted* intentional difference).

The whole point is to find the subtle semantic bugs that hand-written example
tests miss — off-by-one motion boundaries, operator/linewise edge cases, count
interactions — by letting a fuzzer explore the command space and holding the
output against the reference implementation.

## Why this works

ttt-vim was built to match Vim semantics, and Vim is the de-facto spec. Instead
of encoding "what should `d2w` do" as an assertion, we ask real Vim and compare.
The oracle is always right by definition, so every divergence is either a real
bug or something we consciously chose to do differently (and must allowlist).

## Architecture

```
seed ─▶ generator ─▶ key sequence ─┬─▶ ttt runner  ─▶ out_ttt
                                   └─▶ vim runner  ─▶ out_vim
                                              compare(out_ttt, out_vim)
                                    same ⇒ pass   diff ⇒ report {seed, keys, diff}
```

Five components:

1. **Generator** — deterministic seeded RNG → a list of key *tokens* (e.g.
   `["d", "2", "w", "x", "escape"]`). Only emits the supported, deterministic
   subset (see Alphabet). Same seed ⇒ same sequence, always.
2. **ttt runner** — translates tokens to `--exec` steps (`type` for literal
   runs, `key` for named/modified keys), reusing `tests/env.js` + the
   `tui.js`-style harness. Ends by forcing normal mode and `:w`.
3. **vim runner** — streams the tokens as keystrokes into a real PTY (`script`)
   so Vim records undo per command, exactly like an interactive session (see
   "Real Vim (oracle)" below — `-s` typeahead merges undo blocks and produced
   false divergences, tracked as C2).
4. **Comparator** — normalizes both output files (trailing newline, see below)
   and byte-compares.
5. **Reporter** — on divergence, prints `{ seed, tokens, out_ttt, out_vim,
   unified diff }` so the failure reproduces from the seed alone.

## Driving each side

### Real Vim (oracle)

```sh
printf %b ':<keys>' | script -qec 'vim -u NONE -N -i NONE -n input.txt' /dev/null
```

- `-u NONE` no vimrc, `-N` nocompatible, `-i NONE` no viminfo, `-n` no swap.
- `script` (util-linux) allocates a real PTY, so the keystrokes arrive exactly
  as if a user typed them interactively. **Why a PTY and not `-s <keyfile>`:**
  `vim -s` feeds its script as *typeahead*, and Vim merges consecutive edits
  into a single undo block for typeahead input (verified with `:undolist`).
  Interactive Vim — through a PTY or a terminal — records each command as its
  own undo block. The fuzzer replays keys a user would type, so the oracle must
  behave like interactive Vim; `-s` made `u`/`Ctrl-R` parity impossible and
  reported false divergences (class C2 in FINDINGS.md).
- The keyfile stream is `:set <options><CR>` + fuzzed body + a
  return-to-normal-and-save tail (`<Esc><Esc>:wq!<CR>`, `<Esc>` = byte `0x1b`,
  `<CR>` = `0x0d`).
- **Chunked burst delivery.** The keyfile is piped in bursts, split after every
  `u` and `Ctrl-R` (`0x12`) byte with ~15 ms gaps. Vim processes an entire input
  burst as one batch: a redo (`Ctrl-R`) that lands in the same batch as the undo
  (`u`) it replays is silently dropped. A sub-10 ms gap restores it — a user
  types slower than a pipe, so the oracle inserts the gap.
- **`<Esc>` disambiguation.** Piped at full speed, `<Esc>` immediately followed
  by `O` or `[` is parsed as an SS3/CSI escape *sequence* (a function key), not
  two keypresses. `disambiguateEsc()` inserts `<C-\><C-N>` between them — a
  no-op that asserts normal mode — so Vim sees the two discrete keys. The
  inserted `0x1c` byte is harmless only because the chunked delivery delays it
  until after Vim has set raw mode (ISIG off); before that, `0x1c` from a PTY
  line discipline with ISIG enabled delivers SIGQUIT.
- **Byte quoting.** Keyfile bytes are shell-escaped as `\xHH` (printf `%b` hex
  escapes). Never octal: `%b` parses up to three octal digits, so `\015` (CR)
  followed by `3` becomes octal 0153 = `'k'` — the CR *and* the count digit
  silently vanish, and count-prefixed keys no-op (this exact corruption was the
  "3x" divergence fixed in the oracle).
- `script`'s typescript goes to `/dev/null` and the PTY screen output to the
  stdout pipe; Vim must exit via the typed `:wq!` — a timeout guards a replay
  that leaves Vim waiting for a key. The embedded command and input path are
  shell-escaped (`shq`) because `script -c` runs its command through a shell.

### ttt-vim

Reuse the existing harness: `bin/ttt --plugin <init.lua> --exec-split-on <sep>
--exec "<steps>"` with `TTT_CONFIG_DIR` pointed at a temp dir whose
`settings.json` matches the Vim options. Binary comes from `.ttt-bin/ttt` via
`scripts/prepare-ttt.sh`. Token→step translation: coalesce runs of literal
printable keys into one `type`, emit `key <name>` for Esc/Enter/Ctrl-*, insert
`wait` only where the harness needs it. End with `key escape` ×2 then a write.

## Gotchas → design constraints

These are the difference between a useful fuzzer and a divergence generator.

1. **Option parity.** ttt-vim's editing model must be mirrored in Vim exactly.
   At minimum: `set noautoindent nosmartindent nocindent` (ttt-vim does not
   autoindent), matching `shiftwidth` / `tabstop` / `expandtab`, and
   `set nofixeol noeol` (or normalize, below). Any mismatched option is a false
   positive. Maintain the canonical option set in one place, applied to both
   sides.

2. **Alphabet = implemented ∩ deterministic.** The generator must only emit
   keys ttt-vim actually implements (per `REFERENCE.md` / `cheatsheet.md`).
   Emitting `zf`, `gq`, unsupported folds, etc. produces guaranteed non-bug
   divergence. The alphabet is the coupling point between the fuzzer and the
   spec surface — grow it as coverage grows.

3. **Allowlist intentional divergences.** ttt-vim deliberately differs from Vim
   in documented spots (`REFERENCE.md` "known gaps"): `Y` = `y$` (neovim-style,
   not `yy`), `is`/`as` paragraph-scoped, blockwise `A` does not space-pad,
   blockwise yank stored charwise, etc. Either exclude the triggering commands
   from the generator, or post-filter known-divergent outputs. Prefer
   exclusion for v1 — simpler and unambiguous.

4. **Trailing-newline / eol.** Vim manages `eol`/`fixeol`; ttt may differ.
   Normalize before compare (strip a single trailing `\n` from both) or pin
   Vim's options to match. Pick one and document it.

5. **End-state normalization.** A random sequence can stop mid-insert or
   mid-visual. Append several `<Esc>` then a write to **both** sides so we
   compare committed file content, not transient editor state. Compare file
   bytes only — never cursor position (it is not observable identically and is
   not the property under test).

6. **Exclude nondeterministic / environmental commands.** System clipboard
   (`"+` / `"*`), anything timing- or environment-dependent. Named registers
   `a`–`z` are internal and fine.

7. **Search / substitution regex dialect.** ttt-vim implements only a
   *translated subset* of Vim regex. `/`-patterns and `:s` will diverge on
   dialect, not correctness. v1: exclude `:s`; restrict `/` patterns to literal
   characters, or exclude search entirely.

8. **Total determinism.** Fixed input file, fixed key sequence, `-u NONE -i
   NONE -n` for Vim, fixed `TTT_CONFIG_DIR` for ttt. The *only* source of
   randomness is the seeded RNG. A run must be byte-reproducible from its seed.

## Command alphabet — v1

Start small and correct, widen over time.

- **Motions:** `h j k l w W b B e E 0 ^ $ g_ gg G { } f{c} F{c} t{c} T{c} ; ,`
  with small counts.
- **Operators:** `d c y > <` composed with the motions above and with counts;
  doubled forms `dd cc yy`.
- **Text objects (after an operator):** `iw aw i" a" i( a( i{ a{ i[ a[`.
- **Simple edits:** `x X D C s S r{c} ~ J p P`.
- **Registers:** named `a`–`z` prefixes on yank/delete/paste.
- **Undo:** `u`, `Ctrl-R`.

Deferred to later phases: `:`-ex commands, `:s` substitution, `/ ? n N * #`
search, macros, `.` repeat, marks, blockwise visual, clipboard, folds, tabs,
window motions. UTF-8 input (high-value differential target given ttt-vim's
explicit rune handling, but Vim's column semantics need separate parity work).

## Input corpus

Seeded, varied, but controlled. v1: ASCII, mixed line lengths, punctuation,
blank lines, indentation, bracket/quote pairs (so text objects have targets),
some repeated words (so `f`/`;`/search-later have targets). Keep files short
(5–30 lines) so shrinking is tractable and diffs are readable.

## Failure handling

- On divergence, emit `{ seed, tokens, input, out_ttt, out_vim, diff }` and fail
  the test with enough to reproduce from the seed alone.
- **Shrinking (nice-to-have):** once a failing sequence is found, bisect / drop
  tokens to find the minimal subsequence that still diverges. Hugely improves
  the signal of a bug report.
- Run a fixed batch of seeds per CI run (e.g. seeds 1..N) so failures are
  deterministic and re-runnable, plus optionally a time-boxed random-seed
  explore locally.

## Layout (to build)

```
tests/fuzz/
  DESIGN.md            (this file)
  alphabet.js          supported, deterministic token set + weights
  generator.js         seeded RNG → token[]
  vim-oracle.js        tokens → keyfile, run vim, read output
  ttt-runner.js        tokens → --exec steps, run ttt, read output
  normalize.js         eol / end-state normalization + byte compare
  differential.test.js vitest: for seed in batch → generate → run both → compare
```

Prereq: real Vim must be on PATH (local dev has Vim 8.2; CI must install it),
plus `script` from util-linux for the PTY.

## Phasing

1. Harness skeleton + option parity: drive both sides with a *hand-written*
   fixed sequence, confirm identical output on a known-good case. Proves the
   plumbing and option set before any fuzzing.
2. Generator over the v1 alphabet; run a batch of seeds; triage the first
   divergences (expect to find real bugs and/or missing allowlist entries).
3. Shrinking + reporter polish.
4. Widen the alphabet (search, `.`, macros, blockwise), then UTF-8 corpus.

See also `../../REFERENCE.md` (supported keys + known gaps — the allowlist
source of truth).
