import type { GameId } from "@beatme/shared";
import type { ReactNode } from "react";

import {
  AyoBoard,
  BattleshipBoard,
  ConnectFourBoard,
  DotsBoard,
  DraughtsBoard,
  LudoBoard,
  ReversiBoard,
  RpsBoard,
  UltimateBoard,
  type BoardProps,
} from "./boards.js";
import { ChessBoard } from "./ChessBoard.js";

/** The board component for each game. */
export const BOARDS: Record<GameId, (props: BoardProps) => ReactNode> = {
  chess: ChessBoard,
  checkers: DraughtsBoard,
  ayo: AyoBoard,
  "connect-four": ConnectFourBoard,
  "ultimate-tic-tac-toe": UltimateBoard,
  "dots-and-boxes": DotsBoard,
  reversi: ReversiBoard,
  "rock-paper-scissors": RpsBoard,
  battleship: BattleshipBoard,
  ludo: LudoBoard,
};
