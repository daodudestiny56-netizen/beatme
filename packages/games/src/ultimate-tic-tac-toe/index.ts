/**
 * Ultimate Tic-Tac-Toe. See docs/rules/ultimate-tic-tac-toe.md.
 *
 * Nine small boards (0-8, left to right, top to bottom) of nine cells each (0-8, same order).
 * A move is { board, cell }. Playing cell c sends the opponent to small board c; if that board
 * is already won or full, they may play on any open board. Seat 0 moves first.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

const INDEX = z.number().int().min(0).max(8);
export const UltimateMoveSchema = z.object({ board: INDEX, cell: INDEX });
export type UltimateMove = z.infer<typeof UltimateMoveSchema>;

/** A small board's status: won by a seat, "draw" when full with no line, or null if open. */
export type SmallBoardStatus = Seat | "draw" | null;

export interface UltimateState {
  /** 81 cells: board * 9 + cell. */
  cells: (Seat | null)[];
  boards: SmallBoardStatus[];
  next: Seat;
  /** The board the next player must play on, or null for any open board. */
  forced: number | null;
  lastMove: UltimateMove | null;
}

export type UltimateView = UltimateState;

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

/** The seat holding three in a row among these nine squares, if any. */
function lineWinner(squares: readonly unknown[]): Seat | null {
  for (const [a, b, c] of LINES) {
    const owner = squares[a];
    if ((owner === 0 || owner === 1) && owner === squares[b] && owner === squares[c]) return owner;
  }
  return null;
}

function result(state: UltimateState): RulesResult {
  const winner = lineWinner(state.boards);
  if (winner !== null) return { status: "win", winner, detail: "three boards in a row" };
  if (state.boards.every((b) => b !== null)) return { status: "draw", detail: "no open boards" };
  return { status: "ongoing" };
}

function legalMoves(state: UltimateState): UltimateMove[] {
  const boards =
    state.forced === null
      ? state.boards.flatMap((status, board) => (status === null ? [board] : []))
      : [state.forced];
  return boards.flatMap((board) =>
    Array.from({ length: 9 }, (_, cell) => cell)
      .filter((cell) => state.cells[board * 9 + cell] === null)
      .map((cell) => ({ board, cell })),
  );
}

export const ultimateTicTacToe: GameModule<UltimateState, UltimateMove, UltimateView> = {
  id: "ultimate-tic-tac-toe",
  moveSchema: UltimateMoveSchema,

  init: () => ({
    cells: Array<Seat | null>(81).fill(null),
    boards: Array<SmallBoardStatus>(9).fill(null),
    next: 0,
    forced: null,
    lastMove: null,
  }),

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves,

  validate(state, { board, cell }) {
    if (state.boards[board] !== null) return "That board is already finished";
    if (state.forced !== null && board !== state.forced) {
      return "You must play on the highlighted board";
    }
    if (state.cells[board * 9 + cell] !== null) return "That square is taken";
    return null;
  },

  apply(state, move, seat) {
    const cells = state.cells.map((c, i) => (i === move.board * 9 + move.cell ? seat : c));
    const small = cells.slice(move.board * 9, move.board * 9 + 9);
    const boards = [...state.boards];
    const won = lineWinner(small);
    if (won !== null) boards[move.board] = won;
    else if (small.every((c) => c !== null)) boards[move.board] = "draw";
    return {
      cells,
      boards,
      next: seat === 0 ? 1 : 0,
      forced: boards[move.cell] === null ? move.cell : null,
      lastMove: move,
    };
  },

  result,

  view: (state) => state,
};
