import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "  one alpha\n    two beta\nthree gamma\nfour delta\n";
const CASES = [
  ["gp leaves the cursor after a characterwise paste", ["wywgpX"]],
  ["gP leaves the cursor after a characterwise paste before the cursor", ["wywgPX"]],
  ["gp leaves the cursor below a linewise paste", ["yygpX"]],
  ["gP leaves the cursor below a linewise paste before the cursor", ["yygPX"]],
  ["counted gp advances after all pasted lines", ["yy2gpX"]],
  ["gp advances after a multiline characterwise paste", ["vyj$y", "escape", "gpX"]],
  ["]p adjusts linewise indentation to the current line", ['"ayyj]p']],
  ["[P adjusts indentation before the current line", ['"ayyj[P']],
  ["]P and [p are aliases of [P", ['"ayyj]Pj[p']],
  ["indent adjustment preserves relative indentation", ['"a2yy2j]p']],
  ["indent adjustment honors counts and named registers", ['"ayyj2"a]p']],
  ["dot repeats the paste variant at the new line's indentation", ['"ayyj]p2j.']],
  ["indent adjustment and paste are one undo step", ["yyj]pu"]],
];

describe("vim paste variants", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
});
