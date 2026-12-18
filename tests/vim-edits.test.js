import { describe, it, expect, afterEach } from "vitest";
import * as tui from "./tui.js";
import { createTempDir, createTempFile, cleanupDir } from "./helpers.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { VIM_PLUGIN } from "./env.js";

// Exercise the real shipped plugin, not an inline copy.


// Line 1 is 16 columns of plain words. Line 2 is indented so I/^ differ from 0.
// Line 3 carries a number for Ctrl-A/Ctrl-X and a zero-padded one for width
// preservation. Line 4 has a negative number.
const FIXTURE =
  "alpha beta gamma\n" + "  indented two\n" + "count 41 and 007\n" + "temp -5 degrees\n" + "last line\n";

const CODE = "function foo() {\n" + "bar()\n" + "}\n";

let dir;

afterEach(() => {
  tui.kill();
  if (dir) cleanupDir(dir);
});

function startVim(content = FIXTURE, name = "test.txt") {
  dir = createTempDir();
  const file = createTempFile(dir, name, content);
  tui.start("--plugin", VIM_PLUGIN, file);
  tui.waitStable(300);
  return file;
}

// Drive a keystroke script. "<name>" is a key press, everything else is typed.
function send(keys) {
  for (const k of keys) {
    if (k.startsWith("<") && k.endsWith(">")) {
      tui.press(k.slice(1, -1));
    } else {
      tui.type(k);
    }
  }
}

// Run a script against `content` and return the rendered screen.
function screenAfter(keys, content = FIXTURE) {
  startVim(content);
  send(keys);
  tui.waitStable();
  const s = tui.snapshot();
  const { snapshots } = tui.run();
  return snapshots[s];
}

// The status bar is the cleanest cursor readout the harness has.
function pos(snapshot) {
  const m = snapshot.match(/Ln (\d+), Col (\d+)/);
  return m ? `${m[1]}:${m[2]}` : "none";
}

function posAfter(keys, content = FIXTURE) {
  return pos(screenAfter(keys, content));
}

describe("vim edits: entering insert mode", () => {
  it("inserts before the cursor with i", () => {
    expect(screenAfter(["iX"])).toContain("Xalpha beta gamma");
  });

  it("inserts after the cursor with a", () => {
    expect(screenAfter(["aX"])).toContain("aXlpha beta gamma");
  });

  it("inserts at the first non-blank with I", () => {
    expect(screenAfter(["j", "$", "IX"])).toContain("  Xindented two");
  });

  it("appends at end of line with A", () => {
    expect(screenAfter(["AX"])).toContain("alpha beta gammaX");
  });

  it("opens a line below with o", () => {
    const s = screenAfter(["oNEW"]);
    expect(s).toContain("alpha beta gamma");
    expect(s).toMatch(/2\s+NEW/);
    expect(s).toMatch(/3\s+ {2}indented two/);
  });

  it("opens a line above with O", () => {
    const s = screenAfter(["jONEW"]);
    expect(s).toMatch(/2\s+NEW/);
    expect(s).toMatch(/3\s+ {2}indented two/);
  });

  // Insert rejects line >= #Lines on the Go side, so `o` on the last line has
  // to append the newline to that line instead of addressing the line after.
  it("opens a line below even on the last line", () => {
    const s = screenAfter(["G", "oEND"]);
    expect(s).toMatch(/7\s+END/);
  });

  it("resumes the last insert position with gi", () => {
    // Insert X at the start, leave, jump away, then gi must come back.
    const s = screenAfter(["iX", "<escape>", "G", "giY"]);
    expect(s).toContain("XYalpha beta gamma");
  });

  it("steps the cursor one column left on Esc, like Vim", () => {
    // i at col 1, type 5 chars -> col 6 in insert; Esc pulls back to col 5.
    startVim();
    tui.type("ihello");
    tui.waitStable(100);
    const inInsert = tui.snapshot();
    tui.press("escape");
    tui.waitStable();
    const inNormal = tui.snapshot();
    const { snapshots } = tui.run();

    expect(snapshots[inInsert]).toContain("-- INSERT --");
    expect(pos(snapshots[inInsert])).toBe("1:6");
    expect(snapshots[inNormal]).toContain("-- NORMAL --");
    expect(pos(snapshots[inNormal])).toBe("1:5");
  });

  it("does not step left when insert ended at column 1", () => {
    expect(posAfter(["i", "<escape>"])).toBe("1:1");
  });
});

