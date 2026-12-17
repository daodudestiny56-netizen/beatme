# Phone mode: BeatMe with no server

Every phone runs its own Fiber node. Players find each other nearby over Nostr, play over Nostr,
and lock bounties phone to phone with a Fiber hold invoice. The only thing BeatMe runs is a
tiny stateless referee that fits in a free tier.

## Who does what

| Part                 | Runs on                         | Job                                                                                   |
| -------------------- | ------------------------------- | ------------------------------------------------------------------------------------- |
| Fiber node           | each phone's browser (fiber-js) | holds the player's CKB, pays and receives bounties                                    |
| `thrall`             | Nervos' public testnet node     | the hub every phone opens a channel to; routes payments (trampoline)                  |
| Presence, challenges | public Nostr relays             | "I'm here, ~5 km area", challenge, accept, invoice                                    |
| Moves                | public Nostr relays             | every move is an event signed by the player who made it, chained to the previous move |
| Rules                | each phone (`@beatme/engine`)   | both phones replay the same signed moves with the same game modules                   |
| Referee              | a free serverless function      | gives each game a payment hash; reveals the preimage only for a provable opponent win |
| Web app              | a free static host              | the PWA, served cross-origin isolated (fiber-js needs SharedArrayBuffer)              |

## A bounty, step by step

1. **Challenge.** Kunle (challenger) signs a `challenge` event: game, clock, bounty, seats,
   addressed to Ama. Its event id is the game id.
2. **Accept.** Ama signs `accept`, referencing the challenge.
3. **Hash.** Ama's phone asks the referee for the game's payment hash. The referee computes
   `preimage = HMAC(secret, gameId)` and returns only `sha256(preimage)`. It stores nothing.
4. **Invoice.** Ama's node creates a **hold invoice** for that hash and posts it (`invoice`).
5. **Lock.** Kunle's node pays it through `thrall`. Ama's node now holds the payment
   (`Received`) but cannot settle it: nobody but the referee knows the preimage. Ama posts
   `locked`; both clocks start.
6. **Play.** Each move is a signed `move` event naming the previous event, so the move list is a
   hash chain neither player can rewrite. Both phones check every move with the game module.
7. **Result.**
   - **Ama wins** (checkmate, Kunle resigns or runs out of time): Ama's phone sends the signed
     events to the referee, which replays them with the same game module and returns the
     preimage. Ama settles the invoice: the bounty is hers, in seconds.
   - **Kunle wins, or a draw:** Ama's phone cancels the hold invoice and Kunle's CKB comes back.

## What a cheater can and can't do

- **Fake a win:** no. The referee replays the signed moves; it needs the opponent's own
  signatures on every move they made, chained in order.
- **Rewrite history:** no. Each move names the previous event id, so changing one breaks the chain.
- **Settle early:** no. The opponent's node holds the payment but only the referee has the
  preimage, and it reveals it only for a proven win.
- **Refuse to pay after losing:** the challenger can't: the money is already locked.
- **Refuse to cancel after losing** (a dishonest opponent): the challenger's CKB is not lost, but
  it stays locked until the hold invoice's timeout instead of returning in seconds. Known limit.
- **Timestamps:** clocks use the events' signed `created_at`. A player can shade their own move
  time by a few seconds; the hosted mode's server clocks don't have this gap. Known limit.

## Games

Perfect-information games only, where both phones can know the whole position: chess, draughts,
Ayo, Connect Four, Ultimate Tic-Tac-Toe, Dots and Boxes, Reversi. Battleship (hidden fleets),
Rock-Paper-Scissors (simultaneous) and Ludo (dice) need a trusted dealer and stay hosted-only.

## Liquidity

A new phone opens a 400 CKB channel to `thrall` and can send the missing inbound capacity to it, so it can both pay and
receive. Bounties in phone mode are capped at 100 CKB to fit. Players fund their node's address
from the CKB testnet faucet.

## Nostr event kinds

| Kind  | Stored? | Content `type`                                                                             |
| ----- | ------- | ------------------------------------------------------------------------------------------ |
| 20420 | no      | presence: name, games, ~5 km geohash in a `g` tag                                          |
| 7420  | yes     | challenge, accept, decline, invoice, locked, move, resign, draw_offer, draw_accept, result |

Game events carry `["e", gameId]`; challenges carry `["p", opponent]`.
