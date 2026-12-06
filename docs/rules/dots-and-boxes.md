# Dots and Boxes

A 5×5 grid of dots, which makes **16 boxes**.

Code: [`packages/games/src/dots-and-boxes`](../../packages/games/src/dots-and-boxes). Every rule below has a test.

## Rules

- **Seat 0 moves first.** On your turn, draw one line between two neighbouring dots.
- If your line **closes a box** (its fourth side), you score that box and **move again**. One line can close two boxes.
- If your line closes nothing, the turn passes.
- When all 40 lines are drawn, the player with **more boxes wins**. **8-8 is a draw.**

## Moves sent to the server

A move is a line number, 0-39:

- Horizontal lines: `row × 4 + column`, rows 0-4 of dots, columns 0-3 (lines 0-19).
- Vertical lines: `20 + row × 5 + column`, rows 0-3 of boxes, columns 0-4 of dots (lines 20-39).

## Clock

3 minutes each, plus 2 seconds per move.
