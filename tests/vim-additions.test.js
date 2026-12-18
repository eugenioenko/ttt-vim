import { describe, it, expect } from "vitest";
import { runTtt } from "./fuzz/ttt-runner.js";
import { runVim } from "./fuzz/vim-oracle.js";
import * as tui from "./tui.js";
import { createTempDir, createTempFile, cleanupDir } from "./helpers.js";
import { VIM_PLUGIN } from "./env.js";

describe("vim additional insert and motion commands", () => {
  const cases = [
    ["gI inserts at column one, preserves counts and dot", "  alpha\n  beta\n", ["2gIQ", "escape", "j."]],
    ["backward unclosed paren motion composes with delete", "a (b (c d) e) f\n", ["fed[("]],
    ["counted backward paren motion skips a nested pair", "a (b (c d) e) f\n", ["fd2[(x"]],
    ["forward unclosed paren motion composes with delete", "a (b (c d) e) f\n", ["fcd])"]],
    ["backward braces span lines", "{\n  {\n    body\n  }\n}\n", ["2j[{x"]],
    ["forward braces span lines", "{\n  {\n    body\n  }\n}\n", ["2j]}x"]],
    ["bracket motions extend characterwise selections", "a (b (c d) e) f\n", ["fcv])d"]],
    ["counted bracket motions extend linewise selections", "{\n  {\n    body\n  }\n}\n", ["2jV2[{d"]],
    ["failed bracket operator preserves the buffer", "alpha\n", ["d])"]],
  ];
  for (const [name, input, tokens] of cases) {
    it(name, () => expect(runTtt(input, tokens)).toBe(runVim(input, tokens)));
  }
});

describe("vim screen position variants", () => {
  for (const key of [".", "-", "enter"]) {
    it(`z${key} moves to first nonblank and scrolls`, () => {
      const dir = createTempDir();
      try {
        const file = createTempFile(dir, "test.txt", Array.from({ length: 80 }, (_, i) => `    row ${i + 1}`).join("\n"));
        tui.start("--plugin", VIM_PLUGIN, file);
        tui.setSize(80, 20);
        tui.wait(300);
        tui.type("40gg$lz");
        if (key === "enter") tui.press("enter"); else tui.type(key);
        const shot = tui.snapshot();
        const screen = tui.run().snapshots[shot];
        expect(screen).toContain("Ln 40, Col 5");
        const visible = [...screen.matchAll(/│\s+(\d+)\s{2}/g)].map(m => Number(m[1]));
        if (key === "enter") expect(visible[0]).toBe(40);
        else if (key === "-") expect(visible.at(-1)).toBe(40);
        else expect(visible).toContain(40);
      } finally { cleanupDir(dir); }
    });
  }
});

describe("vim exit shortcuts", () => {
  it("ZZ saves edits and exits", () => {
    expect(runTtt("alpha\n", ["iQ", "escape", "ZZ"])).toBe("Qalpha\n");
  });
  it("ZQ discards edits and exits", () => {
    expect(runTtt("alpha\n", ["iQ", "escape", "ZQ"])).toBe("alpha\n");
  });
});

describe("vim visual and relative Ex addresses", () => {
  const input = "one alpha\ntwo alpha\nthree alpha\nfour alpha\n";
  const cases = [
    ["visual colon supplies the selected line range", ["Vj:s/alpha/X/", "enter"]],
    ["backward visual range is normalized", ["2jVk:s/alpha/X/", "enter"]],
    ["named mark ranges", ["majmb:'a,'bs/alpha/X/", "enter"]],
    ["offsets relative to named marks", ["ma:'a+1,'a+2s/alpha/X/", "enter"]],
    ["bare positive and negative offsets", [":+2", "enter", ":-1s/alpha/X/", "enter"]],
    ["repeated relative offsets", [":.+3-1s/alpha/X/", "enter"]],
    ["semicolon uses the first address as the new base", [":2;+1s/alpha/X/", "enter"]],
    ["saved visual marks work after exiting visual", ["Vj", "escape", ":'<,'>s/alpha/X/", "enter"]],
  ];
  for (const [name, tokens] of cases) {
    it(name, () => expect(runTtt(input, tokens)).toBe(runVim(input, tokens)));
  }
});
