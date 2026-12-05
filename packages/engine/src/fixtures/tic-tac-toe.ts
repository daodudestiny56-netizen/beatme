/**
 * A tiny tic-tac-toe module used only to test the engine and the conformance kit.
 * It is not one of the 10 BeatMe games.
 */
import type { Seat } from "@beatme/shared";
import { z } from "zod";

import type { GameModule, RulesResult } from "../module.js";

type Cell = Seat | null;

export interface TicTacToeState {
  board: Cell[];
  next: Seat;
}

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

function result(state: TicTacToeState): RulesResult {
  for (const [a, b, c] of LINES) {
    const owner = state.board[a];
    if (
      owner !== null &&
      owner !== undefined &&
      owner === state.board[b] &&
      owner === state.board[c]
    ) {
      return { status: "win", winner: owner, detail: "three in a row" };
    }
  }
  return state.board.every((cell) => cell !== null) ? { status: "draw" } : { status: "ongoing" };
}

// Registered under a real id only because GameModule requires one; never added to a registry.
export const ticTacToe: GameModule<TicTacToeState, number, TicTacToeState> = {
  id: "ultimate-tic-tac-toe",
  moveSchema: z.number().int().min(0).max(8),
  init: () => ({ board: Array<Cell>(9).fill(null), next: 0 }),
  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),
  legalMoves: (state) => state.board.flatMap((cell, index) => (cell === null ? [index] : [])),
  validate: (state, move) => (state.board[move] === null ? null : "That square is taken"),
  apply: (state, move, seat) => ({
    board: state.board.map((cell, index) => (index === move ? seat : cell)),
    next: seat === 0 ? 1 : 0,
  }),
  result,
  view: (state) => state,
};
