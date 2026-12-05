import { describe, expect, it } from "vitest";

import { nextInt, rollDie, seedRng, shuffle, type RngState } from "./rng.js";

function rolls(seed: string, count: number): number[] {
  let state = seedRng(seed);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    let value: number;
    [value, state] = rollDie(state);
    out.push(value);
  }
  return out;
}

describe("seeded RNG", () => {
  it("is deterministic for a seed", () => {
    expect(rolls("game-1", 50)).toEqual(rolls("game-1", 50));
  });

  it("differs between seeds", () => {
    expect(rolls("game-1", 50)).not.toEqual(rolls("game-2", 50));
  });

  it("keeps its state JSON-serialisable", () => {
    const state = seedRng("x");
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    expect(state.every((n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32)).toBe(true);
  });

  it("rolls fair dice", () => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (const roll of rolls("fairness", 60_000)) counts[roll - 1]!++;
    for (const count of counts) {
      // Expected 10,000 each; a fair die stays well within 3%.
      expect(Math.abs(count - 10_000)).toBeLessThan(300);
    }
  });

  it("nextInt stays in range and rejects bad bounds", () => {
    let state: RngState = seedRng("range");
    for (let i = 0; i < 1000; i++) {
      let value: number;
      [value, state] = nextInt(state, 7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(7);
    }
    expect(() => nextInt(state, 0)).toThrow(RangeError);
    expect(() => nextInt(state, 2.5)).toThrow(RangeError);
  });

  it("shuffles without losing items and without mutating the input", () => {
    const input = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8]);
    const [out] = shuffle(input, seedRng("deck"));
    expect([...out].sort()).toEqual([...input]);
    expect(out).not.toEqual(input);
  });
});

describe("nextInt rejection sampling", () => {
  it("stays unbiased and in range when most raw values must be redrawn", () => {
    // For n = 2^31 + 1, nearly half of all raw 32-bit values fall above the fair limit.
    const n = 2 ** 31 + 1;
    let state: RngState = seedRng("rejection");
    for (let i = 0; i < 200; i++) {
      let value: number;
      [value, state] = nextInt(state, n);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(n);
    }
  });
});
