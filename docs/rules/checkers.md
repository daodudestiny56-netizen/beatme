# Checkers

BeatMe's Checkers uses **English draughts** rules (also called American checkers), the 8×8 game with short-moving kings.

Code: [`packages/games/src/checkers`](../../packages/games/src/checkers). Every rule below has a test in `checkers.test.ts`.

## Board

- 8×8 board. Pieces stand on the dark squares only.
- 12 men each, on the three rows nearest each player.
- **Seat 0 (dark) moves first.** Which seat the challenger takes is stored on the bounty.

## Moving

- A **man** moves one square diagonally **forward**.
- A **king** moves one square diagonally in **any** direction. Kings do not fly across the board.

## Capturing

- Jump diagonally over an opponent's piece onto the empty square just beyond it. The jumped piece is removed.
- **Captures are compulsory.** If any capture is possible, you must capture.
- After a jump, if the same piece can jump again, it **must keep jumping** until no jump is left. A move is the whole sequence.
- If several captures are possible, you may choose any of them. You do not have to take the most pieces.
- Men capture forward only; kings capture in any direction.
- A piece cannot jump the same piece twice in one move, and jumped pieces stay on the board until the move ends.

## Crowning

- A man that reaches the far row becomes a **king**.
- Crowning **ends the move**, even if the new king could jump again.

## How a game ends

| End                                                                     | Result                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------- |
| A player has no pieces left                                             | That player loses                              |
| A player has pieces but no legal move (all blocked)                     | That player loses                              |
| The same position (with the same player to move) for the **third** time | Draw                                           |
| **40 moves each** with no capture and no man moving                     | Draw                                           |
| Resign, timeout, abandon, draw by agreement                             | Decided by the server, see [API.md](../API.md) |

Both draw rules are applied automatically. They stop endless king shuffles in bounty games.

## Moves sent to the server

A move is the list of squares the piece visits, numbered 0-63 (row × 8 + column, row 0 at the top): `{ "path": [from, to] }` for a step, or `{ "path": [from, landing1, landing2] }` for a double jump.

## Clock

5 minutes each, plus 3 seconds per move.

## Sources

- [English draughts, Wikipedia](https://en.wikipedia.org/wiki/English_draughts)
- To check before launch: whether Nigerian players expect international (10×10) draughts. If they do, it becomes a separate game.
