<p align="center">
  <img src="docs/media/logo.svg" width="96" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

<p align="center">
  <strong>Challenge anyone to the games we grew up playing. Beat the challenger and get paid in seconds.</strong><br />
  Ten games, CKB bounties, and payouts over <a href="https://github.com/nervosnetwork/fiber">Fiber Network</a>. Nobody holds the pot, not even us.
</p>

<p align="center">
  <a href="#how-a-bounty-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#security">Security</a> ·
  <a href="#tested-on-testnet">Testing</a> ·
  <a href="#run-it-locally">Run it</a>
</p>

<p align="center">
  <img src="docs/media/landing.jpg" width="860" alt="The BeatMe landing page with a live 3D chessboard" />
</p>

---

## The idea

In Lagos, Abeokuta or Accra, the best Ayo or draughts player on the street plays for small stakes, and the loser pays on the spot. BeatMe brings that online without the trust problem.

A **challenger** puts up a bounty, for example 10 CKB, and sends a link. Whoever accepts plays **for free**. If they win, the bounty is theirs, paid over Fiber the moment the game ends. If the challenger wins or it's a draw, the money never left the challenger's wallet.

It's **bounties, not bets**: only the challenger risks anything, and bounties are only allowed on games of skill. Ludo, a game of luck, is free play only.

That only works if payment is instant, tiny and trustworthy, which is exactly what a payment-channel network gives you, and what on-chain payments don't.

<p align="center">
  <img src="docs/media/games.jpg" width="200" alt="Picking a game" />
  <img src="docs/media/chess.jpg" width="200" alt="A chess game in progress" />
  <img src="docs/media/paid.jpg" width="200" alt="The winner, paid over Fiber" />
  <img src="docs/media/receipt.jpg" width="200" alt="The Fiber receipt with in-browser verification" />
</p>

## How a bounty works

The bounty never touches BeatMe's own balance. It is locked inside a **Fiber hold invoice**, and the referee only holds the secret that releases it.

```mermaid
sequenceDiagram
    autonumber
    participant C as Challenger's node
    participant H as Hub (routes for free)
    participant O as Opponent's node
    participant R as Referee (BeatMe server)
    R->>R: Make a secret preimage P, keep only it encrypted
    R->>O: new_invoice with payment hash sha256(P), held
    C->>H: send_payment (10 CKB)
    H->>O: forwards it, and the invoice is now Received
    Note over C,O: 10 CKB is locked in the channels. Nobody can take it.
    R-->>C: game starts, every move checked by the server
    alt the opponent wins
        R->>O: settle_invoice with P
        O-->>C: payment completes: the opponent is paid
    else the challenger wins, a draw, or a void game
        R->>O: cancel_invoice
        O-->>C: the held payment fails back: the challenger keeps it
    end
```

After the game, anyone can open the bounty's **Fiber receipt**. It shows each step with its time, the payment hash and the revealed preimage, and a button checks in your own browser that `sha256(preimage)` equals the payment hash. You don't have to trust us that the payout followed the rules.

Measured on CKB testnet: the bounty locks in about **0.3 s** and the winner is paid within about **a second** of checkmate.

## What's in it

- **Ten games, all server-checked:** chess, draughts, Ayo (Oware Abapa rules), Connect Four, Ultimate Tic-Tac-Toe, Dots and Boxes, Reversi, Rock-Paper-Scissors (best of 5), Battleship and Ludo. Live clocks, draw offers, resign, rematch, and a forfeit if you walk away. [Rules](docs/rules/).
- **A chess board players know:** green and cream, drag or tap to move, legal-move hints, promotion picker. On the landing page, a 3D board plays itself until you tap a piece and take over.
- **Sign in with JoyID**, a passkey wallet: fingerprint or face, no seed phrase. A testnet test wallet is there for trying it without one.
- **A real wallet:** your balance, test CKB from a faucet, a personal **deposit address** with a QR code (fund it from the public CKB faucet and it lands in your game wallet over Fiber), and **on-chain withdrawals** to your own address.
- **Fair play:** bounty caps that grow with account age, a chess timing check that voids engine-like wins, and a report button.
- **An installable app:** add it to your home screen from the browser, no app store. The first screen is under 100 KB of code; the 3D board and wallet SDK load only when needed.

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Player's phone or laptop"]
        PWA["BeatMe PWA<br/>React · Vite · Tailwind"]
        Joy["JoyID passkey"]
    end
    subgraph Server["BeatMe server · Node.js"]
        API["Fastify REST API<br/>auth · wallet · bounties"]
        WS["Game server<br/>WebSocket · referee"]
        Games["Game modules<br/>10 games, one interface"]
        DB[("PostgreSQL<br/>Drizzle")]
    end
    subgraph Fiber["Fiber Network · CKB testnet"]
        Hub["Hub node"]
        Wallets["Hosted wallet nodes<br/>one per player"]
    end
    CKB[("CKB testnet<br/>deposits · withdrawals")]
    PWA -- "HTTPS /api" --> API
    PWA -- "WebSocket" --> WS
    Joy -.->|signs the sign-in message| PWA
    WS --> Games
    API --> DB
    WS --> DB
    API -- "Fiber RPC: hold invoices,<br/>settle, cancel" --> Wallets
    API --> Hub
    Hub <--> Wallets
    API -- "CCC SDK" --> CKB
