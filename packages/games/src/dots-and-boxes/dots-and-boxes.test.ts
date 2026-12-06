import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import {
  BOX_COUNT,
  LINE_COUNT,
  boxLines,
  dotsAndBoxes as dots,
  hLine,
  vLine,
  type DotsState,
} from "./index.js";

testGameModule(dots, {
  malformedMoves: [40, -1, 1.5, "3", null, { line: 3 }],
  playouts: 200,
});

/** Applies lines for the given seats without turn checks, to build positions. */
function draw(state: DotsState, moves: [Seat, number][]): DotsState {
  return moves.reduce((s, [seat, line]) => dots.apply(s, line, seat), state);
}

describe("Dots and Boxes rules", () => {
  it("has 40 lines and 16 boxes, all open", () => {
    const start = dots.init("");
    expect(dots.legalMoves(start, 0)).toHaveLength(LINE_COUNT);
    expect(start.boxes).toHaveLength(BOX_COUNT);
  });

  it("numbers each box's four sides correctly", () => {
    expect(boxLines(0)).toEqual([hLine(0, 0), hLine(1, 0), vLine(0, 0), vLine(0, 1)]);
    expect(boxLines(0)).toEqual([0, 4, 20, 21]);
    expect(boxLines(15)).toEqual([15, 19, 38, 39]);
    // Every line borders one or two boxes, and the 16 boxes use 64 sides in total.
    const sides = Array.from({ length: BOX_COUNT }, (_, b) => boxLines(b)).flat();
    expect(sides).toHaveLength(64);
    expect(new Set(sides).size).toBe(LINE_COUNT);
  });

  it("passes the turn when no box is closed", () => {
    const next = dots.apply(dots.init(""), 0, 0);
    expect(next.next).toBe(1);
    expect(next.scores).toEqual([0, 0]);
  });

  it("scores a closed box and gives the same player another move", () => {
    const state = draw(dots.init(""), [
      [0, 0],
      [1, 4],
      [0, 20],
    ]);
    const next = dots.apply(state, 21, 1);
    expect(next.boxes[0]).toBe(1);
    expect(next.scores).toEqual([0, 1]);
    expect(next.next).toBe(1);
    expect(next.lastMove).toEqual({ seat: 1, line: 21, closed: [0] });
  });

  it("can close two boxes with one line", () => {
    // Boxes 0 and 1 share line 21 (vertical between them).
    const state = draw(dots.init(""), [
      [0, 0],
      [0, 4],
      [0, 20],
      [0, 1],
      [0, 5],
      [0, 22],
    ]);
    const next = dots.apply(state, 21, 1);
    expect(next.lastMove?.closed).toEqual([0, 1]);
    expect(next.scores).toEqual([0, 2]);
  });

  it("rejects a line that is already drawn", () => {
    const state = dots.apply(dots.init(""), 7, 0);
    expect(dots.validate(state, 7, 1)).toBe("That line is already drawn");
  });

  it("ends when every line is drawn: most boxes wins", () => {
    let state = dots.init("");
    for (let line = 0; line < LINE_COUNT; line++) state = dots.apply(state, line, state.next);
    const [a, b] = state.scores;
    expect(a + b).toBe(BOX_COUNT);
    expect(dots.toMove(state)).toEqual([]);
    const result = dots.result(state);
    expect(result.status).toBe(a === b ? "draw" : "win");
  });

  it("is a draw at 8 boxes each", () => {
    const state: DotsState = {
      ...dots.init(""),
      lines: Array<Seat | null>(LINE_COUNT).fill(0),
      scores: [8, 8],
    };
    expect(dots.result(state)).toEqual({ status: "draw", detail: "8 boxes each" });
  });

  it("reports the score in a win", () => {
    const state: DotsState = {
      ...dots.init(""),
      lines: Array<Seat | null>(LINE_COUNT).fill(1),
      scores: [5, 11],
    };
    expect(dots.result(state)).toEqual({ status: "win", winner: 1, detail: "11 boxes to 5" });
  });
});
