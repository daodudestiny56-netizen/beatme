# Ayo

BeatMe's Ayo uses the **Oware Abapa** rules, the most widely played tournament form of the game known as Ayo (Ayo Olopon) in Nigeria, Oware in Ghana and Warri in the Caribbean. Local Ayo rules differ from village to village. We picked Abapa because it is written down and widely agreed, so every bounty game is judged the same way.

Code: [`packages/games/src/ayo`](../../packages/games/src/ayo). Every rule below has a test in `ayo.test.ts`.

## Board

- 2 rows of 6 pits. Each player owns the row nearest them.
- 4 seeds in every pit at the start: 48 in total.
- Seat 0 moves first. Which seat the challenger takes is stored on the bounty (`challengerSeat`).

## A turn

1. Pick one of your pits that has seeds.
2. Take all its seeds and **sow** them one by one into the following pits, **counter-clockwise** (along your row to the right, then along your opponent's row).
3. If you sow **12 or more** seeds, you go all the way round: **skip the pit you started from**.

## Capturing

- If your **last seed** lands in a pit on your **opponent's side** and that pit now holds **2 or 3** seeds, you capture them.
- Then look at the pit before it. If it is also on your opponent's side and holds 2 or 3, capture it too. Keep going backwards until a pit does not qualify or you reach the start of their row.
- You never capture on your own side.

### Grand slam

If a move would capture **every** seed on your opponent's side, it is still allowed, but **it captures nothing**.

## Feeding

- If your opponent has **no seeds**, you **must** play a move that gives them at least one.
- If no move can give them seeds, the game ends and you keep all the seeds on your side.

## Winning

- The first player to capture **25 or more** seeds (more than half) wins at once.
- If the game ends early (nobody can move, or the limit below), each player adds the seeds on their own side to their captures. More seeds wins; **24-24 is a draw**.

## Our addition for online play

- **100 moves without a capture end the game**, and each player keeps the seeds on their own side.

In face-to-face Oware, players agree to stop when the last few seeds go round in circles. Online, strangers cannot negotiate that, so we use a fixed limit, like the fifty-move rule in chess.

## Clock

3 minutes each, plus 2 seconds per move. Running out of time loses the game.

## Sources

- [Oware, Wikipedia: Abapa rules](https://en.wikipedia.org/wiki/Oware)
- To check before launch: whether Nigerian players expect a Yoruba Ayo variant instead. If they do, it becomes a second rules option, not a change to this one.
