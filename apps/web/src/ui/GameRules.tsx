import type { GameId } from "@beatme/shared";
import { useLayoutEffect, useRef } from "react";
import { useMessages } from "../i18n/I18n.js";
import { Button } from "./Button.js";

const instructions: Record<GameId, string> = {
  ayo: "Choose a pit on your side and sow its seeds counterclockwise, one per pit. End on the opponent’s side with two or three seeds in the last pit to capture them. Feed your opponent if their row is empty and a feeding move is possible. Capture 25 seeds to win.",
  chess: "Move one piece each turn. Pawns advance and capture diagonally. Bishops move diagonally, rooks along ranks or files, queens in either direction, and knights in an L. Keep your king safe and checkmate the opposing king to win.",
  checkers: "Move a piece diagonally forward. Jump an opposing piece to capture it. Captures are compulsory, and you must finish a chain of jumps. Reach the far row to crown a king. Win by leaving your opponent without a legal move.",
  "connect-four": "Choose a column to drop your disc into its lowest empty space. Connect four of your discs horizontally, vertically or diagonally before your opponent does.",
  "ultimate-tic-tac-toe": "Make three in a row to claim a small board. Your square sends your opponent to the corresponding small board. If that board is closed, they may choose any open board. Claim three small boards in a row to win.",
  "dots-and-boxes": "Draw one edge between adjacent dots. Completing the fourth side claims the box and gives you another turn. When every box is claimed, the player with more boxes wins.",
  reversi: "Place a disc so a line of opposing discs lies between it and another disc of yours. Flip every line you enclose. A player with no legal move passes. When neither can move, the player with more discs wins.",
  battleship: "Place five ships horizontally or vertically without overlap. Take turns firing at one square on the opposing grid. Hit every square of a ship to sink it. Sink the whole fleet to win.",
  "rock-paper-scissors": "Choose secretly each round. Rock beats scissors, scissors beat paper, and paper beats rock. A tie gives neither player a point. First to three points wins. After 15 rounds, the higher score wins.",
  ludo: "Roll a six to bring a token out. Move one token by the roll. Landing on an opponent sends their token back unless the square is safe. Bring all four tokens home with exact rolls to win.",
};

export function GameRules({ game }: { game: GameId }) {
  const m = useMessages();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="game-rules-heading" className="surface fixed inset-0 m-auto w-[min(90vw,24rem)] rounded-xl p-6 text-ink-50 backdrop:bg-black/70">
      <h2 id="game-rules-heading" className="font-display text-2xl">{m.common.games[game].name}</h2>
      <p className="mt-2 font-semibold text-mint">{m.common.games[game].tagline}</p>
      <p lang="en" className="my-4 text-sm leading-relaxed">{instructions[game]}</p>
      <Button onClick={() => dialog.current?.close()}>{m.shell.ageGate.continue}</Button>
    </dialog>
  );
}
