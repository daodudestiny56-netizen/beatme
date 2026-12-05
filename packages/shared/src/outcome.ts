import { z } from "zod";

import { SeatSchema } from "./common.js";

/**
 * How a game ended.
 * - `win`: someone won. `abandon` and `timeout` are losses for the player who left or ran out of time.
 * - `draw`: by the game's rules or by agreement.
 * - `void`: the game does not count (cheating flag, report, server fault, or a no-show before the
 *   first move). Any bounty is released.
 */
export const GameOutcomeSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("win"),
    winner: SeatSchema,
    reason: z.enum(["rules", "resign", "timeout", "abandon"]),
    /** Game-specific detail for the result screen, for example "checkmate". */
    detail: z.string().max(64).optional(),
  }),
  z.object({
    kind: z.literal("draw"),
    reason: z.enum(["rules", "agreement"]),
    detail: z.string().max(64).optional(),
  }),
  z.object({
    kind: z.literal("void"),
    reason: z.enum(["flagged", "reported", "server_error", "no_show"]),
  }),
]);
export type GameOutcome = z.infer<typeof GameOutcomeSchema>;
