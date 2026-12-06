# Connect Four

The standard game on a **7-column, 6-row** board.

Code: [`packages/games/src/connect-four`](../../packages/games/src/connect-four). Every rule below has a test in `connect-four.test.ts`.

## Rules

- **Seat 0 moves first.** Players take turns.
- A move is a **column** (0-6, left to right). The disc falls to the lowest empty cell in that column.
- A full column cannot be played.
- The first player to line up **four or more** of their discs in a row, column or diagonal **wins**.
- If the board fills with no four in a row, the game is a **draw**.

## Moves sent to the server

A move is just the column number, for example `3`. The server returns `winLine`, the winning cells, so the board can highlight them.

## Clock

2 minutes each, plus 2 seconds per move.
