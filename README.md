<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

At a games night in Lagos, one player sits down for Ayo and asks, “Who can beat me?” BeatMe lets a friend at the next table take that challenge on a phone. They can play for free or put a testnet CKB prize on the result. Only the challenger puts up the bounty.

Lagos is our first market. We plan to reach players worldwide through the people who already organize their games. Campus captains recruit friends, clubs bring regular opponents together, and venues give them a place to return each week. A host can introduce BeatMe with a familiar board, let two friends play a free round, then show exactly where a challenge prize went. Ayo gives us a reason to start in Nigeria. Chess and draughts give a second club a way to join using games already in the app.

<p align="center">
  <strong>Live CKB testnet demo: <a href="https://beatme-phone-mode.vercel.app/play">Open BeatMe Phone Mode</a></strong><br />
  <a href="https://drive.google.com/file/d/1ctTDj73i0odsWHDtMR8Y4S5tT0tuH7BU/view?usp=sharing">Watch the demo video</a><br />
  <a href="docs/DEPLOY-PHONE-MODE.md">Deploy phone mode</a> ·
  <a href="deploy/README.md">Deploy the full app</a>
</p>

<p align="center">
  <a href="#try-phone-mode">Try the demo</a> ·
  <a href="#verify-a-testnet-payout">Verify a testnet payout</a> ·
  <a href="#product-roadmap">Product roadmap</a> ·
  <a href="#run-server-backed-app-locally">Run it locally</a>
</p>

<p align="center">
  <img src="docs/media/board.svg" width="420" alt="A chessboard playing a game by itself: Morphy's Opera Game, Paris 1858" />
  <br />
  <sub>Replay Morphy's Opera Game (Paris, 1858), on the same board and pieces as the app.</sub>
</p>

## Contents

