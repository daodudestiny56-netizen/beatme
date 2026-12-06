import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { CHECKERS_QUIET_MOVE_LIMIT, checkers, type CheckersState, type Piece } from "./index.js";

testGameModule(checkers, {
  malformedMoves: [
    { path: [40] },
    { path: [40, 64] },
    { path: [40, -1] },
    { path: "40-33" },
    [40, 33],
    null,
  ],
  playouts: 150,
});

/**
 * A position from 8 rows, top row first: "." empty, "b"/"B" seat 0 man/king,
 * "w"/"W" seat 1 man/king. Only dark squares ((row + col) odd) may hold pieces.
 */
function position(rows: string[], next: Seat = 0): CheckersState {
  const board = rows
    .join("")
    .split("")
    .map((c): Piece | null => {
      if (c === ".") return null;
      return { seat: c.toLowerCase() === "b" ? 0 : 1, king: c === c.toUpperCase() };
    });
  return { board, next, quietMoves: 0, seen: {}, lastMove: null };
}

const sq = (row: number, col: number) => row * 8 + col;

describe("checkers (English draughts) rules", () => {
  it("starts with 12 pieces each on the dark squares, seat 0 to move", () => {
    const start = checkers.init("");
    expect(start.board.filter((p) => p?.seat === 0)).toHaveLength(12);
    expect(start.board.filter((p) => p?.seat === 1)).toHaveLength(12);
    start.board.forEach((p, i) => {
      if (p) expect((Math.floor(i / 8) + (i % 8)) % 2).toBe(1);
    });
    expect(checkers.toMove(start)).toEqual([0]);
    expect(checkers.legalMoves(start, 0)).toHaveLength(7);
  });

  it("moves men diagonally forward only", () => {
    const state = position([
      "........",
      "........",
      "........",
      "........",
      "...b....",
      "........",
      "........",
      "......w.",
    ]);
    const moves = checkers.legalMoves(state, 0).map((m) => m.path);
    expect(moves).toEqual([
      [sq(4, 3), sq(3, 2)],
      [sq(4, 3), sq(3, 4)],
    ]);
    expect(checkers.validate(state, { path: [sq(4, 3), sq(5, 2)] }, 0)).toBe(
      "That move is not allowed",
    );
  });

  it("moves kings in all four directions", () => {
    const state = position([
      "........",
      "........",
      "........",
      "........",
      "...B....",
      "........",
      "........",
      "......w.",
    ]);
    expect(checkers.legalMoves(state, 0)).toHaveLength(4);
  });

  it("forces a capture when one is available", () => {
    const state = position([
      "........",
      "........",
      "........",
      "..w.....",
      "...b....",
      "........",
      ".b......",
      "......w.",
    ]);
    expect(checkers.legalMoves(state, 0).map((m) => m.path)).toEqual([[sq(4, 3), sq(2, 1)]]);
    expect(checkers.validate(state, { path: [sq(6, 1), sq(5, 0)] }, 0)).toBe("You must capture");
    const next = checkers.apply(state, { path: [sq(4, 3), sq(2, 1)] }, 0);
    expect(next.board[sq(3, 2)]).toBeNull();
    expect(next.lastMove?.captured).toEqual([sq(3, 2)]);
  });

  it("must finish a multi-jump", () => {
    const state = position([
      "........",
      "........",
      "...w....",
      "........",
      ".w......",
      "b.......",
      "........",
      "......w.",
    ]);
    const full = [sq(5, 0), sq(3, 2), sq(1, 4)];
    expect(checkers.legalMoves(state, 0).map((m) => m.path)).toEqual([full]);
    expect(checkers.validate(state, { path: full.slice(0, 2) }, 0)).toBe(
      "Keep jumping: the capture is not finished",
    );
    const next = checkers.apply(state, { path: full }, 0);
    expect(next.lastMove?.captured).toEqual([sq(4, 1), sq(2, 3)]);
    expect(next.board.filter((p) => p?.seat === 1)).toHaveLength(1);
  });

  it("crowns a man on the far row, and crowning ends the move", () => {
    // After jumping to row 0 the new king could jump again backwards, but the move ends.
    const state = position([
      "........",
      "..w.w...",
      ".b......",
      "........",
      "........",
      "........",
      "........",
      "......w.",
    ]);
    const moves = checkers.legalMoves(state, 0).map((m) => m.path);
    expect(moves).toEqual([[sq(2, 1), sq(0, 3)]]);
    const next = checkers.apply(state, { path: [sq(2, 1), sq(0, 3)] }, 0);
    expect(next.board[sq(0, 3)]).toEqual({ seat: 0, king: true });
    expect(next.next).toBe(1);
  });

  it("does not let a piece jump the same piece twice or land on an occupied square", () => {
    // A king surrounded by three men: whatever it jumps, it may not jump one twice.
    const state = position([
      "........",
      "........",
      "........",
      "....w...",
      "...B....",
      "..w.w...",
      "........",
      "........",
    ]);
    expect(checkers.legalMoves(state, 0).length).toBeGreaterThan(0);
    for (const { path } of checkers.legalMoves(state, 0)) {
      const jumpedSquares = new Set<number>();
      for (let i = 1; i < path.length; i++) {
        const mid = (path[i - 1]! + path[i]!) / 2;
        expect(jumpedSquares.has(mid)).toBe(false);
        jumpedSquares.add(mid);
      }
    }
  });

  it("loses when out of pieces", () => {
    const state = position(
      [
        "........",
        "........",
        "........",
        "........",
        "...b....",
        "........",
        "........",
        "........",
      ],
      1,
    );
    expect(checkers.result(state)).toEqual({
      status: "win",
      winner: 0,
      detail: "all pieces captured",
    });
  });

  it("loses when every piece is blocked", () => {
    // Seat 1's man on row 6 is blocked by seat 0 pieces that cannot be jumped (edge of board).
    const state = position(
      [
        "........",
        "........",
        "........",
        "........",
        "........",
        "b.......",
        ".w......",
        "b.b.....",
      ],
      1,
    );
    expect(checkers.legalMoves(state, 1)).toEqual([]);
    expect(checkers.result(state)).toEqual({ status: "win", winner: 0, detail: "no moves left" });
  });

  it("draws by threefold repetition of king moves", () => {
    let state = position([
      "........",
      "B.......",
      "........",
      "........",
      "........",
      "........",
      "........",
      "......W.",
    ]);
    const shuffle: { seat: Seat; path: number[] }[] = [
      { seat: 0, path: [sq(1, 0), sq(0, 1)] },
      { seat: 1, path: [sq(7, 6), sq(6, 5)] },
      { seat: 0, path: [sq(0, 1), sq(1, 0)] },
      { seat: 1, path: [sq(6, 5), sq(7, 6)] },
    ];
    // Every 4 moves the start position recurs; after 12 it has been seen 3 times.
    for (let i = 0; i < 12; i++) {
      const { seat, path } = shuffle[i % 4]!;
      expect(checkers.validate(state, { path }, seat)).toBeNull();
      state = checkers.apply(state, { path }, seat);
    }
    expect(checkers.result(state)).toEqual({ status: "draw", detail: "threefold repetition" });
  });

  it(`draws after ${CHECKERS_QUIET_MOVE_LIMIT / 2} moves each without a capture or a man moving`, () => {
    const state = position([
      ".B......",
      "........",
      "........",
      "........",
      "........",
      "........",
      "........",
      "......W.",
    ]);
    expect(checkers.result({ ...state, quietMoves: CHECKERS_QUIET_MOVE_LIMIT - 1 })).toEqual({
      status: "ongoing",
    });
    expect(checkers.result({ ...state, quietMoves: CHECKERS_QUIET_MOVE_LIMIT })).toMatchObject({
      status: "draw",
    });
  });

  it("resets the quiet-move count on a man's move", () => {
    const state = { ...checkers.init(""), quietMoves: 10 };
    const move = checkers.legalMoves(state, 0)[0]!;
    expect(checkers.apply(state, move, 0).quietMoves).toBe(0);
  });

  it("hides nothing but the repetition table from players", () => {
    const view = checkers.view(checkers.init(""), 1);
    expect(view).not.toHaveProperty("seen");
    expect(view.board).toHaveLength(64);
  });
});
