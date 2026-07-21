// Delta-debugging shrinker: reduce a divergent token sequence to a minimal
// subsequence that still diverges, so a bug report is as small as possible.
//
//   node tests/fuzz/shrink.mjs 40                    # shrink seed 40
//   node tests/fuzz/shrink.mjs --tokens '[...]'      # shrink an explicit sequence
//
// Prints the minimal tokens, a 3-run stability check, and the diff. Feed the
// result into FINDINGS.md.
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
  else if (!args[i].startsWith("--")) tokens = { seed: Number(args[i]) };
}
if (tokens && typeof tokens === "object" && "seed" in tokens) {
  tokens = generate(tokens.seed, { actions });
}

function diverges(toks) {
  if (toks.length === 0) return false;
  try {
    const vim = runVim(CORPUS, toks);
    const ttt = runTtt(CORPUS, toks);
    return normalize(vim) !== normalize(ttt);
  } catch (e) {
    return false;
  }
}

if (!diverges(tokens)) {
  console.log("original does not diverge (flaky?)");
  process.exit(0);
}

let cur = tokens.slice();
let changed = true;
while (changed) {
  changed = false;
  // try removing chunks of decreasing size
  for (let size = Math.min(cur.length, 8); size >= 1; size--) {
    for (let i = 0; i + size <= cur.length; i++) {
      const cand = cur.slice(0, i).concat(cur.slice(i + size));
      if (diverges(cand)) {
        cur = cand;
        changed = true;
        i--; // stay
      }
    }
  }
}

// stability check: run 3x
let divCount = 0;
for (let k = 0; k < 3; k++) if (diverges(cur)) divCount++;

const vim = runVim(CORPUS, cur);
const ttt = runTtt(CORPUS, cur);
console.log(`MINIMAL (${cur.length}): ${JSON.stringify(cur)}`);
console.log(`stability: ${divCount}/3 diverge`);
console.log("--- diff (- vim / + ttt) ---");
console.log(diffLines(vim, ttt));
