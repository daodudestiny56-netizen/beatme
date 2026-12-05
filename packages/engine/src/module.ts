import type { GameId, Seat } from "@beatme/shared";
import type { z } from "zod";

/** What the rules alone say about a position. Resign, timeout and abandon are the server's job. */
export type RulesResult =
  | { status: "ongoing" }
  | { status: "win"; winner: Seat; detail?: string }
  | { status: "draw"; detail?: string };

/**
 * The contract every BeatMe game implements. Modules are pure: every function returns new
 * values and never mutates its inputs, and state must survive JSON.stringify/parse unchanged,
 * because the server stores it in Postgres between moves.
 *
 * S is the full game state (server only), M a move, V what one player is allowed to see.
 */
export interface GameModule<S, M, V = unknown> {
  id: GameId;

  /** Parses an untrusted move from a client. Shape only; legality is `validate`'s job. */
  moveSchema: z.ZodType<M>;

  /** The starting position. `seed` makes any randomness (dice, shuffles) reproducible. */
  init(seed: string): S;

  /**
   * The seats expected to move now: one seat in turn-based games, both in simultaneous games
   * such as RPS, none once the game is over. The server runs the clocks of these seats.
   */
  toMove(state: S): Seat[];

  /** Legal moves for `seat`. May be a representative subset when the full set is huge. */
  legalMoves(state: S, seat: Seat): M[];

  /** Returns why the move is illegal, or null if it is legal. */
  validate(state: S, move: M, seat: Seat): string | null;

  /** Applies a move that `validate` accepted. */
  apply(state: S, move: M, seat: Seat): S;

  result(state: S): RulesResult;

  /** What `seat` may see (null for a spectator). Must hide the opponent's secrets. */
  view(state: S, seat: Seat | null): V;
}

/** A module with its type parameters erased, for registries and the server. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameModule = GameModule<any, any, any>;
