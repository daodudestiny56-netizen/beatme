/**
 * Reversi (Othello rules). See docs/rules/reversi.md.
 *
 * Squares are numbered row * 8 + column, row 0 at the top. Seat 0 plays black and moves first.
 * A move is a square that outflanks at least one opposing disc. A player with no legal move
 * passes automatically; the game ends when neither player can move.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const ReversiMoveSchema = z.number().int().min(0).max(63);
export type ReversiMove = z.infer<typeof ReversiMoveSchema>;

export interface ReversiState {
  board: (Seat | null)[];
  next: Seat;
  lastMove: {
    seat: Seat;
    square: number;
    flipped: number[];
    /** True if the other player had no legal move, so `seat` moves again. */
    opponentPassed: boolean;
  } | null;
}

export type ReversiView = ReversiState;

const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
] as const;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/** The opposing discs that a disc placed on `square` by `seat` would flip. */
function flips(board: readonly (Seat | null)[], square: number, seat: Seat): number[] {
  if (board[square] !== null) return [];
  const row = Math.floor(square / 8);
  const col = square % 8;
  const flipped: number[] = [];
  for (const [dr, dc] of DIRECTIONS) {
    const line: number[] = [];
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === other(seat)) {
      line.push(r * 8 + c);
      r += dr;
      c += dc;
    }
    if (line.length > 0 && r >= 0 && r < 8 && c >= 0 && c < 8 && board[r * 8 + c] === seat) {
      flipped.push(...line);
    }
  }
  return flipped;
}

function legalMoves(state: ReversiState, seat: Seat): ReversiMove[] {
  return state.board.flatMap((_, square) =>
    flips(state.board, square, seat).length ? [square] : [],
  );
}

const count = (board: readonly (Seat | null)[], seat: Seat) =>
  board.filter((d) => d === seat).length;

function result(state: ReversiState): RulesResult {
  // `apply` hands the turn to whoever can move, so if `next` cannot, nobody can.
  if (legalMoves(state, state.next).length > 0) return { status: "ongoing" };
  const a = count(state.board, 0);
  const b = count(state.board, 1);
  if (a === b) return { status: "draw", detail: `${a} discs each` };
  return {
    status: "win",
    winner: a > b ? 0 : 1,
    detail: `${Math.max(a, b)} discs to ${Math.min(a, b)}`,
  };
}

export const reversi: GameModule<ReversiState, ReversiMove, ReversiView> = {
  id: "reversi",
  moveSchema: ReversiMoveSchema,

  init() {
    const board = Array<Seat | null>(64).fill(null);
    // Standard start: white on d4 and e5, black on d5 and e4 (row 0 is rank 8).
    board[27] = 0; // d5 black
    board[28] = 1; // e5 white
    board[35] = 1; // d4 white
    board[36] = 0; // e4 black
    return { board, next: 0, lastMove: null };
  },

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves,

  validate(state, square, seat) {
    if (state.board[square] !== null) return "That square is taken";
    return flips(state.board, square, seat).length > 0
      ? null
      : "A move must flip at least one of your opponent's discs";
  },

  apply(state, square, seat) {
    const flipped = flips(state.board, square, seat);
    const board = state.board.map((d, i) => (i === square || flipped.includes(i) ? seat : d));
    const opponentCanMove = legalMoves({ ...state, board }, other(seat)).length > 0;
    const selfCanMove = legalMoves({ ...state, board }, seat).length > 0;
    return {
      board,
      next: opponentCanMove || !selfCanMove ? other(seat) : seat,
      lastMove: { seat, square, flipped, opponentPassed: !opponentCanMove && selfCanMove },
    };
  },

  result,

  view: (state) => state,
};
