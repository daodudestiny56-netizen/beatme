/**
 * Connect Four on the standard 7-column, 6-row board. See docs/rules/connect-four.md.
 *
 * Cells are numbered row * 7 + column with row 0 at the top. A move is a column, 0-6;
 * the disc falls to the lowest empty cell. Seat 0 moves first.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const COLUMNS = 7;
export const ROWS = 6;

export const ConnectFourMoveSchema = z
  .number()
  .int()
  .min(0)
  .max(COLUMNS - 1);
export type ConnectFourMove = z.infer<typeof ConnectFourMoveSchema>;

export interface ConnectFourState {
  board: (Seat | null)[];
  next: Seat;
  lastMove: { seat: Seat; cell: number } | null;
  /** The four (or more) winning cells, once someone has connected four. */
  winLine: number[] | null;
}

export type ConnectFourView = ConnectFourState;

const cell = (row: number, col: number) => row * COLUMNS + col;

/** The lowest empty cell in a column, or null if the column is full. */
function dropCell(board: readonly (Seat | null)[], col: number): number | null {
  for (let row = ROWS - 1; row >= 0; row--) {
    if (board[cell(row, col)] === null) return cell(row, col);
  }
  return null;
}

/** The longest line through `start` for its owner, if it is at least four long. */
function winningLine(board: readonly (Seat | null)[], start: number): number[] | null {
  const owner = board[start];
  if (owner === null || owner === undefined) return null;
  const row = Math.floor(start / COLUMNS);
  const col = start % COLUMNS;
  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ] as const) {
    const line = [start];
    for (const sign of [1, -1]) {
      for (let step = 1; ; step++) {
        const r = row + sign * step * dr;
        const c = col + sign * step * dc;
        if (r < 0 || r >= ROWS || c < 0 || c >= COLUMNS || board[cell(r, c)] !== owner) break;
        line.push(cell(r, c));
      }
    }
    if (line.length >= 4) return line.sort((a, b) => a - b);
  }
  return null;
}

function result(state: ConnectFourState): RulesResult {
  if (state.winLine && state.lastMove) {
    return { status: "win", winner: state.lastMove.seat, detail: "four in a row" };
  }
  if (state.board.every((c) => c !== null)) return { status: "draw", detail: "board full" };
  return { status: "ongoing" };
}

export const connectFour: GameModule<ConnectFourState, ConnectFourMove, ConnectFourView> = {
  id: "connect-four",
  moveSchema: ConnectFourMoveSchema,

  init: () => ({
    board: Array<Seat | null>(ROWS * COLUMNS).fill(null),
    next: 0,
    lastMove: null,
    winLine: null,
  }),

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves: (state) =>
    Array.from({ length: COLUMNS }, (_, col) => col).filter(
      (col) => dropCell(state.board, col) !== null,
    ),

  validate: (state, move) => (dropCell(state.board, move) === null ? "That column is full" : null),

  apply(state, move, seat) {
    const target = dropCell(state.board, move)!;
    const board = state.board.map((c, i) => (i === target ? seat : c));
    return {
      board,
      next: seat === 0 ? 1 : 0,
      lastMove: { seat, cell: target },
      winLine: winningLine(board, target),
    };
  },

  result,

  view: (state) => state,
};
