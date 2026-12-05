import type { AnyGameModule } from "@beatme/engine";
import type { GameId } from "@beatme/shared";

import { ayo } from "./ayo/index.js";
import { chess } from "./chess/index.js";

export { ayo, type AyoMove, type AyoState, type AyoView } from "./ayo/index.js";
export { chess, type ChessMove, type ChessState, type ChessView } from "./chess/index.js";

/** Every implemented game module, by id. Games are added here as they are built. */
export const GAME_MODULES: Partial<Record<GameId, AnyGameModule>> = {
  chess,
  ayo,
};

export function getGameModule(id: GameId): AnyGameModule {
  const module = GAME_MODULES[id];
  if (!module) throw new Error(`Game "${id}" is not implemented yet`);
  return module;
}
