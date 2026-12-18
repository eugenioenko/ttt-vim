import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "alpha beta gamma\nsecond line\nthird row\n";
const CASES = [
  ["Ctrl-W deletes the preceding word without closing the tab", ["A", "ctrl-w", "Q", "escape"]],
  ["Ctrl-W skips whitespace and stops at a word boundary", ["A  ", "ctrl-w", "Q", "escape"]],
  ["Ctrl-W treats punctuation as a separate word", ["A.foo", "ctrl-w", "ctrl-w", "Q", "escape"]],
  ["Ctrl-U stops at the insert start after new typing", ["5liXY", "ctrl-u", "Q", "escape"]],
  ["Ctrl-U deletes the line prefix when no new text precedes it", ["5li", "ctrl-u", "Q", "escape"]],
  ["Ctrl-H deletes a character", ["iXY", "ctrl-h", "Q", "escape"]],
  ["Ctrl-H joins at the start of a line", ["ji", "ctrl-h", "Q", "escape"]],
  ["Ctrl-R inserts a characterwise register", ['"aywA', "ctrl-r", "a", "escape"]],
  ["Ctrl-R inserts a linewise register as typed text", ['"ayyA', "ctrl-r", "a", "escape"]],
  ["Ctrl-R inserts the last search pattern", ["/beta", "enter", "i", "ctrl-r", "/", "escape"]],
  ["Ctrl-R inserts the small-delete register", ["diwi", "ctrl-r", "-", "escape"]],
  ["Ctrl-R % has Vim's insertion and cursor behavior", ["i", "ctrl-r", "%", "escape", "d0"]],
  ["Ctrl-R inserts the last command line", [":2", "enter", "i", "ctrl-r", ":", "escape"]],
  ["Ctrl-R inserts the last inserted text", ["iXY", "escape", "ji", "ctrl-r", ".", "escape"]],
  ["Ctrl-R inserts nothing from the blackhole register", ["i", "ctrl-r", "_", "Q", "escape"]],
  ["Ctrl-R can be cancelled without leaving insert", ["i", "ctrl-r", "escape", "XY", "escape"]],
  ["dot repeats deletion of pre-existing text", ["A", "ctrl-w", "Q", "escape", "j."]],
  ["dot repeats inserted register text after its register changes", ['"aywA', "ctrl-r", "a", "escape", 'j"ayw.']],
  ["counted insert replays word deletion", ["3iXY", "ctrl-w", "Q", "escape"]],
  ["counted insert replays line deletion", ["3iXY", "ctrl-u", "Q", "escape"]],
  ["macros replay insert word deletion", ["qaA", "ctrl-w", "Q", "escape", "qj@a"]],
  ["insert controls remain one undo step", ["iXY", "ctrl-w", "Q", "escape", "u"]],
  ["Ctrl-H and Backspace repeat together", ["A", "ctrl-h", "Q", "backspace", "escape", "j."]],
];

describe("vim insert-mode keys", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => {
      expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens));
    });
  }
  it("Ctrl-W is consumed even at the start of the file", () => {
    expect(runTtt(INPUT, ["i", "ctrl-w", "Q", "escape"])).toBe("Q" + INPUT);
  });
  it("Ctrl-R + uses the editor clipboard without closing the tab", () => {
    expect(runTtt(INPUT, ['vll"+yA', "ctrl-r", "+", "escape"])).toBe("alpha beta gammaalp\nsecond line\nthird row\n");
  });
});
