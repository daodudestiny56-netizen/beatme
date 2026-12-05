# Chess

Standard chess (FIDE Laws of Chess), with move generation from [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause).

Code: [`packages/games/src/chess`](../../packages/games/src/chess). Every rule below has a test in `chess.test.ts`.

## Seats

Seat 0 plays **white** and moves first.

## Moves

A move is `{ from, to, promotion? }` with squares such as `"e2"`. Castling is the king's two-square move (`e1` to `g1`). En passant and promotion work as normal.

- A pawn reaching the last rank **must** name its new piece (`q`, `r`, `b` or `n`). Under-promotion is allowed.
- Every move is checked against chess.js's list of legal moves, so moving into check is impossible.

## How a game ends

| End                                                   | Result                                         |
| ----------------------------------------------------- | ---------------------------------------------- |
| Checkmate                                             | Win for the side that gave mate                |
| Stalemate                                             | Draw                                           |
| Insufficient material (for example king against king) | Draw                                           |
| The same position for the **third** time              | Draw, **automatically**                        |
| 50 moves by each side with no capture or pawn move    | Draw, **automatically**                        |
| Resign, timeout, abandon, draw by agreement           | Decided by the server, see [API.md](../API.md) |

Draws by repetition and the fifty-move rule are **automatic**, as on chess.com: nobody has to claim them. That keeps games short and avoids "you should have claimed it" arguments over a bounty.

## Clock

5 minutes each, plus 3 seconds per move.
