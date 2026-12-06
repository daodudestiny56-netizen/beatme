import type { AnyGameModule } from "@beatme/engine";
import type { GameId } from "@beatme/shared";

import { ayo } from "./ayo/index.js";
import { checkers } from "./checkers/index.js";
import { chess } from "./chess/index.js";
import { connectFour } from "./connect-four/index.js";
export {
  dotsAndBoxes,
  type DotsMove,
  type DotsState,
  type DotsView,
} from "./dots-and-boxes/index.js";
export { reversi, type ReversiMove, type ReversiState, type ReversiView } from "./reversi/index.js";
export {
  ultimateTicTacToe,
  type UltimateMove,
  type UltimateState,
  type UltimateView,
} from "./ultimate-tic-tac-toe/index.js";
import { dotsAndBoxes } from "./dots-and-boxes/index.js";
import { reversi } from "./reversi/index.js";
import { ultimateTicTacToe } from "./ultimate-tic-tac-toe/index.js";

export { ayo, type AyoMove, type AyoState, type AyoView } from "./ayo/index.js";
export {
  checkers,
  type CheckersMove,
  type CheckersState,
  type CheckersView,
} from "./checkers/index.js";
export { chess, type ChessMove, type ChessState, type ChessView } from "./chess/index.js";
export {
  connectFour,
  type ConnectFourMove,
  type ConnectFourState,
  type ConnectFourView,
} from "./connect-four/index.js";

/** Every implemented game module, by id. Games are added here as they are built. */
export const GAME_MODULES: Partial<Record<GameId, AnyGameModule>> = {
  chess,
  checkers,
  ayo,
  "connect-four": connectFour,
  "ultimate-tic-tac-toe": ultimateTicTacToe,
  "dots-and-boxes": dotsAndBoxes,
  reversi,
};

export function getGameModule(id: GameId): AnyGameModule {
  const module = GAME_MODULES[id];
  if (!module) throw new Error(`Game "${id}" is not implemented yet`);
  return module;
}