```

| Package                                        | What it is                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)                         | The React PWA: landing page, Games and Wallet tabs, the ten boards, the 3D hero |
| [`apps/server`](apps/server)                   | Fastify API, sign-in, wallet, bounty service and referee, WebSocket game server |
| [`packages/games`](packages/games)             | The ten game modules: rules, legal moves, hidden-information views              |
| [`packages/engine`](packages/engine)           | The one interface every game implements, and the single move pipeline           |
| [`packages/shared`](packages/shared)           | Types and schemas shared by server and app (zod), the bounty state machine      |
| [`infra/fiber`](infra/fiber)                   | Scripts that run the Fiber testnet nodes locally                                |
| [`spikes/fiber-browser`](spikes/fiber-browser) | A Fiber node running inside the browser: the next step (see below)              |

Every payment uses the Fiber RPC: `new_invoice` (hold invoices with a referee-chosen hash), `send_payment`, `get_payment`, `get_invoice`, `settle_invoice`, `cancel_invoice`, `list_channels` and `node_info`. Withdrawals and deposits are ordinary CKB transactions built with the [CCC SDK](https://github.com/ckb-devrel/ccc).

## Security

Money paths were reviewed in three independent rounds, and every finding was fixed and tested. Highlights:

- The pot is never in our balance: it is a hold invoice, and its secret is encrypted at rest.
- Every status change is conditional, so nothing can be paid twice, and a timed-out payment is resolved against the payee's invoice, never guessed.
- Sign-in proves wallet ownership, sessions are `HttpOnly`, and other sites can't act as a player (Origin check, no framing).
- Rate limits, account-age caps, and wallet nodes handed out only on real use.

The full threat model, every fix, and the known limits (custodial wallets, testnet only) are in [docs/SECURITY.md](docs/SECURITY.md).

## Tested on testnet

| What                       | How                                                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **570+ automated tests**   | Rules of every game, the bounty state machine, sign-in, wallet, deposits, the referee and the game server, against an in-memory Fiber network and Postgres (`pnpm test`)                                  |
| **Real money, end to end** | A browser script plays a 10 CKB chess bounty on CKB testnet with two players, checks both balances to the shannon and verifies the Fiber receipt ([`e2e/full-flow.mjs`](e2e/full-flow.mjs))               |
| **All ten boards**         | Two players play every game to the end through the UI ([`e2e/all-boards.mjs`](e2e/all-boards.mjs))                                                                                                        |
| **Wallet**                 | Faucet over Fiber, deposit from an on-chain address, withdrawal confirmed on the testnet explorer ([`e2e/wallet.mjs`](e2e/wallet.mjs), [`e2e/deposit.mjs`](e2e/deposit.mjs))                              |
| **Load**                   | 10,000 accounts signed up with real signatures in 155 s; 500 live games at once run smoothly on one laptop core (moves in 26 ms), and 2,500 at once stay correct but slow. [Results](docs/STRESS-TEST.md) |

## Run it locally

You need Node.js 24 and pnpm 11. No Docker.

```sh
pnpm install
cp apps/server/.env.example apps/server/.env        # fill in PREIMAGE_KEY; TREASURY_PRIVATE_KEY enables withdrawals and deposits

pnpm fiber start                                    # the Fiber testnet nodes (hub + wallets)
pnpm --filter @beatme/server db:start               # PostgreSQL 17, in another terminal
pnpm dev                                            # API on :4000, app on :5173
```

Open http://localhost:5173 and choose **Use a test wallet**, or sign in with JoyID. [infra/fiber/README.md](infra/fiber/README.md) explains funding the nodes.

| Command                                                         | What it does                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm check`                                                    | Formatting, lint, types, all tests and the production build               |
| `pnpm test`                                                     | All automated tests                                                       |
| `node e2e/full-flow.mjs`                                        | The real-money browser test (needs everything running and `vite preview`) |
| `pnpm --filter @beatme/server stress:server` then `stress:load` | The load test                                                             |

## Where it goes next

The weak point is custody: today each player's Fiber wallet is a node we host. We tested the fix. In [`spikes/fiber-browser`](spikes/fiber-browser), a Fiber node runs **inside the browser**, connects to Nervos' public testnet nodes, opens a channel and runs BeatMe's whole escrow browser to browser: locked in about 2 s, paid in about 1 s, refunded in about 2 s. It also started on a real Android phone in 11 seconds. Before players' money can depend on it, the library needs reliable state backup when a tab is closed, and new players need a liquidity provider so they can receive. [Spike results](docs/SPIKE-BROWSER-NODE.md).

## Documentation

- [docs/SECURITY.md](docs/SECURITY.md): threat model, review history, production settings
- [docs/STRESS-TEST.md](docs/STRESS-TEST.md): load test method and results
- [docs/API.md](docs/API.md): REST, WebSocket and the bounty lifecycle
- [docs/DECISIONS.md](docs/DECISIONS.md): every technical decision and why
- [docs/DESIGN.md](docs/DESIGN.md): the design system
- [docs/SPIKE-BROWSER-NODE.md](docs/SPIKE-BROWSER-NODE.md) and [docs/SPIKE-RESULTS.md](docs/SPIKE-RESULTS.md): the Fiber experiments
- [docs/CREDITS.md](docs/CREDITS.md): chess pieces, fonts and libraries

---

<p align="center">
  Built solo for the Fiber Network <em>Show Me the Use Case</em> hackathon, December 2026. CKB testnet only: test CKB has no value.
</p>
