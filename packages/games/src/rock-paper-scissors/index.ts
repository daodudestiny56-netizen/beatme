/**
 * Rock-Paper-Scissors, first to 3 round wins. See docs/rules/rock-paper-scissors.md.
 *
 * Both players choose at the same time. A choice stays secret until both have chosen; then the
 * round is revealed and scored. Tied rounds are replayed, up to ROUND_LIMIT rounds in total.
 */
import type { GameModule, RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const CHOICES = ["rock", "paper", "scissors"] as const;
export const RpsMoveSchema = z.enum(CHOICES);
export type RpsChoice = z.infer<typeof RpsMoveSchema>;

export const WINS_NEEDED = 3;
/** Ties are replayed, but a match never runs longer than this many rounds. */
export const ROUND_LIMIT = 15;

export interface RpsRound {
  choices: [RpsChoice, RpsChoice];
  winner: Seat | null;
}

export interface RpsState {
  /** This round's secret choices. Never sent to the other player. */
  pending: [RpsChoice | null, RpsChoice | null];
  rounds: RpsRound[];
  score: [number, number];
}

export interface RpsView {
  /** The viewer's own choice this round, if made. Null for spectators. */
  yourChoice: RpsChoice | null;
  /** Whether the opponent (or, for spectators, each player) has chosen this round. */
  chosen: [boolean, boolean];
  rounds: RpsRound[];
  score: [number, number];
}

const BEATS: Record<RpsChoice, RpsChoice> = { rock: "scissors", paper: "rock", scissors: "paper" };

function roundWinner(a: RpsChoice, b: RpsChoice): Seat | null {
  if (a === b) return null;
  return BEATS[a] === b ? 0 : 1;
}

function result({ score, rounds }: RpsState): RulesResult {
  const [a, b] = score;
  const detail = `${Math.max(a, b)}-${Math.min(a, b)}`;
  if (a >= WINS_NEEDED) return { status: "win", winner: 0, detail };
  if (b >= WINS_NEEDED) return { status: "win", winner: 1, detail };
  if (rounds.length >= ROUND_LIMIT) {
    if (a === b) return { status: "draw", detail: `${ROUND_LIMIT} rounds, ${a}-${b}` };
    return { status: "win", winner: a > b ? 0 : 1, detail: `${ROUND_LIMIT} rounds, ${detail}` };
  }
  return { status: "ongoing" };
}

export const rockPaperScissors: GameModule<RpsState, RpsChoice, RpsView> = {
  id: "rock-paper-scissors",
  moveSchema: RpsMoveSchema,

  init: () => ({ pending: [null, null], rounds: [], score: [0, 0] }),

  // Both clocks run until each player has chosen.
  toMove: (state) =>
    result(state).status === "ongoing"
      ? ([0, 1] as const).filter((seat) => state.pending[seat] === null)
      : [],

  legalMoves: (state, seat) => (state.pending[seat] === null ? [...CHOICES] : []),

  validate: (state, _choice, seat) =>
    state.pending[seat] === null ? null : "You have already chosen this round",

  apply(state, choice, seat) {
    const pending: RpsState["pending"] = [...state.pending];
    pending[seat] = choice;
    const [a, b] = pending;
    if (a === null || b === null) return { ...state, pending };

    const winner = roundWinner(a, b);
    const score: [number, number] = [...state.score];
    if (winner !== null) score[winner] += 1;
    return { pending: [null, null], rounds: [...state.rounds, { choices: [a, b], winner }], score };
  },

  result,

  view: (state, seat) => ({
    yourChoice: seat === null ? null : state.pending[seat],
    chosen: [state.pending[0] !== null, state.pending[1] !== null],
    rounds: state.rounds,
    score: state.score,
  }),
};
