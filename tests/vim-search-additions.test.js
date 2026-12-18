import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "foo foobar foo\nbar foo food\nend foo\n";
const CASES = [
  ["visual forward search extends the selection", ["v/foo", "enter", "d"]],
  ["visual backward search extends the selection", ["2j$v?foo", "enter", "d"]],
  ["visual n extends to the next match", ["/foo", "enter", "vnd"]],
  ["visual counted n extends over multiple matches", ["/foo", "enter", "v2nd"]],
  ["visual N reverses the search direction", ["/foo", "enter", "vNd"]],
  ["cancelled visual search restores the selection", ["vl/foo", "escape", "d"]],
  ["cancelled visual search preserves a dollar selection's newline", ["v$/foo", "escape", "d"]],
  ["search replaces dollar geometry before visual dot-repeat", ["v$/foo", "enter", "dj."]],
  ["linewise visual search keeps a linewise selection", ["V/end", "enter", "d"]],
  ["g* finds a partial word", ["g*x"]],
  ["g# searches backwards for a partial word", ["$bg#x"]],
  ["counted g* skips partial matches", ["2g*x"]],
  ["gn selects the match under the cursor", ["/foo", "enter", "gggnd"]],
  ["gn finds the next match when outside a match", ["/foo", "enter", "gg3lgnd"]],
  ["counted gn selects the nth match", ["/foo", "enter", "gg2gnd"]],
  ["cgn changes a whole match", ["/foo", "enter", "ggcgnQ", "escape"]],
  ["dot after cgn changes the next match", ["/foo", "enter", "ggcgnQ", "escape", "."]],
  ["counted cgn changes the nth match", ["/foo", "enter", "gg2cgnQ", "escape"]],
  ["repeated visual gn extends through the next match", ["/foo", "enter", "gggngnd"]],
  ["repeated gn advances over single-character matches", ["/o", "enter", "gggngnd"]],
];

describe("vim search selection additions", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
});
