# Ultimate Tic-Tac-Toe

Nine small tic-tac-toe boards arranged in a big 3×3 grid.

Code: [`packages/games/src/ultimate-tic-tac-toe`](../../packages/games/src/ultimate-tic-tac-toe). Every rule below has a test.

## Rules

- **Seat 0 moves first** and may play any of the 81 squares.
- The **cell** you play decides the **board** your opponent must play on next. Play the top-right cell of any small board, and your opponent must play on the top-right small board.
- If that board is already **won or full**, your opponent may play on **any open board**.
- Three in a row on a small board **wins that board**. A full small board with no line is **drawn** and belongs to nobody.
- Won or drawn boards are closed: nobody can play on them again.
- **Three won boards in a row** (row, column or diagonal of the big grid) **wins the game**.
- If every board is closed and nobody has three in a row, the game is a **draw**.

## Moves sent to the server

`{ "board": 0-8, "cell": 0-8 }`, both counted left to right, top to bottom. The server returns `forced`, the board the next player must use (or `null` for any).

## Clock

3 minutes each, plus 2 seconds per move.