describe("vim edits: deleting characters", () => {
  it("deletes forward with x and a count", () => {
    expect(screenAfter(["x"])).toContain("lpha beta gamma");
    expect(screenAfter(["3x"])).toContain("ha beta gamma");
  });

  it("clamps x at the end of the line", () => {
    const s = screenAfter(["$", "5x"]);
    expect(s).toContain("alpha beta gamm");
    expect(pos(s)).toBe("1:15");
  });

  it("deletes backward with X", () => {
    expect(screenAfter(["3lX"])).toContain("alha beta gamma");
    expect(screenAfter(["3l2X"])).toContain("aha beta gamma");
  });

  it("does nothing for X at column 1", () => {
    const s = screenAfter(["X"]);
    expect(s).toContain("alpha beta gamma");
    expect(pos(s)).toBe("1:1");
  });

  it("deletes to end of line with D", () => {
    expect(screenAfter(["5lD"])).toMatch(/1\s+alpha\b/);
  });

  it("deletes across lines with a counted D", () => {
    // 2D removes to the end of the line below, joining what is left.
    const s = screenAfter(["5l2D"]);
    expect(s).toMatch(/1\s+alpha\s*│/);
    expect(s).toMatch(/2\s+count 41 and 007/);
  });

  it("collapses two lines with 2D at column 1 (fuzzer B5)", () => {
    // 2D at line start consumes the end line's newline too, so no empty line
    // is left where the cursor was. Verified against Vim: same layout.
    const s = screenAfter(["2D"]);
    expect(s).toMatch(/1\s+count 41 and 007/);
    expect(s).toMatch(/2\s+temp -5 degrees/);
    expect(s).toMatch(/3\s+last line/);
  });

  it("collapses three lines with 3D", () => {
    const s = screenAfter(["3D"]);
    expect(s).toMatch(/1\s+temp -5 degrees/);
    expect(s).toMatch(/2\s+last line/);
    expect(s).not.toContain("alpha beta gamma");
    expect(s).not.toContain("indented two");
  });

  it("d2$ collapses the same two lines as 2D", () => {
    const s = screenAfter(["d", "2", "$"]);
    expect(s).toMatch(/1\s+count 41 and 007/);
    expect(s).toMatch(/2\s+temp -5 degrees/);
  });

  it("3d2$ deletes the whole buffer, leaving one empty line", () => {
    // Counts multiply: 3 x 2$ lands past the last line; Vim empties the file.
    const s = screenAfter(["3", "d", "2", "$"]);
    expect(s).not.toContain("alpha beta gamma");
    expect(s).not.toContain("last line");
    expect(pos(s)).toBe("1:1");
  });

  it("9D deletes the whole buffer, leaving one empty line", () => {
    const s = screenAfter(["9D"]);
    expect(s).not.toContain("alpha beta gamma");
    expect(pos(s)).toBe("1:1");
  });
});

describe("vim edits: change and replace", () => {
  it("changes to end of line with C", () => {
    expect(screenAfter(["5lCXYZ"])).toContain("alphaXYZ");
  });

  it("substitutes characters with s", () => {
    expect(screenAfter(["sX"])).toContain("Xlpha beta gamma");
    expect(screenAfter(["3sX"])).toContain("Xha beta gamma");
  });

  it("substitutes whole lines with S", () => {
    const s = screenAfter(["SX"]);
    expect(s).toMatch(/1\s+X\s*│/);
    expect(s).toMatch(/2\s+ {2}indented two/);
  });

  it("replaces one character with r", () => {
    const s = screenAfter(["rZ"]);
    expect(s).toContain("Zlpha beta gamma");
    expect(pos(s)).toBe("1:1");
  });

  it("replaces a counted run with r", () => {
    const s = screenAfter(["3rZ"]);
    expect(s).toContain("ZZZha beta gamma");
    expect(pos(s)).toBe("1:3");
  });

  it("refuses r when the count runs past the end of the line", () => {
    expect(screenAfter(["$", "3rZ"])).toContain("alpha beta gamma");
  });

  it("overtypes in replace mode until Esc", () => {
    startVim();
    tui.type("R");
    tui.waitStable(100);
    const inReplace = tui.snapshot();
    tui.type("XYZ");
    tui.press("escape");
    tui.waitStable();
    const done = tui.snapshot();
    const { snapshots } = tui.run();

    expect(snapshots[inReplace]).toContain("-- REPLACE --");
    expect(snapshots[done]).toContain("XYZha beta gamma");
    expect(snapshots[done]).toContain("-- NORMAL --");
  });

  it("extends the line when replace mode runs past its end", () => {
    expect(screenAfter(["$", "RXYZ", "<escape>"])).toContain("alpha beta gammXYZ");
  });
});

describe("vim edits: case and joins", () => {
  it("toggles case with ~ and advances", () => {
    const s = screenAfter(["~"]);
    expect(s).toContain("Alpha beta gamma");
    expect(pos(s)).toBe("1:2");
  });

  it("toggles a counted run with ~", () => {
    expect(screenAfter(["5~"])).toContain("ALPHA beta gamma");
  });

  it("joins two lines with a space using J", () => {
    const s = screenAfter(["J"]);
    expect(s).toContain("alpha beta gamma indented two");
    expect(pos(s)).toBe("1:17"); // cursor sits on the inserted space
  });

  it("joins a counted run of lines with J", () => {
    expect(screenAfter(["3J"])).toContain("alpha beta gamma indented two count 41 and 007");
  });

  it("joins without a space using gJ", () => {
    expect(screenAfter(["gJ"])).toContain("alpha beta gamma  indented two");
  });
});

