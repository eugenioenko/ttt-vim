import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";

const INPUT = "foo one\nbar two\nfoo three\nbar four\nfoo five\n";
const CASES = [
  ["normal executes at the current cursor", ["3l:normal x", "enter"]],
  ["normal preserves a trailing space as a replacement key", [":normal r ", "enter"]],
  ["global normal preserves trailing spaces in inserted text", [":g/foo/normal A ", "enter"]],
  ["normal executes at column one on every addressed line", [":1,3normal x", "enter"]],
  ["normal! inserts on every addressed line", [":1,3normal! IQ", "enter"]],
  ["normal executes macros over a range", ["qaA!", "escape", "q:2,4normal @a", "enter"]],
  ["normal range is one undo step", [":1,3normal x", "enter", "u"]],
  ["@: repeats the last Ex command at the new cursor", [":s/foo/Q/", "enter", "2j@:"]],
  ["counted @: repeats Ex copy", [":t0", "enter", "2@:"]],
  ["global deletes each originally matching line", [":g/foo/d", "enter"]],
  ["vglobal deletes each nonmatching line", [":v/foo/d", "enter"]],
  ["global! inverts matching", [":g!/foo/d", "enter"]],
  ["global restricts its range", [":1,3g/foo/d", "enter"]],
  ["global substitutions use the existing regex subset", [":g/foo/s/o/X/g", "enter"]],
  ["global normal commands execute once per original matching line", [":g/foo/normal A!", "enter"]],
  ["global copy does not revisit newly inserted matching lines", [":g/foo/t.", "enter"]],
  ["global move preserves the identity of selected original lines", [":g/foo/m0", "enter"]],
  ["global is one undo step", [":g/foo/d", "enter", "u"]],
  ["global can reuse the search pattern", ["/foo", "enter", ":g//d", "enter"]],
  ["global accepts a different delimiter", [":g#foo#d", "enter"]],
  ["global can append matching lines to a register", ['"ayy:g/foo/y A', "enter", '"ap']],
  ["global reverses the logical buffer", [":g/^/m0", "enter"]],
  ["global explicit % excludes the trailing separator", [":%g/^/m0", "enter"]],
  ["global moves matching lines to the logical end", [":g/foo/m$", "enter"]],
  ["global supports :v/./d to delete empty lines", ["o", "escape", ":v/./d", "enter"]],
  ["a recorded Ex command replays through a macro", ["qa:s/foo/Q/", "enter", "q2j@a"]],
  ["a recorded search replays through a macro", ["qa/foo", "enter", "qgg@ax"]],
  ["@@ can repeat @:", [":s/foo/Q/", "enter", "2j@:2j@@"]],
];

describe("vim Ex execution", () => {
  for (const [name, tokens] of CASES) {
    it(name, () => expect(runTtt(INPUT, tokens)).toBe(runVim(INPUT, tokens)));
  }
  it("global matches empty lines with ^$", () => {
    const input = "one\n\ntwo\n\nthree\n";
    const tokens = [":g/^$/d", "enter"];
    expect(runTtt(input, tokens)).toBe(runVim(input, tokens));
  });
});
