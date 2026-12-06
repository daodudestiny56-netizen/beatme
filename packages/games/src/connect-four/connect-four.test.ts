import { runMatch } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { COLUMNS, ROWS, connectFour, type ConnectFourState } from "./index.js";

testGameModule(connectFour, {
  malformedMoves: [7, -1, 3.5, "3", null, { column: 3 }],
  playouts: 300,
});

/** Plays columns alternately from the start, seat 0 first. */
const play = (columns: number[]) =>
  runMatch(
    connectFour,
    "",
    columns.map((move, i) => ({ seat: (i % 2) as Seat, move })),
  );

const cell = (row: number, col: number) => row * COLUMNS + col;

describe("Connect Four rules", () => {
  it("drops discs to the lowest empty cell", () => {
    const { state } = play([3, 3]);
    const s = state as ConnectFourState;
    expect(s.board[cell(ROWS - 1, 3)]).toBe(0);
    expect(s.board[cell(ROWS - 2, 3)]).toBe(1);
  });

  it("wins with four in a row horizontally", () => {
    const { result, state } = play([0, 0, 1, 1, 2, 2, 3]);
    expect(result).toEqual({ status: "win", winner: 0, detail: "four in a row" });
    expect((state as ConnectFourState).winLine).toEqual([35, 36, 37, 38]);
  });

  it("wins with four in a column", () => {
    const { result } = play([0, 1, 0, 1, 0, 1, 0]);
    expect(result).toMatchObject({ status: "win", winner: 0 });
  });

  it("wins on both diagonals", () => {
    // Rising diagonal for seat 0: (5,0) (4,1) (3,2) (2,3).
    expect(play([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]).result).toMatchObject({ winner: 0 });
    // Falling diagonal for seat 0: (5,6) (4,5) (3,4) (2,3).
    expect(play([6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]).result).toMatchObject({ winner: 0 });
  });

  it("counts lines longer than four, joined by the last disc", () => {
    const { state } = play([0, 0, 1, 1, 3, 3, 4, 4, 2]);
    expect((state as ConnectFourState).winLine).toHaveLength(5);
  });

  it("lets seat 1 win too", () => {
    expect(play([0, 1, 0, 1, 0, 1, 6, 1]).result).toMatchObject({ status: "win", winner: 1 });
  });

  it("rejects a full column", () => {
    const { state } = play([0, 0, 0, 0, 0, 0]);
    expect(connectFour.validate(state as ConnectFourState, 0, 0)).toBe("That column is full");
    expect(connectFour.legalMoves(state as ConnectFourState, 0)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it("is a draw when the board fills with no four in a row", () => {
    // (floor(col / 2) + row) % 2 never puts more than two equal discs in a line.
    const board = Array.from(
      { length: ROWS * COLUMNS },
      (_, i) => ((Math.floor((i % COLUMNS) / 2) + Math.floor(i / COLUMNS)) % 2) as Seat,
    );
    const full: ConnectFourState = {
      board,
      next: 0,
      lastMove: { seat: 1, cell: 0 },
      winLine: null,
    };
    expect(connectFour.result(full)).toEqual({ status: "draw", detail: "board full" });
    expect(connectFour.toMove(full)).toEqual([]);

    // Dropping any disc of this pattern last never makes a line of four.
    const minusTop = { ...full, board: board.map((d, i) => (i === cell(0, 6) ? null : d)) };
    const last = connectFour.apply(minusTop, 6, board[cell(0, 6)]!);
    expect(last.winLine).toBeNull();
    expect(connectFour.result(last)).toEqual({ status: "draw", detail: "board full" });
  });
});
