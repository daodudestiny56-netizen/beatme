# Ludo

Two-player Ludo. **Free play only**: Ludo is mostly luck, so it never carries a bounty (see PRD section 3).

Code: [`packages/games/src/ludo`](../../packages/games/src/ludo). Every rule below has a test.

## Board

- A 52-square shared track. Each player has **4 tokens**, a yard and a 6-square home column ending at home.
- The two players start on opposite sides of the board (track squares 0 and 26). **Seat 0 starts.**

## Rules

- The **server rolls the dice** from a secret seed. Nobody, including the players, can predict a roll.
- You need a **6** to bring a token out of the yard onto your start square.
- Move one token by the number rolled. Tokens go once round the track, then up your home column.
- You must reach home with an **exact** roll.
- Land on an opponent's token and it goes **back to their yard**, unless it is on a **safe square** (the four start squares and the four star squares).
- Rolling a **6** gives you **another roll**. A **third 6** in a row forfeits your turn.
- If a roll has no legal move, it is **skipped automatically**.
- **First to bring all 4 tokens home wins.**

## Moves sent to the server

The token to move, `0`-`3`. The state shows the roll you must play and every roll since the last move, including skipped ones.

## Clock

5 minutes each, plus 3 seconds per move.
