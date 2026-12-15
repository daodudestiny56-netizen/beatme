# API contract

The contract between the server (Dev A) and the web app (Dev B). The source of truth is the code in [`packages/shared/src`](../packages/shared/src): every request, response and message below has a zod schema there, and both sides validate against it. If this page and the code disagree, the code wins and this page has a bug.

## Conventions

- **Amounts** are strings of **shannons** (1 CKB = 100,000,000 shannons), for example `"1000000000"` for 10 CKB. JSON has no bigint. Use `ckbToShannons` and `formatCkb` to convert.
- **Timestamps** are ISO 8601 strings in UTC.
- **Ids** are opaque strings.
- **Auth** uses an HTTP-only session cookie set by `POST /auth/joyid`. The WebSocket uses the same cookie.
- **Errors**: every non-2xx response has the body `{ "error": { "code": ErrorCode, "message": string } }`. `message` is safe to show to the user.

## REST endpoints

Defined in `API_ROUTES` (`api.ts`). 🔒 means a session is required.

| Method | Path                          |       | Request                                                              | Response                                                                                                                              |
| ------ | ----------------------------- | ----- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/auth/challenge`             |       | none                                                                 | `{ nonce, message, expiresAt }`                                                                                                       |
| POST   | `/auth/joyid`                 |       | `{ address, message, signature: { signature, identity, signType } }` | `{ me }`                                                                                                                              |
| POST   | `/auth/logout`                | 🔒    | none                                                                 | none                                                                                                                                  |
| GET    | `/me`                         | 🔒    | none                                                                 | `{ me }`                                                                                                                              |
| POST   | `/me/age`                     | 🔒    | `{ confirmed: true }`                                                | `{ me }`                                                                                                                              |
| GET    | `/me/bounties`                | 🔒    | none                                                                 | `{ bounties }`                                                                                                                        |
| GET    | `/wallet`                     | 🔒    | none                                                                 | `{ wallet, recent }` (20 newest transactions)                                                                                         |
| POST   | `/wallet/faucet`              | 🔒    | none                                                                 | `{ txn }`                                                                                                                             |
| POST   | `/phone-faucet/claim`         | Nostr | `{ address, event }`                                                 | `{ claim }`: one-time 400 CKB testnet transfer to the signed browser-node address                                                     |
| POST   | `/wallet/withdraw`            | 🔒    | `{ amount }`                                                         | `{ txn }`                                                                                                                             |
| GET    | `/wallet/deposit`             | 🔒    | none                                                                 | `{ deposit: { address, pending, watchingUntil } }`: the player's own CKB deposit address; opening it watches the address for 24 hours |
| POST   | `/bounties`                   | 🔒    | `{ gameId, amount, mode }`                                           | `{ bounty }`                                                                                                                          |
| GET    | `/bounties/open`              |       | none                                                                 | `{ bounties }`                                                                                                                        |
| GET    | `/bounties/:id`               |       | none                                                                 | `{ bounty }`                                                                                                                          |
| GET    | `/bounties/:id/receipt`       |       | none                                                                 | `{ receipt }`: payment hash, invoice, timed Fiber steps, and the preimage once settled or released                                    |
| POST   | `/bounties/:id/accept`        | 🔒    | none                                                                 | `{ bounty }`                                                                                                                          |
| POST   | `/bounties/:id/cancel`        | 🔒    | none                                                                 | `{ bounty }`                                                                                                                          |
| GET    | `/games/:id`                  | 🔒    | none                                                                 | `{ game }`                                                                                                                            |
| GET    | `/shop/catalog`               |       | none                                                                 | `{ items }`: fixed-price testnet cosmetics                                                                                            |
| POST   | `/shop/library`               | Nostr | `{ event }`                                                          | `{ ownedItemIds, purchases }`: receipts for the signing Nostr pubkey                                                                  |
| POST   | `/shop/purchases`             | Nostr | `{ itemId, event }`                                                  | `{ purchase, reused }`: an ordinary Fiber invoice from the dedicated merchant node                                                    |
| POST   | `/shop/purchases/:id/confirm` | Nostr | `{ event }`                                                          | `{ purchase }`: server-verified invoice status and entitlement                                                                        |

### Sign-in flow

1. `POST /auth/challenge` returns a one-time `message` containing a nonce.
2. The web app asks JoyID (through CCC) to sign that message: `signer.signMessage(message)`.
3. `POST /auth/joyid` with the address, message and CCC signature. The server verifies the signature, creates the user on first sign-in, assigns a hosted Fiber wallet (or puts the user on the waiting list) and sets the session cookie.
4. Before creating or accepting a bounty, the user must confirm they are 18+ (`POST /me/age`).

The challenge expires after 5 minutes and works once. Supported signers: JoyID passkeys and plain CKB secp256k1 keys (decision D28). The session cookie is `beatme_session`: HttpOnly, SameSite=Lax, Secure in production, valid 30 days. `POST /auth/logout` ends it.

### Testnet cosmetic shop

These endpoints remain in the server API, but the current public phone-mode `/shop` route is a
local demo and does not call them.

The shop is separate from the JoyID session: each request carries a fresh, signed Nostr event
(`kind: 1`, tag `["t", "beatme-store"]`, timestamp within two minutes). The API verifies the event
signature and binds purchases and receipts to its Nostr pubkey. Purchase event IDs are unique, and
the server selects the amount from the fixed catalog; client-provided prices are never accepted.

The current catalog has two Connect Four board themes at 5 testnet CKB each and one avatar frame at
2 testnet CKB. The server creates the invoice on `SHOP_FIBER_RPC_URL`, records it as pending, and
grants the cosmetic only after checking that invoice's status on the merchant node. The customer
pays from their running browser Fiber node. This requires internet access and an online, funded
merchant node; it does not support offline purchases and testnet CKB has no real-world value.
When a separate-origin client uses these legacy endpoints, it must set the shop API URL in its
web build and add the exact client origin to `WEB_ORIGIN`.

### Phone-mode testnet grants

`POST /phone-faucet/claim` sends a fixed 400 test CKB on-chain to the caller's `ckt1` browser-node
address. The request includes a fresh signed Nostr event binding the address to the user's local
identity. Grants are one per Nostr pubkey and one per address, with a per-IP limit of three
requests per hour and a global daily cap configured by `PHONE_FAUCET_MAX_CLAIMS_PER_DAY` (default
10). A pending transfer is never automatically resent because an RPC timeout may happen after a
transaction was broadcast.

The route requires a funded testnet `TREASURY_PRIVATE_KEY`; no faucet tokens are minted. The web
client automatically requests the grant only after the user enables auto-funding in **My node** and
the running node's on-chain balance is below the channel-opening requirement. The persistent API
must allow the exact phone PWA origin through `WEB_ORIGIN`, and the PWA must be built with
`VITE_PHONE_FAUCET_API_URL` pointing to the API's `/api` base URL. The public Nervos faucet remains a
manual fallback; this flow does not automate or bypass that faucet.

### Bounty rules checked by `CreateBountyRequestSchema`

- `amount` is `"0"` for free play, otherwise between **1 and 1,000 CKB**.
- Games with `bountyAllowed: false` (Ludo) accept free play only.
- `mode` is `friend` (unlisted, anyone with the link can accept) or `open` (listed on the open bounties board).

## Bounty lifecycle

`transitionBounty(bounty, event)` in `bounty.ts` is the only way to change a bounty's status. It throws `BountyTransitionError` on an illegal move.

```
Paid bounty
  posted --accept--> accepted --start_lock--> locking --lock_succeeded--> locked --start_game--> in_game
  in_game --settle--> paid          (opponent won: invoice settled, opponent paid)
  in_game --release--> released     (anything else: invoice cancelled, challenger's funds back)
  locked --release--> released      (the game never started)
  accepted | locking --lock_failed--> lock_failed   (nothing moved)
  posted --cancel--> cancelled

Free play (amount "0")
  posted --accept--> accepted --start_game--> in_game --finish--> finished
  posted --cancel--> cancelled
```

Terminal statuses: `paid`, `released`, `finished`, `lock_failed`, `cancelled`.

### Who gets paid

`payoutForOutcome(outcome, challengerSeat)` decides between **settle** and **release**:

| Outcome                                                         | Result                    |
| --------------------------------------------------------------- | ------------------------- |
| Opponent wins, for any reason (rules, resign, timeout, abandon) | **settle**: opponent paid |
| Challenger wins, for any reason                                 | release                   |
| Draw, by rules or agreement                                     | release                   |
| Void: flagged, reported, server error, no-show                  | release                   |

Abandoning (disconnected for more than 60 s) and running out of time are **losses for the player who left**. See decision D8.

## WebSocket

Connect to `/ws`. Every message is JSON with a `type` field. The session cookie authenticates the upgrade (401 without one); messages are limited to 16 KB. Send `join` for each game you want updates for. Schemas: `ClientMessageSchema` and `ServerMessageSchema` in `ws.ts`.

### Client to server

| type           | Fields                     | Meaning                                                                                                |
| -------------- | -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `join`         | `gameId`                   | Subscribe to a game. The server replies with `state`.                                                  |
| `move`         | `gameId`, `moveId`, `move` | Make a move. `move` is game-specific and checked on the server.                                        |
| `resign`       | `gameId`                   | Resign the game.                                                                                       |
| `offer_draw`   | `gameId`                   | Offer a draw.                                                                                          |
| `respond_draw` | `gameId`, `accept`         | Accept or decline the opponent's draw offer.                                                           |
| `report`       | `gameId`                   | Report the opponent for review. The game carries on and pays out on its real result (2 reports a day). |

### Server to client

| type                  | Fields                             | Meaning                                                                             |
| --------------------- | ---------------------------------- | ----------------------------------------------------------------------------------- |
| `state`               | `game` (GameSnapshot)              | Full game state for this player. Sent on join and after every move.                 |
| `move_rejected`       | `gameId`, `moveId`, `reason`       | The move was illegal. The UI undoes it.                                             |
| `clock`               | `gameId`, `clock`                  | Clock resync.                                                                       |
| `draw_offered`        | `gameId`, `by`                     | The opponent offered a draw.                                                        |
| `draw_declined`       | `gameId`, `by`                     | A draw offer was declined.                                                          |
| `report_received`     | `gameId`                           | Your report was recorded.                                                           |
| `opponent_connection` | `gameId`, `connected`, `forfeitAt` | The opponent dropped or came back. `forfeitAt` is when they lose if they stay away. |
| `result`              | `gameId`, `outcome`                | The game is over.                                                                   |
| `payment_update`      | `bountyId`, `status`, `amount`     | The bounty moved on Fiber (locked, paid, released).                                 |
| `error`               | `code`, `message`                  | Something went wrong.                                                               |

### GameSnapshot

| Field                      | Meaning                                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------- |
| `id`, `bountyId`, `gameId` | Which game room, bounty and game type                                                             |
| `status`                   | `waiting`, `active` or `finished`                                                                 |
| `players`                  | Both seats, with the user and whether they are connected                                          |
| `yourSeat`                 | The viewer's seat (0 or 1), or null for a spectator                                               |
| `turn`                     | Whose move it is; null if both move at once or the game is over                                   |
| `view`                     | Game-specific board from the module's `view(state, seat)`. Never contains the opponent's secrets. |
| `moveCount`                | Number of moves played                                                                            |
| `clock`                    | `remainingMs` for both seats, which clocks are `running`, and `serverTime`                        |
| `drawOfferBy`              | Seat with a pending draw offer, or null                                                           |
| `outcome`                  | Set when the game is over                                                                         |

Seat 0 always moves first. Which seat the challenger takes is stored in the bounty as `challengerSeat`.

## Games

`GAME_LIST` in `games.ts` is the catalog: id, name, tier, whether bounties are allowed, a tagline and the default clock.

| id                     | Name                 | Bounty         | Clock       |
| ---------------------- | -------------------- | -------------- | ----------- |
| `chess`                | Chess                | yes            | 5 min + 3 s |
| `checkers`             | Checkers             | yes            | 5 min + 3 s |
| `ayo`                  | Ayo                  | yes            | 3 min + 2 s |
| `connect-four`         | Connect Four         | yes            | 2 min + 2 s |
| `ultimate-tic-tac-toe` | Ultimate Tic-Tac-Toe | yes            | 3 min + 2 s |
| `dots-and-boxes`       | Dots and Boxes       | yes            | 3 min + 2 s |
| `reversi`              | Reversi              | yes            | 4 min + 2 s |
| `rock-paper-scissors`  | Rock-Paper-Scissors  | yes            | 60 s + 5 s  |
| `battleship`           | Battleship           | yes            | 5 min + 2 s |
| `ludo`                 | Ludo                 | free play only | 5 min + 3 s |
