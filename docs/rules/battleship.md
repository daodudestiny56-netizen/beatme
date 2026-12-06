# Battleship

Classic Battleship on a **10×10** grid.

Code: [`packages/games/src/battleship`](../../packages/games/src/battleship). Every rule below has a test.

## Fleet

| Ship       | Length |
| ---------- | ------ |
| Carrier    | 5      |
| Battleship | 4      |
| Cruiser    | 3      |
| Submarine  | 3      |
| Destroyer  | 2      |

## Rules

- **Placing:** both players place their whole fleet at the same time. Ships go across or down, must stay on the board and may not overlap. Ships **may touch**. The app offers "place for me".
- **Firing:** once both fleets are placed, players take turns firing **one shot** each. **Seat 0 fires first.**
- Each shot is announced as a **hit** or a **miss**. When every square of a ship is hit, it is **sunk** and revealed.
- **Sink the whole enemy fleet to win.**

## What each player sees

- Your own fleet, all the time.
- Every shot either player has fired, and whether it hit.
- Your opponent's ships **only once they are sunk**. The server never sends the rest.

## Moves sent to the server

- Place: `{ "type": "place", "ships": [5 × { "row", "col", "horizontal" }] }`, in the fleet order above.
- Fire: `{ "type": "fire", "cell": row × 10 + column }`.

## Clock

5 minutes each, plus 2 seconds per move. Placing counts against your clock.
