/**
 * Checkers, played with English draughts rules. See docs/rules/checkers.md.
 *
 * Squares are numbered 0-63 (row * 8 + column), row 0 at the top. Only dark squares, where
 * (row + column) is odd, are used. Seat 0 starts on rows 5-7 and moves up; seat 1 starts on
 * rows 0-2 and moves down. Seat 0 moves first.
 *
 * A move is the path of squares the piece visits: [from, to] for a step, or
 * [from, landing1, landing2, ...] for a capture sequence.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export interface Piece {
  seat: Seat;
  king: boolean;
}

export interface CheckersState {
  /** 64 squares; light squares are always null. */
  board: (Piece | null)[];
  next: Seat;
  /** Moves in a row with no capture and no man moved, for the 40-move rule. */
  quietMoves: number;
  /** How often each position has occurred, for threefold repetition. */
  seen: Record<string, number>;
  lastMove: { path: number[]; captured: number[] } | null;
}

export type CheckersView = Omit<CheckersState, "seen">;

const SQUARE = z.number().int().min(0).max(63);
/** At most 12 pieces can be captured in one move, so a path has at most 13 squares. */
export const CheckersMoveSchema = z.object({ path: z.array(SQUARE).min(2).max(13) });
export type CheckersMove = z.infer<typeof CheckersMoveSchema>;

/** 40 moves by each player. */
export const CHECKERS_QUIET_MOVE_LIMIT = 80;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
const rowOf = (square: number) => Math.floor(square / 8);
const colOf = (square: number) => square % 8;
const at = (row: number, col: number): number | null =>
  row >= 0 && row < 8 && col >= 0 && col < 8 ? row * 8 + col : null;

/** Seat 0 moves up the board (towards row 0), seat 1 moves down. */
const forward = (seat: Seat): number => (seat === 0 ? -1 : 1);
const crownRow = (seat: Seat): number => (seat === 0 ? 0 : 7);

function directions(piece: Piece): [number, number][] {
  const rows = piece.king ? [-1, 1] : [forward(piece.seat)];
  return rows.flatMap<[number, number]>((dr) => [
    [dr, -1],
    [dr, 1],
  ]);
}

/** A position key for repetition: the board plus who moves next. */
function positionKey(board: readonly (Piece | null)[], next: Seat): string {
  return (
    board
      .map((p) => (p === null ? "." : p.seat === 0 ? (p.king ? "B" : "b") : p.king ? "W" : "w"))
      .join("") + next
  );
}

/** Every capture sequence for the piece on `from`, each as a full path. */
function captureSequences(board: readonly (Piece | null)[], from: number): CheckersMove[] {
  const piece = board[from];
  if (!piece) return [];
  const sequences: CheckersMove[] = [];

  const extend = (square: number, path: number[], taken: Set<number>, king: boolean) => {
    let extended = false;
    for (const [dr, dc] of directions({ seat: piece.seat, king })) {
      const over = at(rowOf(square) + dr, colOf(square) + dc);
      const land = at(rowOf(square) + 2 * dr, colOf(square) + 2 * dc);
      if (over === null || land === null || taken.has(over)) continue;
      const victim = board[over];
      // Captured pieces stay on the board until the move ends, so they block landings.
      const landing = land === from ? null : board[land];
      if (!victim || victim.seat === piece.seat || landing) continue;
      extended = true;
      const nextTaken = new Set(taken).add(over);
      if (!king && rowOf(land) === crownRow(piece.seat)) {
        sequences.push({ path: [...path, land] }); // crowning ends the move
      } else {
        extend(land, [...path, land], nextTaken, king);
      }
    }
    if (!extended && path.length > 1) sequences.push({ path });
  };

  extend(from, [from], new Set(), piece.king);
  return sequences;
}

