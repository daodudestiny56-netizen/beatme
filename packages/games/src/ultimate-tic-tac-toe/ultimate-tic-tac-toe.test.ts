import { runMatch } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { ultimateTicTacToe as uttt, type UltimateState } from "./index.js";

testGameModule(uttt, {
  malformedMoves: [
    { board: 9, cell: 0 },
    { board: 0, cell: -1 },
    { board: 0 },
    [0, 0],
    "0,0",
    null,
  ],
  playouts: 200,
});

/** Plays [board, cell] pairs alternately, seat 0 first. */
const play = (moves: [number, number][]) =>
  runMatch(
    uttt,
    "",
    moves.map(([board, cell], i) => ({ seat: (i % 2) as Seat, move: { board, cell } })),
  );

describe("Ultimate Tic-Tac-Toe rules", () => {
  it("allows any of the 81 squares on the first move", () => {
    expect(uttt.legalMoves(uttt.init(""), 0)).toHaveLength(81);
  });

  it("sends the opponent to the board matching the cell played", () => {
    const { state } = play([[4, 2]]);
    const s = state as UltimateState;
    expect(s.forced).toBe(2);
    expect(uttt.legalMoves(s, 1).every((m) => m.board === 2)).toBe(true);
    expect(uttt.validate(s, { board: 5, cell: 0 }, 1)).toBe(
      "You must play on the highlighted board",
    );
  });

  it("wins a small board with three in a row", () => {
    // Seat 0 takes cells 0, 1, 2 of board 0; seat 1 answers on board 0 each time it is sent there.
    const { state } = play([
      [0, 0], // seat 0 -> board 0, send to 0
      [0, 3], // seat 1 -> sends to 3
      [3, 0], // seat 0 -> sends to 0
      [0, 4], // seat 1 -> sends to 4
      [4, 0], // seat 0 -> sends to 0
      [0, 5], // seat 1 -> seat 1 wins board 0 with 3, 4, 5
    ]);
    const s = state as UltimateState;
    expect(s.boards[0]).toBe(1);
  });

  it("frees the next player when sent to a finished board", () => {
    const { state } = play([
      [0, 0],
      [0, 3],
      [3, 0],
      [0, 4],
      [4, 0],
      [0, 5], // board 0 won by seat 1; this sends seat 0 to board 5 (open)
      [5, 0], // seat 0 is sent back to board 0, which is finished
    ]);
    const s = state as UltimateState;
    expect(s.forced).toBeNull();
    expect(uttt.validate(s, { board: 0, cell: 1 }, 1)).toBe("That board is already finished");
    expect(uttt.legalMoves(s, 1).some((m) => m.board === 0)).toBe(false);
    expect(new Set(uttt.legalMoves(s, 1).map((m) => m.board)).size).toBe(8);
  });

  it("wins the game with three small boards in a row", () => {
    const state: UltimateState = {
      ...uttt.init(""),
      boards: [0, 0, null, 1, 1, null, null, null, null],
    };
    // Seat 0 needs board 2: give it two cells there and play the third.
    state.cells[2 * 9 + 0] = 0;
    state.cells[2 * 9 + 1] = 0;
    const next = uttt.apply({ ...state, forced: 2 }, { board: 2, cell: 2 }, 0);
    expect(next.boards[2]).toBe(0);
    expect(uttt.result(next)).toEqual({
      status: "win",
      winner: 0,
      detail: "three boards in a row",
    });
    expect(uttt.toMove(next)).toEqual([]);
  });

  it("marks a full small board with no line as drawn", () => {
    // Board 0: 0 1 0 / 0 1 1 / 1 0 _  -> seat 0 plays the last cell without a line.
    const cells = Array<Seat | null>(81).fill(null);
    [0, 1, 0, 0, 1, 1, 1, 0].forEach((seat, i) => (cells[i] = seat as Seat));
    const state: UltimateState = { ...uttt.init(""), cells, forced: 0 };
    const next = uttt.apply(state, { board: 0, cell: 8 }, 0);
    expect(next.boards[0]).toBe("draw");
  });

  it("is a draw when every board is finished and nobody has a line", () => {
    const state: UltimateState = {
      ...uttt.init(""),
      boards: [0, 1, 0, 0, 1, 1, 1, 0, "draw"],
    };
    expect(uttt.result(state)).toEqual({ status: "draw", detail: "no open boards" });
  });

  it("rejects a taken square", () => {
    // Seat 0 plays the centre of the centre board, which sends seat 1 to that same board.
    const { state } = play([[4, 4]]);
    expect(uttt.validate(state as UltimateState, { board: 4, cell: 4 }, 1)).toBe(
      "That square is taken",
    );
    expect(uttt.validate(state as UltimateState, { board: 4, cell: 0 }, 1)).toBeNull();
  });
});
