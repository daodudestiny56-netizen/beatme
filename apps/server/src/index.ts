import { GAMES_PACKAGE } from "@beatme/games";
import { APP_NAME } from "@beatme/shared";

// Placeholder until Session 12 adds the Fastify server.
export function describeServer(): string {
  return `${APP_NAME} server (loaded: ${GAMES_PACKAGE})`;
}

if (import.meta.main) {
  console.log(describeServer());
}
