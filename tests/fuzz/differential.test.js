// Phase 1 of the differential fuzzer (see DESIGN.md): NOT yet randomized.
//
// A hand-written set of fixed key sequences run through BOTH real Vim (the
// oracle) and ttt-vim, asserting identical saved output. This proves the
// plumbing and — crucially — the option parity (parity.js) before any fuzzing
// is layered on. A failure here is either a parity bug in the harness or a
// genuine ttt-vim divergence; both must be resolved before Phase 2.

import { describe, it, expect } from "vitest";
import { runVim } from "./vim-oracle.js";
import { runTtt } from "./ttt-runner.js";
import { normalize, diffLines } from "./normalize.js";

// Expand a plain string into one token per character. Named keys (escape,
// ctrl-r) are spliced in as array elements.
const chars = (s) => [...s];
const ESC = "escape";

// Brackets and quotes give text objects targets; mixed words exercise w/W/e;
// leading indent distinguishes ^ from 0.
const FIXTURE =
  [
    "alpha beta gamma delta", //
    "foo(bar, baz) qux",
    'say "hello world" now',
    "one two three four",
    "  indented line",
  ].join("\n") + "\n";

// Each case: a label and the token stream (arrays flatten together).
const CASES = [
  { name: "visual delete through the last character keeps the newline", tokens: chars("vjg_d") },
  { name: "missing outer pair leaves text intact", tokens: chars("jd2a(") },
  { name: "failed upward delete", tokens: chars("dk") },
  { name: "change at the end of a word", tokens: [...chars("ecwQ"), ESC] },
  { name: "delete through the next line", tokens: chars("2D") },
  { name: "counted inner word across a newline", tokens: chars("$d2iw") },
  { name: "failed backward change", tokens: [...chars("cbx"), ESC] },
  { name: "delete word (dw)", tokens: chars("dw") },
  { name: "delete char (x)", tokens: chars("x") },
  { name: "delete to word end (de)", tokens: chars("de") },
  { name: "delete count words (d2w)", tokens: chars("d2w") },
  { name: "delete line (dd)", tokens: chars("dd") },
  { name: "delete count chars (3x)", tokens: chars("3x") },
  { name: "delete to end (D)", tokens: [...chars("wl"), ..."D"] },
  { name: "yank line and paste (yyp)", tokens: chars("yyp") },
  { name: "yank words and paste (y2wP)", tokens: chars("y2wP") },
  { name: "change word (cwNEW<Esc>)", tokens: [...chars("cwNEW"), ESC] },
  { name: "change to end (C)", tokens: [...chars("wC"), ...chars("END"), ESC] },
  { name: "append at end (A!<Esc>)", tokens: [...chars("A!"), ESC] },
  { name: "insert at start (Ihi<Esc>)", tokens: [...chars("Ihi"), ESC] },
  { name: "open below (oNEW<Esc>)", tokens: [...chars("oNEW"), ESC] },
  { name: "open above (ONEW<Esc>)", tokens: [...chars("ONEW"), ESC] },
  // Regression for the vim-oracle <Esc>O SS3 disambiguation: Esc then O must be
  // two keys, not an escape sequence.
  { name: "escape then open above (<Esc>OX<Esc>)", tokens: [ESC, ...chars("OX"), ESC] },
  { name: "toggle case (~)", tokens: chars("~") },
  { name: "replace char (rZ)", tokens: chars("rZ") },
  { name: "join lines (J)", tokens: chars("J") },
  { name: "substitute char (sX<Esc>)", tokens: [...chars("sX"), ESC] },
  { name: "find + delete-till (jf,dt))", tokens: chars("jf,dt)") },
  { name: "change inside parens (jfbci(X<Esc>)", tokens: [...chars("jfbci("), ...chars("X"), ESC] },
  { name: "delete around parens (jfbda()", tokens: chars("jfbda(") },
  { name: 'change in quotes (jjci"Q<Esc>)', tokens: [...chars('jjci"'), ...chars("Q"), ESC] },
  { name: "delete inner word (diw)", tokens: chars("diw") },
  { name: "uppercase word (gUiw)", tokens: chars("gUiw") },
  { name: "named register yank/paste (\"ayyj\"ap)", tokens: chars('"ayyj"ap') },
  { name: "delete then undo (dwu)", tokens: [...chars("dw"), ..."u"] },
  { name: "delete, undo, redo (dwu<C-r>)", tokens: [...chars("dw"), "u", "ctrl-r"] },
  { name: "paragraph motion delete (d})", tokens: chars("d}") },
  { name: "delete around parens from before it (jda()", tokens: chars("jda(") },
];

// Genuine ttt-vim divergences surfaced during bring-up (see FINDINGS.md). These
// assert that ttt-vim currently DIFFERS from Vim, so the suite stays green while
// documenting the gap. When ttt-vim is fixed, the assertion flips — move the
// case up into CASES.
const KNOWN_DIVERGENCES = [
  // ttt's buffer always carries a trailing empty line; G lands on it instead of
  // the last content line, so Gdd deletes the phantom and the last line survives.
  { name: "goto end then dd (Gdd) — phantom last line", tokens: chars("Gdd") },
];

describe("differential: fixed sequences (Phase 1 parity)", () => {
  for (const c of CASES) {
    it(`${c.name} matches real Vim`, () => {
      const vim = runVim(FIXTURE, c.tokens);
      const ttt = runTtt(FIXTURE, c.tokens);
      if (normalize(vim) !== normalize(ttt)) {
        throw new Error(
          `Divergence for "${c.name}"\n` +
            `tokens: ${JSON.stringify(c.tokens)}\n` +
            `--- diff (- vim / + ttt) ---\n${diffLines(vim, ttt)}\n`,
        );
      }
      expect(normalize(ttt)).toBe(normalize(vim));
    });
  }
});

describe("differential: known divergences (documented in FINDINGS.md)", () => {
  for (const c of KNOWN_DIVERGENCES) {
    it(`${c.name} still differs from Vim`, () => {
      const vim = runVim(FIXTURE, c.tokens);
      const ttt = runTtt(FIXTURE, c.tokens);
      // If this ever becomes equal, ttt-vim fixed the gap — promote to CASES.
      expect(normalize(ttt)).not.toBe(normalize(vim));
    });
  }
});
