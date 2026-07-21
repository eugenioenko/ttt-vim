// The v1 fuzzer alphabet: the implemented, deterministic subset of Vim that
// ttt-vim is expected to match byte-for-byte (DESIGN gotcha #2). This is the
// coupling point between the fuzzer and the spec surface — grow it as coverage
// grows.
//
// Deliberately EXCLUDED for v1 (see FINDINGS.md for the "why"):
//   - G, H, M, L and screen-scroll motions — G lands on ttt's phantom trailing
//     empty line, and H/M/L depend on viewport parity. (finding: phantom-line)
//   - bracket text objects i( a( i[ a[ i{ a{ — Vim scans forward on the line to
//     find the block; ttt-vim requires the cursor inside it. (finding: no-fwd-scan)
//   - :ex, :s, / ? n N search — regex-dialect / command-line surface, later phase.
//   - > < == indentation operators — indent-engine parity, later phase.
//   - system clipboard "+ "*, macros, marks, . repeat — later phases.

// Cursor-placing motions that never jump to EOF (so they don't reach the phantom
// line from a short sequence started near the top of a tall buffer).
export const MOTIONS = ["h", "j", "k", "l", "w", "W", "b", "B", "e", "E", "0", "^", "$", "gg"];

// Motions that consume a target character (f{c} etc.).
export const FIND_MOTIONS = ["f", "F", "t", "T"];
// `,` excluded: B7 — reverse-repeat loses inclusivity under operators (FINDINGS.md).
export const REPEAT_FIND = [";"];

// Operators composed with a motion / text object / doubled form.
export const OPERATORS = ["d", "c", "y"];

// Word/quote text objects only — no bracket objects for v1 (see above).
export const TEXT_OBJECTS = ["iw", "aw", "iW", "aW", 'i"', 'a"', "i'", "a'"];

// Standalone normal-mode edits. r, s, and C take extra input and are emitted
// specially by the generator (C enters insert mode).
export const SIMPLE_EDITS = ["x", "X", "D", "~", "J", "p", "P"];

// Commands that enter insert mode.
export const INSERT_ENTER = ["i", "I", "a", "A", "o", "O"];

// Named registers used as "{reg} prefixes. Small set keeps collisions frequent
// enough to exercise the register table.
export const REGISTERS = ["a", "b", "q"];

// Targets for f/F/t/T and r — chars likely to occur in the corpus so the motion
// actually moves. Includes brackets/quotes/punctuation present in fixtures.
export const TARGETS = [..."abcdeioqrstuwxyz.,;:()[]{}\"'-_=+"];

// Characters typed in insert mode. No space (the --exec `type` step is trimmed)
// and no newline (not a single-key token); both editors insert these literally.
export const INSERT_CHARS = [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJ0123456789.,;:!?()[]{}\"'-_=+*/"];
