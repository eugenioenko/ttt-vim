// Unit tests for the pure fuzzer pieces (RNG + generator + key translation).
// These run as part of `npm test` — they don't spawn editors, they just prove
// determinism and that every generated token is translatable to both sides.

import { describe, it, expect } from "vitest";
import { makeRng } from "./rng.js";
import { generate } from "./generator.js";
import { tokensToVimBytes, tokensToTttSteps, isNamed, isPrintable } from "./keys.js";

describe("rng", () => {
  it("is deterministic for a seed", () => {
    const a = makeRng(12345);
    const b = makeRng(12345);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it("differs across seeds", () => {
    const a = makeRng(1);
    const b = makeRng(2);
    expect(a()).not.toBe(b());
  });
});

describe("generator", () => {
  it("produces identical token streams for the same seed", () => {
    for (const seed of [1, 2, 99, 1337]) {
      expect(generate(seed)).toEqual(generate(seed));
    }
  });

  it("respects the action count knob (longer on average with more actions)", () => {
    const short = generate(7, { actions: 3 }).length;
    const long = generate(7, { actions: 30 }).length;
    expect(long).toBeGreaterThan(short);
  });

  it("emits only tokens translatable to BOTH sides", () => {
    // If any token is neither named nor printable, translation throws — this is
    // the guard that keeps the alphabet and the translators in sync.
    for (let seed = 1; seed <= 200; seed++) {
      const tokens = generate(seed, { actions: 12 });
      for (const t of tokens) {
        expect(isNamed(t) || isPrintable(t), `untranslatable token ${JSON.stringify(t)} (seed ${seed})`).toBe(true);
      }
      expect(() => tokensToVimBytes(tokens)).not.toThrow();
      expect(() => tokensToTttSteps(tokens)).not.toThrow();
    }
  });
});

describe("key translation", () => {
  it("routes named keys to `key` steps, not literal text", () => {
    // Regression guard: "escape" is all-printable letters; it must become the
    // Esc key on both sides, never the typed word "escape".
    expect(tokensToTttSteps(["a", "escape"])).toEqual(["type a", "key escape"]);
    expect(tokensToVimBytes(["a", "escape"])).toBe("a\x1b");
  });

  it("coalesces printable runs into one ttt `type` step", () => {
    expect(tokensToTttSteps(["d", "2", "w"])).toEqual(["type d2w"]);
  });

  it("expands multi-char printable tokens (gg, iw)", () => {
    expect(tokensToVimBytes(["gg"])).toBe("gg");
    expect(tokensToTttSteps(["d", "iw"])).toEqual(["type diw"]);
  });
});
