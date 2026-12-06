/**
 * Ludo for two players. Free play only: it is a game of luck, so it never carries a bounty.
 * See docs/rules/ludo.md.
 *
 * Each token's position is its progress from its own start: -1 in the yard, 0-50 on the shared
 * track, 51-55 in its home column, 56 home. Seat 0 starts at track square 0, seat 1 at square 26.
 *
 * The dice are rolled by the server's seeded RNG. The state always holds the next player's roll;
 * the move is which token to move with it. Rolls with no legal move are skipped automatically.
 */
import { rollDie, seedRng, type GameModule, type RngState, type RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const TOKENS = 4;
export const TRACK = 52;
export const LAST_TRACK = 50;
export const HOME = 56;
export const START: Record<Seat, number> = { 0: 0, 1: 26 };
/** Start squares and star squares: no captures here. */
export const SAFE_SQUARES = [0, 8, 13, 21, 26, 34, 39, 47];

export const LudoMoveSchema = z
  .number()
  .int()
  .min(0)
  .max(TOKENS - 1);
export type LudoMove = z.infer<typeof LudoMoveSchema>;

export interface LudoRoll {
  seat: Seat;
  roll: number;
  /** Why this roll was not played, if it was skipped. */
  skipped: "no move" | "third six" | null;
}

export interface LudoState {
  /** The dice RNG. Secret: it would let players predict every future roll. */
  rng: RngState;
  tokens: [number[], number[]];
  next: Seat;
  /** The roll `next` must play now. */
  dice: number;
  /** Sixes rolled in a row this turn, including `dice`. */
  sixes: number;
  /** Rolls since the last move, including skipped ones, for the dice animation. */
  rolls: LudoRoll[];
  lastMove: { seat: Seat; token: LudoMove; from: number; to: number; captured: boolean } | null;
}

export type LudoView = Omit<LudoState, "rng">;

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/** The track square (0-51) a token stands on, or null in the yard, home column or home. */
export function squareOf(seat: Seat, progress: number): number | null {
  return progress >= 0 && progress <= LAST_TRACK ? (START[seat] + progress) % TRACK : null;
}

/** Where a token would go with `roll`, or null if it cannot move. */
function target(progress: number, roll: number): number | null {
  if (progress === -1) return roll === 6 ? 0 : null;
  if (progress === HOME) return null;
  return progress + roll <= HOME ? progress + roll : null;
}

function movable(tokens: readonly number[], roll: number): LudoMove[] {
  return tokens.flatMap((p, token) => (target(p, roll) === null ? [] : [token]));
}

const finished = (tokens: readonly number[]) => tokens.every((p) => p === HOME);

/**
 * Rolls for `seat` until someone has a playable roll. A third six in a row forfeits the turn;
 * a roll with no legal move passes it.
 */
function rollFor(
  rng: RngState,
  tokens: LudoState["tokens"],
  seat: Seat,
  sixesBefore: number,
): Pick<LudoState, "rng" | "next" | "dice" | "sixes" | "rolls"> {
  const rolls: LudoRoll[] = [];
  let state = rng;
  let current = seat;
  let sixes = sixesBefore;
  for (let i = 0; i < 1_000; i++) {
    let roll: number;
    [roll, state] = rollDie(state);
    if (roll === 6 && sixes === 2) {
      rolls.push({ seat: current, roll, skipped: "third six" });
    } else if (movable(tokens[current], roll).length === 0) {
      rolls.push({ seat: current, roll, skipped: "no move" });
    } else {
      rolls.push({ seat: current, roll, skipped: null });
      return { rng: state, next: current, dice: roll, sixes: roll === 6 ? sixes + 1 : 0, rolls };
    }
    current = other(current);
    sixes = 0;
  }
  throw new Error("No playable roll in 1,000 rolls");
}

function result(state: LudoState): RulesResult {
  for (const seat of [0, 1] as const) {
    if (finished(state.tokens[seat]))
      return { status: "win", winner: seat, detail: "all tokens home" };
  }
  return { status: "ongoing" };
}

export const ludo: GameModule<LudoState, LudoMove, LudoView> = {
  id: "ludo",
  moveSchema: LudoMoveSchema,

  init(seed) {
    const tokens: LudoState["tokens"] = [
      Array<number>(TOKENS).fill(-1),
      Array<number>(TOKENS).fill(-1),
    ];
    return { tokens, ...rollFor(seedRng(seed), tokens, 0, 0), lastMove: null };
  },

  toMove: (state) => (result(state).status === "ongoing" ? [state.next] : []),

  legalMoves: (state, seat) => (seat === state.next ? movable(state.tokens[seat], state.dice) : []),

  validate(state, token, seat) {
    const progress = state.tokens[seat][token]!;
    if (progress === HOME) return "That token is already home";
    if (progress === -1 && state.dice !== 6) {
      return `You need a 6 to leave the yard (you rolled ${state.dice})`;
    }
    return target(progress, state.dice) === null ? "You need an exact roll to reach home" : null;
  },

  apply(state, token, seat) {
    const from = state.tokens[seat][token]!;
    const to = target(from, state.dice)!;
    const tokens: LudoState["tokens"] = [[...state.tokens[0]], [...state.tokens[1]]];
    tokens[seat][token] = to;

    // Landing on an opponent's token sends it back to the yard, except on safe squares.
    const square = squareOf(seat, to);
    let captured = false;
    if (square !== null && !SAFE_SQUARES.includes(square)) {
      const opponent = other(seat);
      tokens[opponent] = tokens[opponent].map((p) => {
        if (squareOf(opponent, p) !== square) return p;
        captured = true;
        return -1;
      });
    }

    const lastMove = { seat, token, from, to, captured };
    if (finished(tokens[seat])) {
      return { ...state, tokens, rolls: [], lastMove };
    }
    // A six earns another roll; anything else passes the turn.
    const turn =
      state.dice === 6
        ? rollFor(state.rng, tokens, seat, state.sixes)
        : rollFor(state.rng, tokens, other(seat), 0);
    return { tokens, ...turn, lastMove };
  },

  result,

  // The RNG stays on the server: seeing it would reveal every future roll.
  view: ({ rng: _rng, ...visible }) => visible,
};
