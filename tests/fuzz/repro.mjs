// Reproduce / shrink a single divergence. Runs one token sequence through both
// editors on the shared corpus and prints the diff.
//
//   node tests/fuzz/repro.mjs 40                     # regenerate seed 40's tokens
//   node tests/fuzz/repro.mjs --tokens '["d","d"]'   # run an explicit token array
//   node tests/fuzz/repro.mjs 40 --actions 8         # match the batch's action count
//
// Use it to bisect a failing seed's tokens down to the minimal subsequence that
// still diverges, then record that in FINDINGS.md.

import { generate } from "./generator.js";
import { runVim } from "./vim-oracle.js";
import { runTtt } from "./ttt-runner.js";
import { normalize, diffLines } from "./normalize.js";
import { CORPUS } from "./corpus.js";

const args = process.argv.slice(2);
let tokens = null;
let actions = 8;

for (let i = 0; i < args.length; i++) {
  if (args[i] === "--tokens") tokens = JSON.parse(args[++i]);
  else if (args[i] === "--actions") actions = Number(args[++i]);
  else if (!args[i].startsWith("--")) tokens = tokens || { seed: Number(args[i]) };
}

if (tokens && typeof tokens === "object" && "seed" in tokens) {
  tokens = generate(tokens.seed, { actions });
}
if (!Array.isArray(tokens)) {
  console.error("usage: repro.mjs <seed> | --tokens '[...]'");
  process.exit(2);
}

const vim = runVim(CORPUS, tokens);
const ttt = runTtt(CORPUS, tokens);
const same = normalize(vim) === normalize(ttt);

console.log(`tokens (${tokens.length}): ${JSON.stringify(tokens)}`);
console.log(same ? "RESULT: match" : "RESULT: DIVERGENCE");
if (!same) {
  console.log("--- diff (- vim / + ttt) ---");
  console.log(diffLines(vim, ttt));
}
process.exit(same ? 0 : 1);
