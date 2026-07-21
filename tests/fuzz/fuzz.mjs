// Batch differential fuzzer (on-demand — like the ttt chaos monkey, not part of
// the default `npm test`). For each seed in a range it generates a token
// sequence, replays it through real Vim and ttt-vim, and compares the saved
// files. Divergences are written as reproducible reports.
//
//   node tests/fuzz/fuzz.mjs                 # seeds 1..200, 8 actions each
//   FUZZ_START=1 FUZZ_COUNT=500 node tests/fuzz/fuzz.mjs
//   FUZZ_ACTIONS=12 node tests/fuzz/fuzz.mjs
//   FUZZ_SEED=1337 node tests/fuzz/fuzz.mjs  # run a single seed (verbose)
//
// Exit code is nonzero if any divergence is found, so it can gate CI.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { generate } from "./generator.js";
import { runVim } from "./vim-oracle.js";
import { runTtt } from "./ttt-runner.js";
import { normalize, diffLines } from "./normalize.js";
import { CORPUS } from "./corpus.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPORT_DIR = join(HERE, "reports");

const start = Number(process.env.FUZZ_START || 1);
const single = process.env.FUZZ_SEED ? Number(process.env.FUZZ_SEED) : null;
const count = single ? 1 : Number(process.env.FUZZ_COUNT || 200);
const actions = Number(process.env.FUZZ_ACTIONS || 8);

function runSeed(seed) {
  const tokens = generate(seed, { actions });
  let vim, ttt, error;
  try {
    vim = runVim(CORPUS, tokens);
    ttt = runTtt(CORPUS, tokens);
  } catch (e) {
    error = String(e && e.message ? e.message : e);
  }
  const diverged = !error && normalize(vim) !== normalize(ttt);
  return { seed, tokens, vim, ttt, error, diverged };
}

function writeReport(r) {
  mkdirSync(REPORT_DIR, { recursive: true });
  const file = join(REPORT_DIR, `report-${r.seed}.json`);
  writeFileSync(
    file,
    JSON.stringify(
      {
        seed: r.seed,
        tokens: r.tokens,
        error: r.error || null,
        vim: r.vim,
        ttt: r.ttt,
        diff: r.error ? null : diffLines(r.vim, r.ttt),
      },
      null,
      2,
    ),
  );
  return file;
}

const seeds = single ? [single] : Array.from({ length: count }, (_, i) => start + i);
console.log(`fuzz: ${seeds.length} seed(s) [${seeds[0]}..${seeds[seeds.length - 1]}], ${actions} actions each`);

let diverged = 0;
let errored = 0;
for (const seed of seeds) {
  const r = runSeed(seed);
  if (r.error) {
    errored++;
    const file = writeReport(r);
    console.log(`  seed ${seed}: ERROR ${r.error} → ${file}`);
  } else if (r.diverged) {
    diverged++;
    const file = writeReport(r);
    console.log(`  seed ${seed}: DIVERGENCE → ${file}`);
    if (single) {
      console.log(`  tokens: ${JSON.stringify(r.tokens)}`);
      console.log(diffLines(r.vim, r.ttt));
    }
  } else if (single) {
    console.log(`  seed ${seed}: match (${r.tokens.length} tokens)`);
    console.log(`  tokens: ${JSON.stringify(r.tokens)}`);
  }
}

console.log(`fuzz: done — ${seeds.length - diverged - errored} matched, ${diverged} diverged, ${errored} errored`);
process.exit(diverged + errored > 0 ? 1 : 0);
