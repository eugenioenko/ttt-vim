// The oracle: drive real Vim through a PTY and return the saved file.
//
//   script -qec 'vim -u NONE -N -i NONE -n <input>' /dev/null   (keys on stdin)
//
// `script` allocates a PTY for Vim, so the keystrokes arrive like a real
// interactive session instead of `-s` typeahead. That distinction matters for
// undo: `vim -s <keyfile>` feeds its script as typeahead, and Vim *merges*
// consecutive edits into one undo block for typeahead input (verified with
// `:undolist` on this machine). Interactive Vim — through a PTY or a terminal —
// records each command as its own undo block. The fuzzer replays the keys a
// user would type, so the oracle must behave like interactive Vim, and only a
// PTY does.
//
// -u NONE (no vimrc), -N (nocompatible), -i NONE (no viminfo), -n (no swap):
// the only state is the input file and the keystrokes. The keystroke stream
// is piped to script's stdin, which forwards it to the PTY; Vim interprets it
// exactly as if a user had typed it.
//
// The keystroke stream is: <set-parity>  <fuzzed body>  <return-to-normal + save>.

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { tokensToVimBytes } from "./keys.js";
import { VIM_SET } from "./parity.js";

const VIM = process.env.VIM_BIN || "vim";

// script -c runs its command through the shell, so any path we embed in it
// (VIM_BIN, the temp input file) must be shell-escaped, not just quoted.
function shq(s) {
  return "'" + s.replace(/'/g, "'\\''") + "'";
}

// Pin the editing model, then the fuzzed keys, then force normal mode and save.
// Two <Esc> unwind any pending operator / insert / visual state first.
function buildKeyfile(tokens) {
  // Vim opens an indented file on its first nonblank; ttt starts at column 1.
  // Set the cursor without recording an extra jump before running the case.
  const setLine = `:set ${VIM_SET}\r:call cursor(1,1)\r`;
  const body = tokensToVimBytes(tokens);
  const tail = "\x1b\x1b:wq!\r";
  return disambiguateEsc(setLine + body + tail);
}

// The keyfile bytes reach Vim back-to-back at full speed (piped straight
// through the PTY), so <Esc> immediately followed by `O` or `[` is parsed as
// an SS3/CSI escape *sequence* (a function key), not two keypresses — the same
// real-terminal ambiguity a live user avoids via the 'ttimeoutlen' delay.
// Insert <C-\><C-N> (a no-op that just asserts normal mode) between them so
// Vim sees the two discrete keys ttt-vim already sees. Without this the oracle
// reports false divergences on e.g. <Esc>O (open line above).
function disambiguateEsc(bytes) {
  return bytes.replace(/\x1b([O[])/g, "\x1b\x1c\x0e$1");
}

export function runVim(inputText, tokens) {
  const dir = mkdtempSync(join(tmpdir(), "fuzz-vim-"));
  try {
    const input = join(dir, "buffer.txt");
    // Both editors save a trailing empty line as a single final newline, so a
    // fixture with exactly one trailing newline lands both on the same on-disk
    // bytes (normalize.js strips the one trailing newline before comparing).
    writeFileSync(input, inputText, "utf8");

    // -e propagates Vim's exit code (so execFileSync throws on a failed save),
    // -q is quiet, and the typescript goes to /dev/null — the PTY screen
    // output we don't need just rides along to the stdout pipe.
    //
    // The keyfile is streamed in bursts with a pause after "u" and Ctrl-R:
    // Vim processes an entire input burst as one batch, and a redo that lands
    // in the same batch as the undo it replays is dropped (verified with real
    // Vim — back-to-back "xu\x12" stays undone, a 5ms gap redoes). Interactive
    // users type slower than a pipe, so this is the oracle matching reality.
    execFileSync("bash", ["-c", keyfilePipeline(buildKeyfile(tokens), `${shq(VIM)} -u NONE -N -i NONE -n ${shq(input)}`)], {
      stdio: "pipe",
      timeout: 10000,
      // Vim must exit via the typed :wq! in the tail; the timeout guards a
      // hang (e.g. a replayed script that leaves Vim waiting for a key).
      maxBuffer: 64 * 1024 * 1024, // Vim redraws the full screen into the pipe
      env: { ...process.env, TERM: "xterm-256color" },
    });

    return readFileSync(input, "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Build a bash pipeline that prints the keyfile in bursts, with a pause after
// "u" and Ctrl-R so Vim sees them as separate input batches (see runVim).
function keyfilePipeline(bytes, vimCmd) {
  const chunks = [];
  let buf = "";
  for (const ch of bytes) {
    if (ch === "\x03" && buf) {
      chunks.push(buf);
      buf = "";
    }
    buf += ch;
    if (ch === "u" || ch === "\x12" || ch === "\x03") {
      chunks.push(buf);
      buf = "";
    }
  }
  if (buf) chunks.push(buf);
  const bursts = chunks
    .map((c, i) => `${i > 0 ? "sleep 0.015; " : ""}printf %b '${shellBytes(c)}'`)
    .join("; ");
  // shq quotes the whole -qec command as one shell word; quoting the pieces
  // individually would let the spaces between them split the option's value.
  // Wait for Vim to put the PTY in raw mode. In particular, Ctrl-C sent while
  // the terminal still uses cooked input would flush the pending key stream.
  return `(sleep 0.15; ${bursts}) | script -qec ${shq(vimCmd)} /dev/null`;
}

// Encode arbitrary keyfile bytes for a single-quoted printf %b argument:
// control bytes become \xHH escapes (exactly two hex digits, so a following
// digit is never swallowed into the escape), quotes/backslashes stay literal.
function shellBytes(s) {
  let out = "";
  for (const ch of s) {
    const c = ch.charCodeAt(0);
    if (c >= 32 && c < 127 && ch !== "'" && ch !== "\\") {
      out += ch;
    } else if (ch === "'") {
      out += "'\\''";
    } else {
      out += "\\x" + c.toString(16).padStart(2, "0");
    }
  }
  return out;
}
