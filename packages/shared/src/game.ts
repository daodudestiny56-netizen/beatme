import { z } from "zod";

import { IdSchema, SeatSchema } from "./common.js";
import { GameIdSchema } from "./games.js";
import { GameOutcomeSchema } from "./outcome.js";
import { PublicUserSchema } from "./user.js";

export const ClockStateSchema = z.object({
  /** Time left for seat 0 and seat 1, measured at `serverTime`. */
  remainingMs: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
  /** Seats whose clock is running. Both run in simultaneous-move games such as RPS. */
  running: z.array(SeatSchema).max(2),
  /** Server time (epoch ms) when this was measured, so clients can count down smoothly. */
  serverTime: z.number().int(),
});
export type ClockState = z.infer<typeof ClockStateSchema>;

export const GamePlayerSchema = z.object({
  seat: SeatSchema,
  user: PublicUserSchema,
  connected: z.boolean(),
});
export type GamePlayer = z.infer<typeof GamePlayerSchema>;

/**
 * Everything one player needs to draw a game. `view` comes from the game module's
 * `view(state, seat)`, so it never contains the opponent's secrets (ships, RPS choices).
 */
export const GameSnapshotSchema = z.object({
  id: IdSchema,
  bountyId: IdSchema,
  gameId: GameIdSchema,
  status: z.enum(["waiting", "active", "finished"]),
  players: z.tuple([GamePlayerSchema, GamePlayerSchema]),
  /** The viewer's seat, or null for a spectator. */
  yourSeat: SeatSchema.nullable(),
  /** Whose move it is. Null when both move at once or the game is over. */
  turn: SeatSchema.nullable(),
  view: z.unknown(),
  moveCount: z.number().int().nonnegative(),
  clock: ClockStateSchema,
  drawOfferBy: SeatSchema.nullable(),
  outcome: GameOutcomeSchema.nullable(),
});
export type GameSnapshot = z.infer<typeof GameSnapshotSchema>;
