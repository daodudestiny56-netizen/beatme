/** Unsigned events for each step of a game. Sign with nostr-tools' `finalizeEvent`. */
import type { EventTemplate } from "nostr-tools/core";

import {
  APP_TAG,
  GAME_KIND,
  PRESENCE_KIND,
  type Challenge,
  type GameEvent,
  type Presence,
} from "./events.js";

const now = () => Math.floor(Date.now() / 1000);

export function challengeEvent(
  terms: Omit<Challenge, "type" | "v">,
  opponent: string,
): EventTemplate {
  return {
    kind: GAME_KIND,
    created_at: now(),
    tags: [[...APP_TAG], ["p", opponent]],
    content: JSON.stringify({ type: "challenge", v: 1, ...terms } satisfies Challenge),
  };
}

/** Any later step of the game `gameId` (the challenge's event id). */
export function gameEvent(gameId: string, body: GameEvent, to?: string): EventTemplate {
  return {
    kind: GAME_KIND,
    created_at: now(),
    tags: [[...APP_TAG], ["e", gameId], ...(to ? [["p", to]] : [])],
    content: JSON.stringify(body),
  };
}

/** "I'm here", in a ~5 km area (`cell`), plus the wider cells it sits in for coarser search. */
export function presenceEvent(
  presence: Omit<Presence, "type">,
  cell: string | null,
): EventTemplate {
  const cells = cell ? [cell, cell.slice(0, 4), cell.slice(0, 3)].map((g) => ["g", g]) : [];
  return {
    kind: PRESENCE_KIND,
    created_at: now(),
    tags: [[...APP_TAG], ...cells],
    content: JSON.stringify({ type: "presence", ...presence } satisfies Presence),
  };
}
