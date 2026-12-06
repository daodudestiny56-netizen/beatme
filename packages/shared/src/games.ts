import { z } from "zod";

import { GAME_IDS } from "./catalog.js";

export * from "./catalog.js";

export const GameIdSchema = z.enum(GAME_IDS);
