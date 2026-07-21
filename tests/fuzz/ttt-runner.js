// Drive ttt-vim through the real binary's --exec harness and return the saved
// file. Mirrors vim-oracle.js: same tokens, same start state, same end state.
//
//   ttt --size WxH --plugin init.lua --exec-split-on <SEP> --exec "<steps>" <input>
//
// The fuzzed tokens are typed as ordinary keys, so the plugin interprets them
// as Vim commands exactly as a user would. TTT_CONFIG_DIR is an isolated dir
// whose settings.json pins the editing model (see parity.js). The tail forces
// normal mode (two Esc) and saves with Ctrl-S (core file.save; the plugin owns
// no Ctrl-S binding so it passes straight through).

import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { tokensToTttSteps } from "./keys.js";
import { TTT_SETTINGS, TTT_SIZE } from "./parity.js";
import { TTT_BINARY, VIM_PLUGIN } from "../env.js";

// ASCII unit separator: never appears in a key name or typed token, so a token
// like ";" or ":" is not mistaken for a step boundary.
const SEP = "\x1f";

function buildScript(tokens) {
  const steps = [
    "wait 250", // let the plugin load and install its key interceptor
    ...tokensToTttSteps(tokens),
    "key escape", // unwind pending operator / insert / visual...
    "key escape",
    "key ctrl+s", // save via core file.save
    "wait 200",
    "quit",
  ];
  return steps.join(SEP);
}

export function runTtt(inputText, tokens) {
  const dir = mkdtempSync(join(tmpdir(), "fuzz-ttt-"));
  try {
    const configDir = join(dir, "config");
    mkdirSync(configDir, { recursive: true });
    writeFileSync(join(configDir, "settings.json"), JSON.stringify(TTT_SETTINGS, null, 2), "utf8");

    const input = join(dir, "buffer.txt");
    writeFileSync(input, inputText, "utf8");

    execFileSync(
      TTT_BINARY,
      ["--size", TTT_SIZE, "--plugin", VIM_PLUGIN, "--exec-split-on", SEP, "--exec", buildScript(tokens), input],
      {
        stdio: "pipe",
        timeout: 15000,
        env: { ...process.env, TTT_CONFIG_DIR: configDir },
      },
    );

    return readFileSync(input, "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
