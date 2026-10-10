import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "one\n  two\nthree\nfour\nfive\n";
const CASES = [
  ["move a range down", [":1,2m4", "enter"]],
  ["move a range to the start", [":3,4m0", "enter"]],
  ["move a range to the logical end", [":1,2m$", "enter"]],
  ["copy to the logical end", [":1,2t$", "enter"]],
  ["put at the logical end", ['"ayy:$put a', "enter"]],
  ["move preserves named registers", ['"ayw:1,2m4', "enter", '"ap']],
  ["move carries marks with the moved lines", ["jma:2m4", "enter", "`ax"]],
  ["move is one undo step", [":1,2m4", "enter", "u"]],
  ["copy a range with :t", [":1,2t4", "enter"]],
  ["copy before the first line with :co", [":2,3co0", "enter"]],
  ["copy into its own source range", [":1,3copy2", "enter"]],
  ["copy uses relative destinations", ["j:1t+2", "enter"]],
  ["yank a range into a named register", [":1,2y a", "enter", '"ap']],
  ["count after :y starts at the last range address", [":1,2y a 2", "enter", '"ap']],
  ["put a charwise register linewise", ['"ayw:3put a', "enter"]],
  ["put a linewise register before the first line", ['"ayy:0put a', "enter"]],
  ["put! puts before the addressed line", ['"ayy:3put! a', "enter"]],
  ["visual Ex copy uses saved visual marks", ["Vj:t4", "enter"]],
];

describe("vim Ex line operations", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
  it("rejects moving a range into itself", () => {
    expect(runTtt(INPUT, [":1,3m2", "enter"])).toBe(INPUT);
  });
});
