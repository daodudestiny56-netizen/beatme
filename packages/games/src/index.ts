import type { AnyGameModule } from "@beatme/engine";
import type { GameId } from "@beatme/shared";

import { ayo } from "./ayo/index.js";
import { battleship } from "./battleship/index.js";
import { checkers } from "./checkers/index.js";
import { chess } from "./chess/index.js";
import { connectFour } from "./connect-four/index.js";
import { dotsAndBoxes } from "./dots-and-boxes/index.js";
import { ludo } from "./ludo/index.js";
import { reversi } from "./reversi/index.js";
import { rockPaperScissors } from "./rock-paper-scissors/index.js";
import { ultimateTicTacToe } from "./ultimate-tic-tac-toe/index.js";

export { ayo, type AyoMove, type AyoState, type AyoView } from "./ayo/index.js";
export {
  FLEET,
  SIZE as BATTLESHIP_SIZE,
  battleship,
  randomPlacement,
  type BattleshipMove,
  type BattleshipState,
  type BattleshipView,
  type ShipPlacement,
} from "./battleship/index.js";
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
export {
  dotsAndBoxes,
  type DotsMove,
  type DotsState,
  type DotsView,
} from "./dots-and-boxes/index.js";
export { ludo, type LudoMove, type LudoState, type LudoView } from "./ludo/index.js";
export { reversi, type ReversiMove, type ReversiState, type ReversiView } from "./reversi/index.js";
export {
  rockPaperScissors,
  type RpsChoice,
  type RpsState,
  type RpsView,
} from "./rock-paper-scissors/index.js";
export {
  ultimateTicTacToe,
  type UltimateMove,
  type UltimateState,
  type UltimateView,
} from "./ultimate-tic-tac-toe/index.js";

/** Every game module, by id, in catalog order. The type makes the compiler insist on all 10. */
export const GAME_MODULES: Readonly<Record<GameId, AnyGameModule>> = {
  chess,
  checkers,
  ayo,
  "connect-four": connectFour,
  "ultimate-tic-tac-toe": ultimateTicTacToe,
  "dots-and-boxes": dotsAndBoxes,
  reversi,
  "rock-paper-scissors": rockPaperScissors,
  battleship,
  ludo,
};

export const getGameModule = (id: GameId): AnyGameModule => GAME_MODULES[id];