describe("vim edits: undo and redo", () => {
  it("undoes with u and redoes with Ctrl-R", () => {
    const undone = screenAfter(["x", "u"]);
    expect(undone).toContain("alpha beta gamma");

    const redone = screenAfter(["x", "u", "<ctrl+r>"]);
    expect(redone).toContain("lpha beta gamma");
  });

  it("undoes a counted delete as ONE step", () => {
    const s = screenAfter(["3x", "u"]);
    expect(s).toContain("alpha beta gamma");
  });

  it("undoes a counted join as ONE step", () => {
    const s = screenAfter(["J", "u"]);
    expect(s).toMatch(/1\s+alpha beta gamma\s*│/);
    expect(s).toMatch(/2\s+ {2}indented two/);
  });

  it("undoes a whole insert session as ONE step", () => {
    expect(screenAfter(["ihello world", "<escape>", "u"])).toContain("alpha beta gamma");
  });

  it("undoes an o-plus-typing session as ONE step", () => {
    const s = screenAfter(["oNEW LINE", "<escape>", "u"]);
    expect(s).not.toContain("NEW LINE");
    expect(s).toMatch(/2\s+ {2}indented two/);
  });

  it("undoes a counted change as ONE step", () => {
    expect(screenAfter(["5lCXYZ", "<escape>", "u"])).toContain("alpha beta gamma");
  });

  it("undoes a counted indent as ONE step", () => {
    const s = screenAfter(["2>>", "u"]);
    expect(s).toMatch(/1\s+alpha beta gamma/);
    expect(s).not.toMatch(/1\s+ {4}alpha/);
  });

  it("undoes a counted increment as ONE step", () => {
    expect(screenAfter(["2j", "10", "<ctrl+a>", "u"])).toContain("count 41 and 007");
  });

  it("applies a count to u", () => {
    // Three separate single-char deletes, then one 3u puts them all back.
    expect(screenAfter(["x", "x", "x", "3u"])).toContain("alpha beta gamma");
  });

  it("keeps undo and redo positions with their file across splits", () => {
    startVim("left first\nleft second\nleft third\n", "left.txt");
    createTempFile(dir, "right.txt", "right first\nright second\nright third\n");
    send(["dd"]);
    tui.exec("Split: Open to the Side");
    send([":e right.txt", "<enter>", "3ggdd"]);
    tui.exec("Split: Focus Left");
    send(["u"]);
    const left = tui.snapshot();
    tui.exec("Split: Focus Right");
    send(["u"]);
    const right = tui.snapshot();
    tui.exec("Split: Focus Left");
    send(["<ctrl+r>"]);
    const redo = tui.snapshot();
    const { snapshots } = tui.run();

    expect(snapshots[left]).toContain("left first");
    expect(snapshots[left]).not.toContain("right third");
    expect(pos(snapshots[left])).toBe("1:1");
    expect(snapshots[right]).toContain("right third");
    expect(pos(snapshots[right])).toBe("3:1");
    expect(snapshots[redo]).not.toContain("left first");
    expect(snapshots[redo]).toContain("right third");
    expect(pos(snapshots[redo])).toBe("1:1");
  });

  it("undo still reaches core edits made with Vim disabled", () => {
    startVim();
    tui.exec("Vim: Disable Vim Mode");
    tui.type("Z");
    tui.exec("Vim: Enable Vim Mode");
    send(["u"]);
    const shot = tui.snapshot();
    const { snapshots } = tui.run();
    expect(snapshots[shot]).toContain("alpha beta gamma");
    expect(snapshots[shot]).not.toContain("Zalpha");
  });

  it("restores the press position after u and Ctrl-R (fuzzer B6)", () => {
    // d w: change starts at the press position; u and Ctrl-R both land there.
    expect(posAfter(["d", "w", "u"])).toBe("1:1");
    expect(posAfter(["d", "w", "u", "<ctrl+r>"])).toBe("1:1");
    // The undo step is independent of where the cursor moved afterwards.
    expect(posAfter(["d", "w", "j", "u"])).toBe("1:1");
    // Charwise: undo returns to the original column.
    expect(posAfter(["5l", "x", "u"])).toBe("1:6");
    expect(posAfter(["5l", "x", "u", "<ctrl+r>"])).toBe("1:6");
    // A delete at the last column: undo lands unclamped, redo clamps.
    expect(posAfter(["$", "x", "u"])).toBe("1:16");
    expect(posAfter(["$", "x", "u", "<ctrl+r>"])).toBe("1:15");
    // A count on u steps once per group.
    expect(posAfter(["x", "x", "2u"])).toBe("1:1");
    // u with nothing to undo is a no-op.
    expect(posAfter(["u"])).toBe("1:1");
  });

  it("restores the range start after charwise d$ undo and redo", () => {
    // 2ld$: the range starts at the press column; undo lands there, redo
    // clamps to the shrunken line.
    expect(posAfter(["2l", "d", "$", "u"])).toBe("1:3");
    expect(posAfter(["2l", "d", "$", "u", "<ctrl+r>"])).toBe("1:2");
    // d0 from mid-line: Vim parks undo/redo at the range start, column 1.
    expect(posAfter(["4l", "d", "0", "u"])).toBe("1:1");
    expect(posAfter(["4l", "d", "0", "u", "<ctrl+r>"])).toBe("1:1");
  });

  it("restores the insert-session start position after u and Ctrl-R", () => {
    expect(posAfter(["o", "NEW LINE", "<escape>", "u"])).toBe("1:1");
    // A: insert started at line end + 1; undo clamps to the 16-char line,
    // redo restores the unclamped column.
    expect(posAfter(["A", "X", "<escape>", "u"])).toBe("1:16");
    expect(posAfter(["A", "X", "<escape>", "u", "<ctrl+r>"])).toBe("1:17");
  });

  it("restores linewise delete positions like Vim", () => {
    // Doubled dd: first non-blank of the start line, except a press at column 1.
    expect(posAfter(["j", "d", "d", "u"])).toBe("2:1");
    expect(posAfter(["j", "d", "d", "u", "<ctrl+r>"])).toBe("2:1");
    expect(posAfter(["2l", "j", "d", "d", "u"])).toBe("2:3");
    // Motion form: start line, press column.
    expect(posAfter(["2l", "d", "2j", "u"])).toBe("1:3");
    expect(posAfter(["3gg", "d", "k", "u"])).toBe("2:1");
    // S behaves like the doubled forms.
    expect(posAfter(["j", "S", "X", "<escape>", "u"])).toBe("2:1");
    expect(posAfter(["j", "5l", "S", "X", "<escape>", "u"])).toBe("2:3");
  });
});

