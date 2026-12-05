/**
 * A small seeded random number generator (sfc32 seeded by cyrb128) whose state is four
 * uint32s, so it can live inside JSON game state. Not cryptographic: the server picks the
 * seed secretly, which is what keeps dice rolls unpredictable to players.
 */
export type RngState = readonly [number, number, number, number];

/** Hashes a string into four 32-bit seeds (cyrb128). */
function cyrb128(text: string): RngState {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

export function seedRng(seed: string): RngState {
  return cyrb128(seed);
}

/** One sfc32 step: a uint32 and the next state. */
function step([a, b, c, d]: RngState): [number, RngState] {
  const t = (((a + b) | 0) + d) | 0;
  const next: RngState = [
    b ^ (b >>> 9),
    (c + (c << 3)) | 0,
    ((c << 21) | (c >>> 11)) + t,
    (d + 1) | 0,
  ];
  return [t >>> 0, [next[0] >>> 0, next[1] >>> 0, next[2] >>> 0, next[3] >>> 0]];
}

/** A uniform integer in [0, n), without modulo bias. */
export function nextInt(state: RngState, n: number): [number, RngState] {
  if (!Number.isInteger(n) || n < 1 || n > 2 ** 32) {
    throw new RangeError(`nextInt needs an integer n in [1, 2^32], got ${n}`);
  }
  const limit = 2 ** 32 - (2 ** 32 % n);
  let current = state;
  for (;;) {
    const [value, next] = step(current);
    current = next;
    if (value < limit) return [value % n, current];
  }
}

/** A six-sided die roll, 1 to 6. */
export function rollDie(state: RngState): [number, RngState] {
  const [value, next] = nextInt(state, 6);
  return [value + 1, next];
}

/** A shuffled copy of `items` (Fisher-Yates). */
export function shuffle<T>(items: readonly T[], state: RngState): [T[], RngState] {
  const out = [...items];
  let current = state;
  for (let i = out.length - 1; i > 0; i--) {
    const [j, next] = nextInt(current, i + 1);
    current = next;
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return [out, current];
}
