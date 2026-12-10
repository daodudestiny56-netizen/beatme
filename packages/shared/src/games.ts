import { z } from "zod";

import { GAME_IDS, isClockAllowed } from "./catalog.js";

export * from "./catalog.js";

export const GameIdSchema = z.enum(GAME_IDS);

export const TimeControlSchema = z
  .object({
    initialMs: z.number().int(),
    incrementMs: z.number().int(),
  })
  .refine(isClockAllowed, {
    message: "Clock must be 30 seconds to 30 minutes, plus 0 to 30 seconds a move",
  });
