import { describe, expect, it } from "vitest";

import { engineLikeTiming, type LoggedMove } from "./fair-play.js";

/** Alternating moves; `thinkMs(i)` is how long seat 0 takes on its i-th move. */
function game(plies: number, thinkMs: (i: number) => number, opponentMs = 3_000): LoggedMove[] {
  const moves: LoggedMove[] = [];
  let at = 0;
  for (let i = 0; i < plies; i++) {
    const seat = (i % 2) as 0 | 1;
    at += seat === 0 ? thinkMs(Math.floor(i / 2)) : opponentMs;
    moves.push({ seat, at });
  }
  return moves;
}

describe("engineLikeTiming", () => {
  it("flags a winner who thinks for almost exactly the same time on every move", () => {
    const relay = game(60, (i) => 4_000 + (i % 3) * 150);
    expect(engineLikeTiming(relay, 0)).toBe(true);
  });

  it("does not flag a person whose thinking varies", () => {
    const human = [2_000, 9_000, 3_500, 15_000, 1_800, 6_000, 22_000, 4_000, 2_500, 11_000];
    const moves = game(60, (i) => human[i % human.length]!);
    expect(engineLikeTiming(moves, 0)).toBe(false);
  });

  it("does not judge short games or blitz speed", () => {
    const tooFewMoves = game(30, () => 4_000);
    const tooFastToTell = game(60, () => 800);
    expect(engineLikeTiming(tooFewMoves, 0)).toBe(false);
    expect(engineLikeTiming(tooFastToTell, 0)).toBe(false);
  });

  it("judges only the seat it is asked about", () => {
    // Seat 0 thinks like a person; seat 1 answers in exactly 3 s every time.
    const moves = game(60, (i) => [2_000, 9_000, 3_500, 15_000, 6_000][i % 5]!, 3_000);
    expect(engineLikeTiming(moves, 0)).toBe(false);
    expect(engineLikeTiming(moves, 1)).toBe(true);
  });
});
