// Token → keystroke translation for both sides.
//
// A "token" is a single string. Either:
//   - a printable ASCII char (0x20–0x7e): its own key — "h", "d", "2", "$", '"'
//   - a named key from NAMED below: "escape", "enter", "ctrl-r"
//
// The Vim side wants raw bytes (fed through `vim -s`); the ttt side wants
// `--exec` steps, where runs of printables coalesce into one `type`.

// Named tokens and how each side encodes them.
const NAMED = {
  escape: { vim: "\x1b", ttt: "escape" },
  enter: { vim: "\r", ttt: "enter" },
  "ctrl-r": { vim: "\x12", ttt: "ctrl+r" },
  "ctrl-w": { vim: "\x17", ttt: "ctrl+w" },
  "ctrl-u": { vim: "\x15", ttt: "ctrl+u" },
  "ctrl-h": { vim: "\x08", ttt: "ctrl+h" },
  "ctrl-o": { vim: "\x0f", ttt: "ctrl+o" },
  "ctrl-i": { vim: "\x09", ttt: "ctrl+i" },
  "ctrl-c": { vim: "\x03", ttt: "ctrl+c" },
  "ctrl-t": { vim: "\x14", ttt: "ctrl+t" },
  "ctrl-d": { vim: "\x04", ttt: "ctrl+d" },
  "ctrl-v": { vim: "\x16", ttt: "ctrl+v" },
  backspace: { vim: "\x7f", ttt: "backspace" },
  tab: { vim: "\x09", ttt: "tab" },
};

export function isNamed(tok) {
  return Object.prototype.hasOwnProperty.call(NAMED, tok);
}

// A printable token is a non-empty string whose every char is printable ASCII.
// Multi-char printable tokens (e.g. "gg", "iw") expand to their characters on
// both sides — Vim gets the literal bytes, ttt gets them inside a `type` run.
export function isPrintable(tok) {
  if (typeof tok !== "string" || tok.length === 0) return false;
  for (let i = 0; i < tok.length; i++) {
    const c = tok.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) return false;
  }
  return true;
}

// Vim: one concatenated byte string for the whole token list.
export function tokensToVimBytes(tokens) {
  let out = "";
  for (const t of tokens) {
    if (isNamed(t)) out += NAMED[t].vim;
    else if (isPrintable(t)) out += t;
    else throw new Error(`keys: untranslatable token for vim: ${JSON.stringify(t)}`);
  }
  return out;
}

// ttt: `--exec` steps. Consecutive printables become one `type <run>`; named
// keys become `key <name>`. A printable run never contains a space (no v1
// token is a space) so the harness's TrimSpace on each step is harmless.
export function tokensToTttSteps(tokens) {
  const steps = [];
  let run = "";
  const flush = () => {
    if (run) {
      // --exec trims each step; preserve spaces at either edge explicitly.
      let first = 0;
      while (first < run.length && run[first] === " ") {
        steps.push("key space");
        first++;
      }
      let last = run.length;
      while (last > first && run[last - 1] === " ") last--;
      if (last > first) steps.push(`type ${run.slice(first, last)}`);
      for (let i = last; i < run.length; i++) steps.push("key space");
      run = "";
    }
  };
  for (const t of tokens) {
    // Named keys first: a named token like "escape" is all-printable letters and
    // would otherwise be swallowed into a `type` run as the literal word.
    if (isNamed(t)) {
      flush();
      steps.push(`key ${NAMED[t].ttt}`);
      continue;
    }
    if (isPrintable(t)) {
      run += t;
      continue;
    }
    throw new Error(`keys: untranslatable token for ttt: ${JSON.stringify(t)}`);
  }
  flush();
  return steps;
}
