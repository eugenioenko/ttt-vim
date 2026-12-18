import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "alpha beta gamma\nsecond line words\nthird row text\nfourth line here\nfifth row now\n";
const CASES = [
  ["dot repeats a characterwise deletion", ["vlldj."]],
  ["dot ignores a new count for a visual operation", ["vlldj5."]],
  ["dot repeats a backward character selection", ["4lvhhdj."]],
  ["dot repeats a multiline character selection", ["vjlld."]],
  ["dot repeats a linewise deletion", ["Vjd."]],
  ["dot repeats visual change and its inserted text", ["vllcQ", "escape", "j."]],
  ["dot repeats linewise change", ["VjcQ", "escape", "j."]],
  ["dot repeats case conversion", ["vllUj."]],
  ["dot repeats g-prefixed case operators", ["vllg~j."]],
  ["dot repeats visual character replacement", ["vllrZj."]],
  ["dot repeats visual indent with its operator count", ["Vj2>j."]],
  ["dot repeats visual dedent", ["Vj>Vj<j."]],
  ["dot repeats visual join", ["VjJj."]],
  ["dot repeats visual gJ without adding spaces", ["VjgJj."]],
  ["dot repeats a named-register visual paste", ['"aywvll"apj.']],
  ["visual yank preserves the preceding dot target", ["xvlyj."]],
  ["dot repeats through the new line's end after visual dollar", ["v$dj."]],
  ["dot repeats block deletion", ["ctrl-v", "jldj."]],
  ["dot repeats block case conversion", ["ctrl-v", "jlUj."]],
  ["dot repeats block replacement", ["ctrl-v", "jlrZj."]],
  ["dot repeats block change", ["ctrl-v", "jlcQ", "escape", "j."]],
  ["dot repeats block insertion", ["ctrl-v", "jlIQ", "escape", "j."]],
  ["dot repeats block append", ["ctrl-v", "jlAQ", "escape", "j."]],
  ["a repeated visual change is one undo step", ["vllcQ", "escape", "j.u"]],
  ["block insertion controls do not close tabs", ["ctrl-v", "jIxy", "ctrl-w", "Q", "escape"]],
];

describe("vim visual dot repeat", () => {
  const shortLine = "abcdef\nX\nabc def ghi\nline4\n";
  for (const command of ["vllcQ", "v$cQ"]) {
    it(`repeats ${command} with Vim's line break behavior on short lines`, () => {
      const tokens = [command, "escape", "j."];
      expect(runTtt(shortLine, tokens)).toBe(runVim(shortLine, tokens));
    });
  }

  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
});
