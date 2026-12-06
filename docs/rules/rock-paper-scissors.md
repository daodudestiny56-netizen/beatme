# Rock-Paper-Scissors

Best of five: the first player to win **3 rounds** wins the match.

Code: [`packages/games/src/rock-paper-scissors`](../../packages/games/src/rock-paper-scissors). Every rule below has a test.

## Rules

- Each round, both players choose **rock**, **paper** or **scissors** at the same time.
- Your choice is **secret**: the server never sends it to your opponent (or to spectators) until both of you have chosen. Then the round is revealed.
- Rock beats scissors, scissors beats paper, paper beats rock. The same choice is a **tie**, and the round is replayed.
- First to **3 round wins** takes the match.
- A match never runs past **15 rounds**. If it gets there, the player with more round wins takes it; equal is a draw.

## Moves sent to the server

`"rock"`, `"paper"` or `"scissors"`.

## Clock

60 seconds each, plus 5 seconds per round. Both clocks run until each player has chosen.
