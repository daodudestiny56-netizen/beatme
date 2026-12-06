/**
 * Dots and Boxes on a 5x5 grid of dots (4x4 = 16 boxes). See docs/rules/dots-and-boxes.md.
 *
 * Lines are numbered 0-39:
 *   horizontal line at dot row r (0-4), column c (0-3): r * 4 + c          (0-19)
 *   vertical line at box row r (0-3), dot column c (0-4): 20 + r * 5 + c   (20-39)
 * Boxes are numbered row * 4 + column (0-15). A move is a line number.
 * Closing a box scores it and the same player moves again. Seat 0 moves first.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const BOX_ROWS = 4;
export const BOX_COLS = 4;
const H_LINES = (BOX_ROWS + 1) * BOX_COLS; // 20
const V_LINES = BOX_ROWS * (BOX_COLS + 1); // 20
export const LINE_COUNT = H_LINES + V_LINES; // 40
export const BOX_COUNT = BOX_ROWS * BOX_COLS; // 16

export const DotsMoveSchema = z
  .number()
  .int()
  .min(0)
  .max(LINE_COUNT - 1);
export type DotsMove = z.infer<typeof DotsMoveSchema>;

export interface DotsState {
  /** Who drew each line, or null if it is not drawn yet. */
  lines: (Seat | null)[];
  /** Who closed each box, or null. */
  boxes: (Seat | null)[];
  scores: [number, number];
  next: Seat;
  lastMove: { seat: Seat; line: number; closed: number[] } | null;
}

export type DotsView = DotsState;

export const hLine = (row: number, col: number) => row * BOX_COLS + col;
export const vLine = (row: number, col: number) => H_LINES + row * (BOX_COLS + 1) + col;

/** The four lines around a box: top, bottom, left, right. */
export function boxLines(box: number): [number, number, number, number] {
  const row = Math.floor(box / BOX_COLS);
  const col = box % BOX_COLS;
  return [hLine(row, col), hLine(row + 1, col), vLine(row, col), vLine(row, col + 1)];
}

/** The one or two boxes a line borders. */
function boxesOf(line: number): number[] {
  if (line < H_LINES) {
    const row = Math.floor(line / BOX_COLS);
    const col = line % BOX_COLS;
    return [row - 1, row].filter((r) => r >= 0 && r < BOX_ROWS).map((r) => r * BOX_COLS + col);
  }
  const index = line - H_LINES;
  const row = Math.floor(index / (BOX_COLS + 1));
  const col = index % (BOX_COLS + 1);
  return [col - 1, col].filter((c) => c >= 0 && c < BOX_COLS).map((c) => row * BOX_COLS + c);
}

function result(state: DotsState): RulesResult {
  if (state.lines.some((l) => l === null)) return { status: "ongoing" };
  const [a, b] = state.scores;
  if (a === b) return { status: "draw", detail: `${a} boxes each` };
  return {
    status: "win",
    winner: a > b ? 0 : 1,
    detail: `${Math.max(a, b)} boxes to ${Math.min(a, b)}`,
  };
}

export const dotsAndBoxes: GameModule<DotsState, DotsMove, DotsView> = {
  id: "dots-and-boxes",
  moveSchema: DotsMoveSchema,

  init: () => ({
    lines: Array<Seat | null>(LINE_COUNT).fill(null),
    boxes: Array<Seat | null>(BOX_COUNT).fill(null),
    scores: [0, 0],
    next: 0,
    lastMove: null,
  }),

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves: (state) => state.lines.flatMap((l, line) => (l === null ? [line] : [])),

  validate: (state, line) => (state.lines[line] === null ? null : "That line is already drawn"),

  apply(state, line, seat) {
    const lines = state.lines.map((l, i) => (i === line ? seat : l));
    const closed = boxesOf(line).filter((box) => boxLines(box).every((l) => lines[l] !== null));
    const boxes = state.boxes.map((b, i) => (closed.includes(i) ? seat : b));
    const scores: [number, number] = [...state.scores];
    scores[seat] += closed.length;
    return {
      lines,
      boxes,
      scores,
      // Closing a box earns another move.
      next: closed.length > 0 ? seat : seat === 0 ? 1 : 0,
      lastMove: { seat, line, closed },
    };
  },

  result,

  view: (state) => state,
};
