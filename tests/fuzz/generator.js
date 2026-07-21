// Seeded token-sequence generator.
//
// Rather than emit raw random keys (which mostly get stuck mid-insert), the
// generator composes a run of small COMPLETE actions — each begins and ends in
// normal mode — so sequences are well-formed and mode-balanced while still
// exploring the operator × motion × text-object grammar. The token stream it
// returns is exactly what both runners replay.

import { makeRng, pick, int, chance } from "./rng.js";
import * as A from "./alphabet.js";

const ESC = "escape";

// Optional small count prefix, as individual digit tokens ("2" → ["2"]).
function count(rng, prob = 0.35) {
  if (!chance(rng, prob)) return [];
  return [...String(int(rng, 2, 3))];
}

// A motion usable as an operator target or standalone cursor move.
function motion(rng) {
  const r = rng();
  if (r < 0.7) return [...count(rng), pick(rng, A.MOTIONS)];
  if (r < 0.9) return [...count(rng), pick(rng, A.FIND_MOTIONS), pick(rng, A.TARGETS)];
  return [pick(rng, A.REPEAT_FIND)];
}

function insertText(rng) {
  const n = int(rng, 1, 4);
  const out = [];
  for (let i = 0; i < n; i++) out.push(pick(rng, A.INSERT_CHARS));
  return out;
}

// One complete action, returning to normal mode.
function action(rng) {
  const r = rng();

  // 26%: bare motion (moves the cursor for later ops)
  if (r < 0.26) return motion(rng);

  // 30%: operator × (motion | text object | doubled)
  if (r < 0.56) {
    const reg = chance(rng, 0.15) ? ['"', pick(rng, A.REGISTERS)] : [];
    const op = pick(rng, A.OPERATORS);
    const c = count(rng, 0.3);
    const kind = rng();
    let target;
    if (kind < 0.2) target = [op]; // doubled: dd / cc / yy
    else if (kind < 0.55) target = [...pick(rng, A.TEXT_OBJECTS)]; // 'iw' → ["i","w"]
    else target = motion(rng);
    // `c` enters insert mode — type a little, then escape back to normal so the
    // action stays mode-balanced (otherwise the rest of the run is inserted text).
    const insertTail = op === "c" ? [...insertText(rng), ESC] : [];
    return [...reg, ...c, op, ...target, ...insertTail];
  }

  // 15%: simple edit (optionally counted)
  if (r < 0.71) {
    const reg = chance(rng, 0.1) ? ['"', pick(rng, A.REGISTERS)] : [];
    return [...reg, ...count(rng, 0.3), pick(rng, A.SIMPLE_EDITS)];
  }

  // 6%: change to end of line (C enters insert)
  if (r < 0.77) return ["C", ...insertText(rng), ESC];

  // 7%: replace char
  if (r < 0.84) return ["r", pick(rng, A.TARGETS)];

  // 10%: substitute char(s) then type
  if (r < 0.94) return [...count(rng, 0.25), "s", ...insertText(rng), ESC];

  // 4%: undo / redo
  if (r < 0.97) return [chance(rng, 0.5) ? "u" : "ctrl-r"];

  // 3%: full insert action
  return [pick(rng, A.INSERT_ENTER), ...insertText(rng), ESC];
}

// Generate a token array for a seed. `actions` controls sequence length.
export function generate(seed, { actions = 8 } = {}) {
  const rng = makeRng(seed);
  const tokens = [];
  const n = int(rng, Math.max(1, actions - 2), actions + 2);
  for (let i = 0; i < n; i++) tokens.push(...action(rng));
  return tokens;
}
