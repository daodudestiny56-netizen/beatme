import { runMatch } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { AYO_MOVES_WITHOUT_CAPTURE_LIMIT, ayo, type AyoState } from "./index.js";

testGameModule(ayo, {
  malformedMoves: [6, -1, 2.5, "3", null, { pit: 3 }],
  playouts: 200,
});

/** A position from 12 pit counts (seat 0's pits 0-5, then seat 1's pits 6-11). */
function position(pits: number[], next: Seat = 0, captured: [number, number] = [0, 0]): AyoState {
  return { pits, captured, next, sinceCapture: 0, lastMove: null };
}

describe("Ayo (Oware Abapa) rules", () => {
  it("starts with 4 seeds in every pit and seat 0 to move", () => {
    const start = ayo.init("");
    expect(start.pits).toEqual(Array(12).fill(4));
    expect(ayo.toMove(start)).toEqual([0]);
    expect(ayo.legalMoves(start, 0)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("sows one seed per pit counter-clockwise", () => {
    const next = ayo.apply(ayo.init(""), 5, 0);
    expect(next.pits).toEqual([4, 4, 4, 4, 4, 0, 5, 5, 5, 5, 4, 4]);
    expect(next.next).toBe(1);
    expect(next.captured).toEqual([0, 0]);
  });

  it("seat 1's pits are numbered from their own left", () => {
    const { state } = runMatch(ayo, "", [
      { seat: 0, move: 0 },
      { seat: 1, move: 5 }, // pit 11: sows into 0, 1, 2, 3 on seat 0's side
    ]);
    expect((state as AyoState).pits).toEqual([1, 6, 6, 6, 5, 4, 4, 4, 4, 4, 4, 0]);
  });

  it("captures 2s and 3s backwards from the last seed", () => {
    // Pit 4 holds 3 seeds: sows 5, 6, 7. Pit 7 becomes 3 and pit 6 becomes 2: both captured.
    const state = position([0, 0, 0, 0, 3, 0, 1, 2, 4, 0, 0, 0]);
    const next = ayo.apply(state, 4, 0);
    expect(next.captured).toEqual([5, 0]);
    expect(next.pits).toEqual([0, 0, 0, 0, 0, 1, 0, 0, 4, 0, 0, 0]);
    expect(next.lastMove).toEqual({ seat: 0, pit: 4, capturedPits: [7, 6], grandSlam: false });
    expect(next.sinceCapture).toBe(0);
  });

  it("stops the capture chain at a pit that is not 2 or 3", () => {
    const state = position([0, 0, 0, 0, 3, 0, 4, 2, 4, 0, 0, 0]);
    const next = ayo.apply(state, 4, 0);
    expect(next.lastMove?.capturedPits).toEqual([7]);
    expect(next.captured).toEqual([3, 0]);
  });

  it("does not capture on the mover's own side", () => {
    // Seat 0 sows from pit 3 into 4 and 5 (its own pits), making 2 and 3: nothing is captured.
    const next = ayo.apply(position([0, 0, 0, 2, 1, 2, 4, 4, 4, 4, 4, 4]), 3, 0);
    expect(next.captured).toEqual([0, 0]);
  });

  it("forbids a grand slam: capturing every opponent seed captures nothing", () => {
    // Same as the capture above, but seat 1 has no other seeds.
    const state = position([0, 0, 0, 0, 3, 0, 1, 2, 0, 0, 0, 0]);
    const next = ayo.apply(state, 4, 0);
    expect(next.captured).toEqual([0, 0]);
    expect(next.pits).toEqual([0, 0, 0, 0, 0, 1, 2, 3, 0, 0, 0, 0]);
    expect(next.lastMove?.grandSlam).toBe(true);
  });

  it("skips the starting pit when sowing 12 or more seeds", () => {
    const state = position([12, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    const next = ayo.apply(state, 0, 0);
    // 11 pits get one seed each, then the 12th seed goes to pit 1, skipping pit 0.
    expect(next.pits[0]).toBe(0);
    expect(next.pits[1]).toBe(2);
    expect(next.pits.reduce((a, b) => a + b, 0)).toBe(18);
  });

  it("must feed an opponent with no seeds", () => {
    // Seat 1 is empty. Only pit 5 (2 seeds) reaches seat 1; pit 0 (1 seed) does not.
    const state = position([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0], 0, [22, 23]);
    expect(ayo.legalMoves(state, 0)).toEqual([5]);
    expect(ayo.validate(state, 0, 0)).toBe(
      "Your opponent has no seeds: you must play a pit that gives them some",
    );
    expect(ayo.validate(state, 1, 0)).toBe("That pit is empty");
  });

  it("ends the game when the opponent cannot be fed, and the mover keeps their seeds", () => {
    // Neither of seat 0's seeds can reach seat 1's side, so seat 0 cannot feed them.
    const state = position([1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 0, [23, 23]);
    expect(ayo.legalMoves(state, 0)).toEqual([]);
    expect(ayo.toMove(state)).toEqual([]);
    expect(ayo.result(state)).toEqual({
      status: "win",
      winner: 0,
      detail: "no move left, remaining seeds counted",
    });
  });

  it("wins as soon as a player has more than 24 seeds", () => {
    const state = position([4, 4, 4, 4, 0, 0, 0, 0, 0, 3, 0, 0], 0, [25, 4]);
    expect(ayo.result(state)).toEqual({
      status: "win",
      winner: 0,
      detail: "captured more than half",
    });
    expect(ayo.toMove(state)).toEqual([]);
  });

  it("is a draw at 24 each", () => {
    const state = position(Array<number>(12).fill(0), 0, [24, 24]);
    expect(ayo.result(state)).toEqual({
      status: "draw",
      detail: "no move left, remaining seeds counted",
    });
  });

  it(`ends after ${AYO_MOVES_WITHOUT_CAPTURE_LIMIT} moves without a capture, counting each side`, () => {
    // 3 seeds on seat 0's side and 1 on seat 1's side.
    const pits = [0, 0, 3, 0, 0, 0, 1, 0, 0, 0, 0, 0];
    const stalled = (captured: [number, number]) => ({
      ...position(pits, 0, captured),
      sinceCapture: AYO_MOVES_WITHOUT_CAPTURE_LIMIT,
    });
    expect(ayo.result({ ...stalled([21, 23]), sinceCapture: 99 })).toEqual({ status: "ongoing" });
    expect(ayo.result(stalled([21, 23]))).toEqual({
      status: "draw",
      detail: `${AYO_MOVES_WITHOUT_CAPTURE_LIMIT} moves without a capture`,
    });
    expect(ayo.result(stalled([22, 22]))).toMatchObject({ status: "win", winner: 0 });
  });

  it("never creates or loses seeds", () => {
    const { state } = runMatch(
      ayo,
      "",
      [2, 3, 4, 1, 0, 5].map((move, i) => ({ seat: (i % 2) as Seat, move })),
    );
    const s = state as AyoState;
    expect(s.pits.reduce((a, b) => a + b, 0) + s.captured[0] + s.captured[1]).toBe(48);
  });
});
