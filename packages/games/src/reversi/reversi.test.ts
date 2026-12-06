import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { reversi, type ReversiState } from "./index.js";

testGameModule(reversi, {
  malformedMoves: [64, -1, 2.5, "d3", null, { square: 19 }],
  playouts: 100,
});

const sq = (row: number, col: number) => row * 8 + col;

/** A position from 8 rows, top first: "." empty, "b" seat 0 (black), "w" seat 1 (white). */
function position(rows: string[], next: Seat = 0): ReversiState {
  const board = rows
    .join("")
    .split("")
    .map((c) => (c === "b" ? 0 : c === "w" ? 1 : null));
  return { board, next, lastMove: null };
}

describe("Reversi rules", () => {
  it("starts with the standard four discs and black to move", () => {
    const start = reversi.init("");
    expect(start.board[sq(3, 3)]).toBe(0); // d5 black
    expect(start.board[sq(3, 4)]).toBe(1); // e5 white
    expect(start.board[sq(4, 3)]).toBe(1); // d4 white
    expect(start.board[sq(4, 4)]).toBe(0); // e4 black
    expect(reversi.toMove(start)).toEqual([0]);
    // Black's four standard openings: e6, f5, c4, d3.
    expect(reversi.legalMoves(start, 0)).toEqual([sq(2, 4), sq(3, 5), sq(4, 2), sq(5, 3)]);
  });

  it("flips the outflanked discs", () => {
    const next = reversi.apply(reversi.init(""), sq(2, 4), 0);
    expect(next.lastMove?.flipped).toEqual([sq(3, 4)]);
    expect(next.board[sq(3, 4)]).toBe(0);
    expect(next.board.filter((d) => d === 0)).toHaveLength(4);
    expect(next.next).toBe(1);
  });

  it("flips in several directions at once, and only between own discs", () => {
    const state = position([
      "b.b.....",
      ".ww.....",
      "...wb...",
      "..w.....",
      "........",
      "........",
      "........",
      "........",
    ]);
    // Black on (2,2): up-left flips (1,1), up flips (1,2), right flips (2,3).
    // Down there is white on (3,2) but no black beyond it, so it stays white.
    const next = reversi.apply(state, sq(2, 2), 0);
    expect([...(next.lastMove?.flipped ?? [])].sort((a, b) => a - b)).toEqual([
      sq(1, 1),
      sq(1, 2),
      sq(2, 3),
    ]);
    expect(next.board[sq(3, 2)]).toBe(1);
  });

  it("rejects a move that flips nothing, and taken squares", () => {
    const start = reversi.init("");
    expect(reversi.validate(start, sq(0, 0), 0)).toBe(
      "A move must flip at least one of your opponent's discs",
    );
    expect(reversi.validate(start, sq(3, 3), 0)).toBe("That square is taken");
  });

  it("passes the opponent automatically when they have no move", () => {
    const state = position([
      "bw......",
      "........",
      "........",
      "........",
      "........",
      "........",
      "........",
      "......wb",
    ]);
    // Black takes (0,2), flipping (0,1). White's only disc (7,6) cannot outflank anything,
    // but black can still play (7,5), so white passes and black moves again.
    const next = reversi.apply(state, sq(0, 2), 0);
    expect(reversi.legalMoves(next, 1)).toEqual([]);
    expect(reversi.legalMoves(next, 0)).toEqual([sq(7, 5)]);
    expect(next.lastMove?.opponentPassed).toBe(true);
    expect(next.next).toBe(0);
    expect(reversi.toMove(next)).toEqual([0]);
  });

  it("ends when neither player can move, and the most discs wins", () => {
    const full = position([
      "bbbbbbbb",
      "bbbbbbbb",
      "bbbbbbbb",
      "bbbbbbbb",
      "bwwwwwww",
      "wwwwwwww",
      "wwwwwwww",
      "wwwwwwww",
    ]);
    expect(reversi.result(full)).toEqual({ status: "win", winner: 0, detail: "33 discs to 31" });
    expect(reversi.toMove(full)).toEqual([]);
  });

  it("ends early when one side is wiped out", () => {
    const state = position([
      "bw......",
      "........",
      "........",
      "........",
      "........",
      "........",
      "........",
      "........",
    ]);
    const next = reversi.apply(state, sq(0, 2), 0);
    expect(next.lastMove?.opponentPassed).toBe(false);
    expect(reversi.result(next)).toEqual({ status: "win", winner: 0, detail: "3 discs to 0" });
  });

  it("is a draw with equal discs", () => {
    const even = position([
      "bbbbbbbb",
      "bbbbbbbb",
      "bbbbbbbb",
      "bbbbbbbb",
      "wwwwwwww",
      "wwwwwwww",
      "wwwwwwww",
      "wwwwwwww",
    ]);
    expect(reversi.result(even)).toEqual({ status: "draw", detail: "32 discs each" });
  });
});
