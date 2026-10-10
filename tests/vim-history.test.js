import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "one alpha\ntwo beta\nthree gamma\nfour delta\nfive epsilon\n";
const CASES = [
  ["Ctrl-O returns to the position before a jump", ["3gg", "ctrl-o", "x"]],
  ["Ctrl-I returns to the departure position saved by Ctrl-O", ["3gg", "ctrl-o", "ctrl-i", "x"]],
  ["Tab is the terminal alias of Ctrl-I", ["3gg", "ctrl-o", "tab", "x"]],
  ["counted Ctrl-O traverses multiple jumps", ["3gg5gg", "2", "ctrl-o", "x"]],
  ["new jumps preserve older entries and deduplicate lines", ["3gg5gg", "ctrl-o", "2gg", "2", "ctrl-o", "x"]],
  ["search records its origin in the jumplist", ["/gamma", "enter", "ctrl-o", "x"]],
  ["operator motion probes do not add jumps", ["3ggdgg", "ctrl-o", "x"]],
  ["jumplist positions shift when lines are inserted", ["3ggggOnew", "escape", "ctrl-o", "x"]],
  ["g; finds the latest edit", ["xj$xggg;x"]],
  ["counted g; traverses earlier edits", ["xjxjxgg2g;x"]],
  ["g, traverses forward through edits", ["xjxjxgg2g;g,x"]],
  ["changes on the same line coalesce", ["xlxjxgg2g;x"]],
  ["insert typing records a change position", ["iQ", "escape", "j$iZ", "escape", "ggg;x"]],
];

describe("vim jump and change history", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
});