[At a local games night](#at-a-local-games-night) · [Try phone mode](#try-phone-mode) · [How a bounty works](#how-a-bounty-works) · [Verify a testnet payout](#verify-a-testnet-payout) · [Where the game runs](#where-the-game-runs) · [Business model](#business-model) | [CKB activity](#ckb-activity) | [Team](#team) · [Product roadmap](#product-roadmap) · [Run server-backed app locally](#run-server-backed-app-locally) · [Developer references](#developer-references)

## At a local games night

Ayo players will recognize two rows of six pits and the opening handful of four seeds in each pit. House rules vary. BeatMe uses Oware Abapa so both players can agree on the feeding and capture rules before a prize is involved. Friends who grew up playing draughts can choose that board instead. [Read the Ayo rules](docs/rules/ayo.md).

The language picker offers English, Nigerian Pidgin, Yoruba, Igbo and Hausa. Before the first move, a popup introduces the board and the objective. Detailed rules currently appear in English. [Browse the rules](docs/rules/).

## Try phone mode

1. Open the demo on two phones and choose the names your friends know you by. If you are trying it alone, choose offline practice from the nearby screen.
2. Open **Near you** and share your approximate location to find a friend. The nearby list uses coarse location cells. The online list also includes players farther away. Multiplayer needs an internet connection.
3. Pick a board and clock, then send a free challenge. Your friend accepts on their phone. Read the rules and press **Continue** to play.
4. For a bounty, open **My node** on both phones. The browser node starts when phone mode opens online. A new node needs 500 test CKB for the configured 400 CKB channel. Automatic grants require a configured funding service. Players can also fund the displayed address manually. [Nervos testnet faucet](https://faucet.nervos.org).
5. Open the channel and wait until it is ready. To make room for incoming bounties, the receiving player can send the missing capacity to the hub. For a 100 CKB challenge, check that the sender can spend 101 CKB including the fee allowance and the opponent can receive 100 CKB. Keep both tabs open through settlement.

## How a bounty works

Suppose Ada offers Tunde 10 test CKB for beating her at Ayo. Tunde accepts, his node creates a hold invoice, and Ada pays it through the Fiber hub. While they play, the payment stays held. If Tunde wins, the referee checks the signed game history and releases the secret his node needs to collect. If Ada wins or the game ends in a draw, the invoice is cancelled and the bounty returns to Ada. Testnet CKB has no cash value. [Fiber Network](https://github.com/nervosnetwork/fiber).

<p align="center">
  <img src="docs/media/escrow.svg" width="880" alt="Animation: the challenger pays a hold invoice on the opponent's node through the hub; the payment is held during the game; if the opponent wins the referee reveals the secret and the opponent is paid, if the challenger wins the invoice is cancelled and the money returns" />
</p>

<details>
<summary><strong>Server-backed testnet flow: example Fiber calls</strong></summary>
<br />

```mermaid
sequenceDiagram
    autonumber
    participant C as Challenger's node
    participant H as Testnet hub
    participant O as Opponent's node
    participant R as Referee (BeatMe server)
    R->>R: Make a secret preimage P, keep only it encrypted
    R->>O: new_invoice with payment hash sha256(P), held
    C->>H: send_payment (10 CKB)
    H->>O: forwards it, and the invoice is now Received
    Note over C,O: 10 test CKB is held pending settlement or cancellation.
    R-->>C: game starts, every move checked by the server
    alt the opponent wins
        R->>O: settle_invoice with P
        O-->>C: payment completes: the opponent is paid
    else the challenger wins, a draw, or a void game
        R->>O: cancel_invoice
        O-->>C: the held payment is cancelled and returned
    end
```

</details>

## Verify a testnet payout

Follow this recorded 10 CKB chess bounty from 6 December 2026. The opponent’s invoice records when the funds arrived, and the challenger’s node records when settlement succeeded.

| Step                                        | Fiber status | Time (UTC)   |
| ------------------------------------------- | ------------ | ------------ |
| Hold invoice created on the opponent's node | `Open`       | 15:31:35.457 |
| Challenger pays it through the hub          | `Created`    | 15:31:35.580 |
| Payment held: **10 CKB locked**             | `Received`   | 15:31:35.870 |
| Opponent wins, the referee settles          | `Paid`       | 15:31:38.607 |
| Challenger's node confirms the payment      | `Success`    | 15:31:38.624 |

Hash the revealed secret as bytes and compare it with the payment hash on the invoice.

```sh
node -e "console.log(require('crypto').createHash('sha256').update(Buffer.from('ad9ff0be03559fd04792eed29ef3751762340332f5e12ee9dc5e03b3f968c8d7','hex')).digest('hex'))"
```

Expected digest: `9f9abbd1036251d2003f89962f25eb58cc82ddef137cb9447e61fda42f652d77`. This receipt belongs to the recorded 10 CKB run. A live two-phone settlement at the new 100 CKB limit still needs verification.

## Where the game runs

**Phone mode** is the public demo at `/play`. Seven boards run here: Ayo, draughts, chess, Connect Four, Ultimate Tic-Tac-Toe, Dots and Boxes, and Reversi. Nostr relays carry player presence and signed moves. Browser-run Fiber nodes handle bounties, and a stateless referee checks claims. Browser shutdown can interrupt channel-state recovery. [Technical overview](TECHNICAL.md) · [Browser-node experiment](docs/SPIKE-BROWSER-NODE.md).

**The server-backed app** at `/app` adds Battleship, Ludo and Rock-Paper-Scissors. Its WebSocket server runs matches, PostgreSQL stores game state, and hosted wallet nodes handle payments. The gallery follows this version from game selection to the receipt.

<p align="center">
  <img src="docs/media/games.jpg" width="190" alt="Picking a game" />
  <img src="docs/media/chess.jpg" width="190" alt="A chess game in progress" />
  <img src="docs/media/paid.jpg" width="190" alt="Testnet bounty status after a Fiber payment" />
  <img src="docs/media/receipt.jpg" width="190" alt="The Fiber receipt with in-browser verification" />
</p>

```mermaid
flowchart LR
    subgraph Phone["Player's phone or laptop"]
        PWA["BeatMe PWA<br/>React · Vite · Tailwind"]
        Joy["Future: JoyID passkey"]
    end
    subgraph Server["Server-backed app code · Node.js (not in public deployment)"]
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

| Package | Responsibility |
| --- | --- |
| [`apps/web`](apps/web) | The React PWA: landing page, Games, Wallet and Profile tabs, ten server-backed boards, and i18n |
| [`apps/server`](apps/server) | Fastify API, wallet and bounty services, referee, and WebSocket game server; not in the public deployment |
| [`packages/games`](packages/games) | Ten game modules: rules, legal moves, and hidden-information views |
| [`packages/engine`](packages/engine) | The interface every game implements and the shared move pipeline |
| [`packages/shared`](packages/shared) | Types and schemas shared by the server and app, including the bounty state machine |
| [`infra/fiber`](infra/fiber) | Scripts that run the Fiber testnet nodes |
| [`spikes/fiber-browser`](spikes/fiber-browser) | Browser Fiber-node prototype and recovery limitations |

<details>
<summary><strong>Try to break it: what happens when…</strong></summary>
<br />

Club organizers can inspect how the hosted implementation handles common match disputes.

- **A player disconnects?** The server gives them time to reconnect before applying its forfeit rule ([`games/server.ts`](apps/server/src/games/server.ts#L244)).
- **Two people accept one bounty?** A conditional database update allows only one acceptance ([`accept`](apps/server/src/bounties/service.ts#L267)).
- **The server restarts mid-game?** The server has move persistence, game resume and payout retry logic ([`resume`](apps/server/src/games/server.ts#L386), [`retryPayouts`](apps/server/src/bounties/service.ts#L571)).
- **Who operates the wallets?** The server-backed app uses hosted custodial Fiber nodes. Phone mode instead runs each player's node in their browser.
- **Someone uses a chess engine?** The server uses a move-timing heuristic; it is not proof that a player did or did not use an engine.

</details>

## Business model

Our first prospective buyer is the club organizer. Players can already play free. We plan to offer organizers a paid event package with registration, brackets and results they can publish. The first sales test is a second booking: after hosting one game night, will the organizer pay to run the next? We will compare the event fee with the cost of setup, support and hosting.

Longer term, a venue running weekly events could buy a subscription, while a sponsor could pay to underwrite a league across several clubs. In eligible markets we would also test a disclosed service fee on settled real-value prizes. Free games and returned bounties would carry no settlement fee under this proposal. These are proposed sources of revenue. The public product uses testnet CKB.

## CKB activity

Each friend invited to a free match is a potential new Fiber user. The reason to fund a channel comes later, when that player wants to offer a prize. A funded channel can serve many games. Club nights give players a reason to reuse it, and an inter-club fixture can introduce another group to the same payment network.

We would report monthly active bounty players, returning payers, successful payouts and the sum of CKB actually paid to winners. For example, if 20 clubs each produce five settled payouts of 10 CKB in a week, that is 1,000 CKB of weekly Fiber payment volume. This illustrates the calculation. We would report testnet and mainnet separately, count each settled bounty once, and track refunds, channel funding and fiat purchases separately. A game move creates no on-chain transaction. [Verify the recorded payout](#verify-a-testnet-payout).

## Team

| Team member | Role |
| --- | --- |
| Daodu Destiny | Full Stack Engineer |
| Ryan James | Games Designer |
| Akinwamide Racheal | Product Manager |
| Badejo Emmanuel | Backend Developer and Tester |

## Product roadmap

| Stage | What players can look forward to | How we plan to test it |
| --- | --- | --- |
| Local games nights | A club host introduces two friends to a board they already know. | Observe three adult pairs. Record setup time, where they need help, and who asks for a rematch. |
| More games | Clubs nominate their next board or regional ruleset. | Trial the rules in free practice before enabling prizes. |
| Long-distance play | Friends in different cities meet in hosted rooms with invite links. | Pilot persistent servers with two clubs and check completed matches and reconnects. |
| International club leagues | Diaspora groups and clubs abroad can choose regional rules, translated instructions and fixtures shown in local time. | Pair two hosts in different time zones and measure completed fixtures and repeat bookings. |
| Multi-currency funding | Eligible adults would buy CKB in their local currency. Candidates include Nigerian naira (NGN), US dollars (USD), euros (EUR) and pounds sterling (GBP). | Select each market by club demand and partner coverage. Pilot local quotes, fees, deposits and refunds after reviewing eligibility and local requirements. |

Our first audience is a group that already meets to play. A club captain can introduce BeatMe at one table and see whether the players start a second game themselves. Return visits and voluntary rematches are proposed measures of demand. [Local launch plan](GO_TO_MARKET.md) · [Market research](docs/MARKET-STRATEGY.md) · [Full roadmap](ROADMAP.md).

## Run server-backed app locally

Use Node.js 24 and pnpm 11. Copy the example environment file, configure the keys, and start the testnet nodes, database and app. Run the persistent services in separate terminals.

```sh
pnpm install
cp apps/server/.env.example apps/server/.env        # fill in PREIMAGE_KEY; TREASURY_PRIVATE_KEY enables withdrawals and deposits

pnpm fiber start                                    # the Fiber testnet nodes (hub + wallets)
pnpm --filter @beatme/server db:start               # PostgreSQL 17, in another terminal
pnpm dev                                            # API on :4000, app on :5173
```

Open [the local app](http://localhost:5173) and choose **Use a test wallet**. To reproduce a browser match, start the required services before running the corresponding command. [Fiber node setup](infra/fiber/README.md).

| Command                                                         | What it does                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm check`                                                    | Formatting, lint, types, all tests and the production build               |
| `pnpm test`                                                     | All automated tests                                                       |
| `node e2e/full-flow.mjs`                                        | Server-backed CKB testnet browser flow (needs services running and `vite preview`) |
| `node e2e/phone-mode.mjs free`                                  | Phone-mode UI flow in two Windows Chrome profiles; needs `vite preview` on :4173 and the referee on :8787 |
| `node e2e/phone-mode.mjs paid`                                  | Same flow with testnet bounties; also needs funded nodes and open channels |
| `pnpm --filter @beatme/server stress:server` then `stress:load` | The load test                                                             |

## Developer references

Use the deployment guides to set up the phone demo or a persistent server. For changes to a board, begin with its rules and the shared game engine. For a payment issue, follow the bounty state through the API and wallet.

| Document                                                 | What's in it                                                               |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| [docs/API.md](docs/API.md)                               | REST and WebSocket API, and the bounty state machine                       |
| [docs/SECURITY.md](docs/SECURITY.md)                     | Threat model, review findings and fixes, production settings               |
| [docs/STRESS-TEST.md](docs/STRESS-TEST.md)               | Server load-test method, results and limits                                |
| [docs/DECISIONS.md](docs/DECISIONS.md)                   | Technical decisions and rationale                                          |
| [docs/DESIGN.md](docs/DESIGN.md)                         | Design system                                                              |
| [docs/rules/](docs/rules/)                               | Rules for all ten games                                                    |
| [docs/SPIKE-BROWSER-NODE.md](docs/SPIKE-BROWSER-NODE.md) | Browser Fiber-node experiment and recovery limitations                     |
| [docs/DEPLOY-PHONE-MODE.md](docs/DEPLOY-PHONE-MODE.md)   | Free-tier Vercel phone-mode deployment                                     |
| [deploy/README.md](deploy/README.md)                     | Full server-backed deployment on an Ubuntu VPS                             |
| [handoff.md](handoff.md)                                 | Project architecture, current status, feature flows and continuation guide |
| [docs/MARKET-STRATEGY.md](docs/MARKET-STRATEGY.md)       | Market evidence, validation plan and go-to-market strategy                 |
| [infra/fiber/README.md](infra/fiber/README.md)           | Running and funding Fiber testnet nodes                                    |

Browser checks cover the [full match](e2e/full-flow.mjs), [wallet](e2e/wallet.mjs), [deposits](e2e/deposit.mjs) and [boards](e2e/all-boards.mjs). The server-backed wallet uses the [CCC SDK](https://github.com/ckb-devrel/ccc).

<p align="center">
  Built for the Fiber Network <em>Show Me the Use Case</em> hackathon, December 2026. CKB testnet only: test CKB has no value.<br />
  Chess pieces by Cburnett (CC BY-SA 3.0). See <a href="docs/CREDITS.md">docs/CREDITS.md</a>.
</p>
