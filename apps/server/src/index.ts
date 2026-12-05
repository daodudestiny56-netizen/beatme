import { GAME_MODULES } from "@beatme/games";
import { APP_NAME } from "@beatme/shared";

// Placeholder until Session 12 adds the Fastify server.
export function describeServer(): string {
  return `${APP_NAME} server (games: ${Object.keys(GAME_MODULES).join(", ")})`;
}

if (import.meta.main) {
  console.log(describeServer());
}
