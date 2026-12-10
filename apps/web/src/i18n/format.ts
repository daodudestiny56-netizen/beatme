/** Formatting helpers that need the player's language. */
import type { TimeControl } from "@beatme/shared";

import type { Messages } from "./en/index.js";

/** "5 min + 3 s" in the player's language. */
export function clockLabel(m: Messages, clock: TimeControl): string {
  const whole = clock.initialMs >= 60_000 && clock.initialMs % 60_000 === 0;
  return m.common.clock(
    whole ? clock.initialMs / 60_000 : null,
    whole ? null : Math.round(clock.initialMs / 1000),
    clock.incrementMs / 1000,
  );
}

/** The game's name and tagline in the player's language. */
export const gameText = (m: Messages, id: keyof Messages["common"]["games"]) => m.common.games[id];
