// Output normalization + comparison (DESIGN gotchas #4, #5).
//
// We compare committed *file content*, never cursor position or transient
// editor state. Both sides pin `insertFinalNewline`/`fixeol`, so each writes
// exactly one trailing newline over the last content line; strip one from each
// before comparing so a file's real trailing blank lines still count.

export function normalize(text) {
  if (text.length && text.charCodeAt(text.length - 1) === 0x0a) {
    return text.slice(0, -1);
  }
  return text;
}

export function equal(a, b) {
  return normalize(a) === normalize(b);
}

// A small unified-ish diff for reports: line-by-line, first divergence marked.
export function diffLines(a, b) {
  const la = normalize(a).split("\n");
  const lb = normalize(b).split("\n");
  const n = Math.max(la.length, lb.length);
  const rows = [];
  for (let i = 0; i < n; i++) {
    const x = la[i];
    const y = lb[i];
    if (x === y) {
      rows.push(`  ${i + 1} | ${x ?? ""}`);
    } else {
      rows.push(`- ${i + 1} | ${x ?? "<missing>"}`);
      rows.push(`+ ${i + 1} | ${y ?? "<missing>"}`);
    }
  }
  return rows.join("\n");
}
