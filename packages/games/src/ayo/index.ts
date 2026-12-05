/**
 * Ayo, played with the Oware Abapa rules. See docs/rules/ayo.md for the exact rules and sources.
 *
 * The 12 pits are numbered 0-11 counter-clockwise: seat 0 owns 0-5, seat 1 owns 6-11. Seeds are
 * sown towards higher numbers. A move names a pit on the player's own side, 0-5 from their left.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

const PITS = 12;
const SEEDS_PER_PIT = 4;
const TOTAL_SEEDS = PITS * SEEDS_PER_PIT;
const WINNING_SCORE = TOTAL_SEEDS / 2 + 1; // 25
/** Our online addition: this many moves in a row without a capture ends the game. */
export const AYO_MOVES_WITHOUT_CAPTURE_LIMIT = 100;

export const AyoMoveSchema = z.number().int().min(0).max(5);
export type AyoMove = z.infer<typeof AyoMoveSchema>;

export interface AyoState {
  /** Seeds in each of the 12 pits. */
  pits: number[];
  /** Seeds captured by seat 0 and seat 1. */
  captured: [number, number];
  next: Seat;
  /** Moves since the last capture. */
  sinceCapture: number;
  lastMove: { seat: Seat; pit: AyoMove; capturedPits: number[]; grandSlam: boolean } | null;
}

/** No hidden information in Ayo: both players see everything. */
export type AyoView = AyoState;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
const rowOf = (seat: Seat): number[] => Array.from({ length: 6 }, (_, i) => seat * 6 + i);
const ownerOf = (pit: number): Seat => (pit < 6 ? 0 : 1);
const seedsIn = (pits: readonly number[], seat: Seat): number =>
  rowOf(seat).reduce((sum, pit) => sum + (pits[pit] ?? 0), 0);

/** Sows the seeds from `start` one per pit, skipping `start` itself on laps of 12 or more. */
function sow(pits: readonly number[], start: number): { pits: number[]; last: number } {
  const next = [...pits];
  let seeds = next[start] ?? 0;
  next[start] = 0;
  let pit = start;
  while (seeds > 0) {
    pit = (pit + 1) % PITS;
    if (pit === start) continue;
    next[pit] = (next[pit] ?? 0) + 1;
    seeds--;
  }
  return { pits: next, last: pit };
}

interface Outcome {
  pits: number[];
  capturedPits: number[];
  capturedSeeds: number;
  grandSlam: boolean;
}

/** What a move does: sow, then capture backwards from the last pit while it holds 2 or 3. */
function play(state: AyoState, seat: Seat, move: AyoMove): Outcome {
  const { pits, last } = sow(state.pits, seat * 6 + move);
  const opponent = other(seat);
  const capturedPits: number[] = [];
  for (let pit = last; ownerOf(pit) === opponent && [2, 3].includes(pits[pit] ?? 0); pit--) {
    capturedPits.push(pit);
    if (pit % 6 === 0) break; // reached the start of the opponent's row
  }
  const capturedSeeds = capturedPits.reduce((sum, pit) => sum + (pits[pit] ?? 0), 0);
  // Grand slam: a move that would capture every seed on the opponent's side captures nothing.
  if (capturedSeeds > 0 && capturedSeeds === seedsIn(pits, opponent)) {
    return { pits, capturedPits: [], capturedSeeds: 0, grandSlam: true };
  }
  for (const pit of capturedPits) pits[pit] = 0;
  return { pits, capturedPits, capturedSeeds, grandSlam: false };
}

/** Moves `seat` could make now, applying the rule that an empty opponent must be fed. */
function legalMoves(state: AyoState, seat: Seat): AyoMove[] {
  const moves = rowOf(seat)
    .map((pit, index) => ({ pit, index }))
    .filter(({ pit }) => (state.pits[pit] ?? 0) > 0)
    .map(({ index }) => index);
  if (seedsIn(state.pits, other(seat)) > 0) return moves;
  return moves.filter((move) => seedsIn(play(state, seat, move).pits, other(seat)) > 0);
}

/** Final scores when the game stops early: each player keeps the seeds on their own side. */
function finalScores(state: AyoState): [number, number] {
  return [state.captured[0] + seedsIn(state.pits, 0), state.captured[1] + seedsIn(state.pits, 1)];
}

function byScore([a, b]: [number, number], detail: string): RulesResult {
  if (a === b) return { status: "draw", detail };
  return { status: "win", winner: a > b ? 0 : 1, detail };
}

function result(state: AyoState): RulesResult {
  const [a, b] = state.captured;
  if (a >= WINNING_SCORE) return { status: "win", winner: 0, detail: "captured more than half" };
  if (b >= WINNING_SCORE) return { status: "win", winner: 1, detail: "captured more than half" };
  if (legalMoves(state, state.next).length === 0) {
    return byScore(finalScores(state), "no move left, remaining seeds counted");
  }
  if (state.sinceCapture >= AYO_MOVES_WITHOUT_CAPTURE_LIMIT) {
    return byScore(
      finalScores(state),
      `${AYO_MOVES_WITHOUT_CAPTURE_LIMIT} moves without a capture`,
    );
  }
  return { status: "ongoing" };
}

export const ayo: GameModule<AyoState, AyoMove, AyoView> = {
  id: "ayo",
  moveSchema: AyoMoveSchema,

  init: () => ({
    pits: Array<number>(PITS).fill(SEEDS_PER_PIT),
    captured: [0, 0],
    next: 0,
    sinceCapture: 0,
    lastMove: null,
  }),

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves,

  validate(state, move, seat) {
    if ((state.pits[seat * 6 + move] ?? 0) === 0) return "That pit is empty";
    if (!legalMoves(state, seat).includes(move)) {
      return "Your opponent has no seeds: you must play a pit that gives them some";
    }
    return null;
  },

  apply(state, move, seat) {
    const { pits, capturedPits, capturedSeeds, grandSlam } = play(state, seat, move);
    const captured: [number, number] = [...state.captured];
    captured[seat] += capturedSeeds;
    return {
      pits,
      captured,
      next: other(seat),
      sinceCapture: capturedSeeds > 0 ? 0 : state.sinceCapture + 1,
      lastMove: { seat, pit: move, capturedPits, grandSlam },
    };
  },

  result,

  view: (state) => state,
};
