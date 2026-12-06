# Reversi

Standard Reversi with Othello rules on an 8×8 board.

Code: [`packages/games/src/reversi`](../../packages/games/src/reversi). Every rule below has a test.

## Rules

- Start: white on d4 and e5, black on d5 and e4. **Seat 0 plays black and moves first.**
- Place a disc so that it **outflanks** one or more of your opponent's discs in a straight line (across, down or diagonally) between the new disc and one of yours. All outflanked discs flip to your colour.
- A move must flip **at least one** disc.
- If you have no legal move, you **pass automatically** and your opponent moves again. The app shows that you passed.
- The game ends when **neither player can move** (usually a full board). **More discs wins**; equal discs is a draw.

## Moves sent to the server

A square number, `row × 8 + column` (row 0 at the top). The server returns the flipped discs and whether the opponent had to pass.

## Clock

4 minutes each, plus 2 seconds per move.
