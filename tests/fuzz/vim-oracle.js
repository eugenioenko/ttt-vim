// The oracle: drive real Vim deterministically and return the saved file.
//
//   vim -u NONE -N -i NONE -n -s <keyfile> <input>
//
// -u NONE (no vimrc), -N (nocompatible), -i NONE (no viminfo), -n (no swap):
// the only state is the input file and the keystroke file. `-s` replays the
// keystroke file as if typed, through every mode — so insert-mode text, waits
// on multi-key commands, and `:` all work (unlike `:normal`).
//
// The keystroke file is: <set-parity>  <fuzzed body>  <return-to-normal + save>.

import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { tokensToVimBytes } from "./keys.js";
import { VIM_SET } from "./parity.js";

const VIM = process.env.VIM_BIN || "vim";

// Pin the editing model, then the fuzzed keys, then force normal mode and save.
// Two <Esc> unwind any pending operator / insert / visual state first.
function buildKeyfile(tokens) {
  const setLine = `:set ${VIM_SET}\r`;
  const body = tokensToVimBytes(tokens);
  const tail = "\x1b\x1b:wq!\r";
  return disambiguateEsc(setLine + body + tail);
}

// `vim -s` reads its input as raw bytes, so <Esc> immediately followed by `O`
// or `[` is parsed as an SS3/CSI escape *sequence* (a function key), not two
// keypresses — a real terminal ambiguity a live user avoids via key timeout.
// Insert <C-\><C-N> (a no-op that just asserts normal mode) between them so Vim
// sees the two discrete keys ttt-vim already sees. Without this the oracle
// reports false divergences on e.g. <Esc>O (open line above).
function disambiguateEsc(bytes) {
  return bytes.replace(/\x1b([O[])/g, "\x1b\x1c\x0e$1");
}

export function runVim(inputText, tokens) {
  const dir = mkdtempSync(join(tmpdir(), "fuzz-vim-"));
  try {
    const input = join(dir, "buffer.txt");
    const keys = join(dir, "keys.vim");
    // Both editors save a trailing empty line as a single final newline, so a
    // fixture with exactly one trailing newline lands both on the same on-disk
    // bytes (normalize.js strips the one trailing newline before comparing).
    writeFileSync(input, inputText, "utf8");
    writeFileSync(keys, buildKeyfile(tokens), "latin1");

    execFileSync(VIM, ["-u", "NONE", "-N", "-i", "NONE", "-n", "-s", keys, input], {
      stdio: "pipe",
      timeout: 10000,
      // A replayed script can leave Vim expecting more input; :wq! in the tail
      // normally exits cleanly, but guard against a hang with the timeout above.
    });

    return readFileSync(input, "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