function stepMoves(board: readonly (Piece | null)[], from: number): CheckersMove[] {
  const piece = board[from];
  if (!piece) return [];
  return directions(piece).flatMap(([dr, dc]) => {
    const to = at(rowOf(from) + dr, colOf(from) + dc);
    return to !== null && board[to] === null ? [{ path: [from, to] }] : [];
  });
}

function legalMoves(state: CheckersState, seat: Seat): CheckersMove[] {
  const mine = state.board.flatMap((p, square) => (p?.seat === seat ? [square] : []));
  const captures = mine.flatMap((square) => captureSequences(state.board, square));
  return captures.length > 0 ? captures : mine.flatMap((square) => stepMoves(state.board, square));
}

/** The squares jumped over along a capture path. */
function jumped(path: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    if (Math.abs(rowOf(a) - rowOf(b)) === 2) {
      out.push(at((rowOf(a) + rowOf(b)) / 2, (colOf(a) + colOf(b)) / 2)!);
    }
  }
  return out;
}

const samePath = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((square, i) => square === b[i]);

function result(state: CheckersState): RulesResult {
  if (legalMoves(state, state.next).length === 0) {
    const noPieces = !state.board.some((p) => p?.seat === state.next);
    return {
      status: "win",
      winner: other(state.next),
      detail: noPieces ? "all pieces captured" : "no moves left",
    };
  }
  if ((state.seen[positionKey(state.board, state.next)] ?? 0) >= 3) {
    return { status: "draw", detail: "threefold repetition" };
  }
  if (state.quietMoves >= CHECKERS_QUIET_MOVE_LIMIT) {
    return { status: "draw", detail: "40 moves each without a capture or a man moving" };
  }
  return { status: "ongoing" };
}

function initialBoard(): (Piece | null)[] {
  return Array.from({ length: 64 }, (_, square) => {
    const row = rowOf(square);
    if ((row + colOf(square)) % 2 === 0) return null;
    if (row <= 2) return { seat: 1, king: false };
    if (row >= 5) return { seat: 0, king: false };
    return null;
  });
}

export const checkers: GameModule<CheckersState, CheckersMove, CheckersView> = {
  id: "checkers",
  moveSchema: CheckersMoveSchema,

  init() {
    const board = initialBoard();
    return { board, next: 0, quietMoves: 0, seen: { [positionKey(board, 0)]: 1 }, lastMove: null };
  },

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves,

  validate(state, move, seat) {
    const from = move.path[0]!;
    if (state.board[from]?.seat !== seat) return "Pick one of your own pieces";
    const legal = legalMoves(state, seat);
    if (legal.some((m) => samePath(m.path, move.path))) return null;
    const mustCapture = legal.some((m) => jumped(m.path).length > 0);
    if (mustCapture && jumped(move.path).length === 0) return "You must capture";
    if (
      legal.some(
        (m) =>
          m.path.length > move.path.length &&
          samePath(m.path.slice(0, move.path.length), move.path),
      )
    ) {
      return "Keep jumping: the capture is not finished";
    }
    return "That move is not allowed";
  },

  apply(state, move, seat) {
    const board = [...state.board];
    const from = move.path[0]!;
    const to = move.path.at(-1)!;
    const piece = board[from]!;
    const captured = jumped(move.path);
    for (const square of captured) board[square] = null;
    board[from] = null;
    board[to] = { seat, king: piece.king || rowOf(to) === crownRow(seat) };

    const next = other(seat);
    const key = positionKey(board, next);
    const reset = captured.length > 0 || !piece.king;
    return {
      board,
      next,
      quietMoves: reset ? 0 : state.quietMoves + 1,
      // A capture or a man's move can never be undone, so earlier positions cannot repeat.
      seen: reset ? { [key]: 1 } : { ...state.seen, [key]: (state.seen[key] ?? 0) + 1 },
      lastMove: { path: move.path, captured },
    };
  },

  result,

  view: ({ board, next, quietMoves, lastMove }) => ({ board, next, quietMoves, lastMove }),
};