describe("vim edits: indenting", () => {
  it("indents and dedents with >> and <<", () => {
    expect(screenAfter([">>"])).toMatch(/1\s+ {4}alpha beta gamma/);
    expect(screenAfter([">>", "<<"])).toMatch(/1\s+alpha beta gamma/);
  });

  it("indents a counted run of lines", () => {
    const s = screenAfter(["2>>"]);
    expect(s).toMatch(/1\s+ {4}alpha beta gamma/);
    expect(s).toMatch(/2\s+ {6}indented two/);
  });

  it("dedents only as far as the existing indent goes", () => {
    expect(screenAfter(["j<<"])).toMatch(/2\s+indented two/);
  });

  it("leaves the cursor on the first non-blank after >>", () => {
    expect(posAfter([">>"])).toBe("1:5");
  });

  it("reindents with == using the surrounding block", () => {
    const s = screenAfter(["j2=="], CODE);
    expect(s).toMatch(/2\s+ {4}bar\(\)/);
    expect(s).toMatch(/3\s+\}/);
  });
});

describe("vim edits: numbers", () => {
  it("increments and decrements with Ctrl-A and Ctrl-X", () => {
    expect(screenAfter(["2j", "<ctrl+a>"])).toContain("count 42 and 007");
    expect(screenAfter(["2j", "<ctrl+x>"])).toContain("count 40 and 007");
  });

  it("applies a count to Ctrl-A", () => {
    expect(screenAfter(["2j", "10", "<ctrl+a>"])).toContain("count 51 and 007");
  });

  it("finds the number after the cursor, not before it", () => {
    expect(screenAfter(["2j", "$", "<ctrl+a>"])).toContain("count 41 and 008");
  });

  it("preserves zero padding", () => {
    expect(screenAfter(["2j", "$", "<ctrl+x>"])).toContain("count 41 and 006");
  });

  it("treats a leading minus as a sign", () => {
    expect(screenAfter(["3j", "<ctrl+a>"])).toContain("temp -4 degrees");
    expect(screenAfter(["3j", "<ctrl+x>"])).toContain("temp -6 degrees");
  });

  it("does nothing when the line has no number after the cursor", () => {
    expect(screenAfter(["<ctrl+a>"])).toContain("alpha beta gamma");
  });

  it("leaves the cursor on the last digit", () => {
    // "count 41 and 007": 9 Ctrl-A turns 41 into 50, last digit at col 8.
    expect(posAfter(["2j", "9", "<ctrl+a>"])).toBe("3:8");
  });
});
