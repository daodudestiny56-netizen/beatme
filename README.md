<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

<p align="center">
  <strong>Live CKB testnet demo: <a href="https://beatme-phone-mode.vercel.app/play">Open BeatMe Phone Mode</a></strong><br />
  <a href="docs/DEPLOY-PHONE-MODE.md">Deploy phone mode</a> ·
  <a href="deploy/README.md">Deploy the full app</a>
</p>

<p align="center">
  <strong>Challenge. Play. Verify a Fiber testnet bounty.</strong><br />
  BeatMe is a mobile-first game demo using optional CKB testnet bounties on <a href="https://github.com/nervosnetwork/fiber">Fiber Network</a>.<br />
  Testnet CKB has no real-world value. Settlement depends on both nodes and network availability.
</p>

<p align="center">
  <a href="#how-a-bounty-works">How it works</a> ·
  <a href="#how-beatme-meets-the-judging-criteria">Judging criteria</a> ·
  <a href="#check-a-testnet-payout-example">Verify a testnet payout</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#team">Team</a> ·
  <a href="#run-it-locally">Run it</a>
</p>

<p align="center">
  <img src="docs/media/board.svg" width="420" alt="A chessboard playing a game by itself: Morphy's Opera Game, Paris 1858" />
  <br />
  <sub>The board plays itself: Morphy's Opera Game (Paris, 1858), on the same board and pieces as the app.</sub>
</p>

---

## Live demo and deployment paths

The live link above opens **phone mode** (`/play`) on CKB testnet. Each player runs a Fiber node
in their own mobile browser. Public Nostr relays carry player discovery and game events, and a
stateless Vercel Edge Function referees bounty claims. The location-based "nearby" label uses a
coarse cell and neighboring cells (roughly 5–10 km); the separate online list can include players
outside that area. The current code does not enforce a strict 5 km limit on challenges.

The separate **server-backed app** (`/app`) contains the ten-game experience, hosted wallet and
bounty services, and on-chain deposit and withdrawal flows. It is **not included in the free
Vercel phone-mode deployment** and needs persistent servers, PostgreSQL and Fiber nodes. JoyID
sign-in and server-backed matchmaking for players connecting from any distance are future
roadmap features for this deployment, not features of the live phone-mode demo.

| Deployment path        | What runs                                                                                                                         | Cost and limitations                                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Phone mode             | Static PWA and stateless referee on Vercel; player Fiber nodes run in each browser; Nostr relays handle discovery and game events | Free-tier deployment while within provider quotas; CKB testnet only; browser tab must stay open                            |
| Full server-backed app | Web app, Fastify API/WebSocket server, PostgreSQL, Fiber hub and hosted wallet nodes on one Ubuntu server                         | The included VPS deployment guide recommends 4 GB RAM and estimates about $10–25/month; not a reliable serverless workload |

## The idea

BeatMe explores a familiar social activity: challenging another person to a game and agreeing on
an optional bounty. The public demo is a CKB testnet prototype, not a live-money gaming service.
Its phone mode runs each player's Fiber node in their own browser.

In phone mode, a **challenger** can offer a testnet CKB bounty; the other player does not put
up a bounty. For supported skill games, the payment is held in a Fiber invoice while the match is
played, then the referee attempts settlement or cancellation based on the result. Actual timing
depends on the nodes and network.

This describes the product mechanics, not the legal classification of games with stakes or prizes.
Ludo is free-play only in the current game rules. Testnet CKB has no real-world value.

## How a bounty works

The public phone-mode flow runs each player's Fiber node in their browser; a paid challenge is
held in the opponent's node. The server-backed `/app` code uses hosted wallet nodes, which are
custodial. The diagram below describes that server-backed testnet flow, not the live Vercel
phone-mode deployment.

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

## How BeatMe meets the judging criteria

### 1. Functional completeness

The server-backed `/app` code includes wallet funding, bounties, all ten games, Fiber settlement,
receipts and on-chain withdrawals, but it is not part of the live Vercel deployment. Phone mode
(`/play`) is the live testnet flow: each player runs a Fiber node in their browser, with peer
discovery, seven games and optional Fiber hold-invoice bounties for supported skill games, without
BeatMe-hosted wallet nodes. JoyID sign-in and persistent-server matchmaking for players connecting
from any distance are future roadmap features.

|                                                                                           | Status                                                                                         |
| ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Sign in with JoyID (passkey), 18+ confirmation                                            | Future: add with persistent servers and remote matchmaking; not available in the live demo.     |
| Ten server-checked games with clocks, draw offers, resign, rematch, forfeit on disconnect | All ten in `/app`; seven public-state, turn-based games in phone mode.                         |
| Challenger picks the time control: presets from 1 min + 1 s to 30 min, or custom          | Custom controls in `/app`; presets in phone mode                                               |
| Five languages: English, Yorùbá, Hausa, Igbo, Naijá (Pidgin); profile with record         | Available in `/app` (translations awaiting native-speaker review)                              |
| Bounty escrow: hold invoice, settle on a win, cancel on a loss, draw or void              | Implemented for CKB testnet; phone mode is the public demo, `/app` is not deployed            |
| Fiber receipt with in-browser preimage check                                              | Implemented in server-backed code; phone mode publishes settlement proof with game events     |
| Wallet: balance, faucet over Fiber, personal deposit address with QR, on-chain withdrawal | Implemented in server-backed code; not part of the public phone-mode deployment              |
| Fair play: account-age bounty caps, engine-timing check, reports                          | `/app` (timing check is a heuristic); phone mode validates signed move replays                  |
| Players' wallets                                                                          | `/app`: hosted custodial Fiber nodes; `/play`: each phone runs its own testnet node            |
| Test CKB                                                                                  | Faucet tokens with no value                                                                    |

The repository includes end-to-end scripts for the server-backed testnet flows. They exercise
two test accounts against Fiber nodes and check balances ([`e2e/full-flow.mjs`](e2e/full-flow.mjs),
[`e2e/wallet.mjs`](e2e/wallet.mjs), [`e2e/deposit.mjs`](e2e/deposit.mjs),
[`e2e/all-boards.mjs`](e2e/all-boards.mjs)). Automated tests cover game rules, payment paths and
the server; see the test and load-test documentation for scope and results.

### 2. User flow and experience

The server-backed app code's challenge flow is:

1. **Pick a game and a bounty.** The amount presets and the account's cap are on screen.
2. **Share the link,** to one friend on WhatsApp or to the open board.
3. **The opponent opens it and accepts.** They see what they can win and that they risk nothing.
4. **The bounty locks:** the interface reports the Fiber hold-invoice status. Timing depends on the network.
5. **They play.** When the game ends, both see the result and the payment status, and the winner gets a link to the Fiber receipt.

The app has explicit pending and settlement states. Error details depend on the failing service and are shown in the interface.

<p align="center">
  <img src="docs/media/games.jpg" width="190" alt="Picking a game" />
  <img src="docs/media/chess.jpg" width="190" alt="A chess game in progress" />
  <img src="docs/media/paid.jpg" width="190" alt="Testnet bounty status after a Fiber payment" />
  <img src="docs/media/receipt.jpg" width="190" alt="The Fiber receipt with in-browser verification" />
</p>

### 3. Relevance to Fiber and CKB

Fiber isn't a payment button bolted on: the product _is_ a Fiber escrow. It uses:

- **Hold invoices as escrow:** `new_invoice` with a referee-chosen payment hash, then `settle_invoice` or `cancel_invoice` depending on who won.
- **Payments and routing:** `send_payment` goes through the configured testnet hub; `get_payment` and `get_invoice` check payment state, while `list_channels` and `node_info` inspect channel and node status.
- **Fiber and on-chain wallet flows:** testnet credits and node-to-node payments use Fiber; on-chain deposits and withdrawals use CKB transactions.
- **CKB on-chain in the server-backed code:** a personal deposit address per player (checked periodically and credited after confirmations) and withdrawals to the player's own address, built with the [CCC SDK](https://github.com/ckb-devrel/ccc).
- **JoyID passkey sign-in (planned):** connect a passkey identity to the future server-backed
  experience and remote matchmaking.

Fiber is designed for conditional off-chain payments; this demo uses hold invoices for bounty
escrow instead of an on-chain transaction for every game.

### 4. Technical soundness

The following safeguards and test results describe the server-backed code path. They do not mean
the phone-mode browser node has reliable crash recovery; that remains a testnet limitation.

- Bounty state changes use conditional database updates to prevent the same transition from being applied twice.
- Payment timeout handling checks Fiber payment and invoice state before deciding whether to retry, settle or cancel.
- The server-backed referee encrypts the preimage at rest with AES-256-GCM.
- The server-backed game service persists moves and includes restart recovery and payout retry logic.
- The configured server-backed flow limits games to two hours and creates hold invoices with a three-hour lifetime.

The project records security reviews and corresponding fixes in [docs/SECURITY.md](docs/SECURITY.md).
In a load test on one Windows laptop, all 500 simultaneous games completed in the 1,000-account
scenario. In the 2,500-game scenario the single server process was overloaded and only 422 games
finished within the three-minute test limit; the recorded games had no wrong outcomes. Fiber was
simulated in the load test, so these results are not a production-capacity guarantee
([docs/STRESS-TEST.md](docs/STRESS-TEST.md)).

<details>
<summary><strong>Try to break it: what happens when…</strong></summary>
<br />

These behaviors apply to the server-backed code path:

- **A player disconnects?** The server gives them time to reconnect before applying its forfeit rule ([`games/server.ts`](apps/server/src/games/server.ts#L244)).
- **Two people accept one bounty?** A conditional database update allows only one acceptance ([`accept`](apps/server/src/bounties/service.ts#L267)).
- **The server restarts mid-game?** The server has move persistence, game resume and payout retry logic ([`resume`](apps/server/src/games/server.ts#L386), [`retryPayouts`](apps/server/src/bounties/service.ts#L571)).
- **Who operates the wallets?** The server-backed app uses hosted custodial Fiber nodes. Phone mode instead runs each player's node in their browser.
- **Someone uses a chess engine?** The server uses a move-timing heuristic; it is not proof that a player did or did not use an engine.

</details>

### 5. User friendliness

- **Phone mode needs no account sign-in:** each player starts a local browser node. JoyID passkey
  sign-in is planned with the persistent-server experience for online play from any distance.
- **Installable from the browser,** with no app store. The Fiber node and 3D chessboard are loaded separately from the initial phone-mode screen.
- **In your own language:** the server-backed app code includes English, Yorùbá, Hausa, Igbo and Naijá (Pidgin); translations still need native-speaker review. Phone mode currently uses English copy.
- **Your time, your game:** the server-backed app code supports clock presets and custom controls; phone mode offers presets.
- **Games:** the server-backed app code includes ten games; phone mode includes seven public-state games. Each game's rules are in [docs/rules/](docs/rules/).
- **Plain language in the common flow:** the interface uses statuses such as "Locked", "Paid" and "Returned"; the receipt can show technical payment details.
- **Built for phones** on mobile data: a dark, high-contrast UI, tap or drag to move, and a chess board laid out like the one players know from chess.com.

### 6. Market viability

**Market signals, not proof of demand:** DataReportal estimates 109 million internet users and
47.8 million social-media user identities in Nigeria in late 2025. Chainalysis ranks Nigeria third
in its 2026 grassroots crypto-adoption index. These signals support mobile distribution and crypto
familiarity, but they do not establish the number of adults who play these games, will stake money,
or want to run a Fiber node. See the [market research and validation plan](docs/MARKET-STRATEGY.md).

**Positioning:** familiar peer-to-peer skill challenges, with Fiber settlement instead of a
house-banked product. That positioning does not decide the legal classification of games with
stakes or prizes; get jurisdiction-specific advice before a mainnet launch.

**Business model hypothesis:** a transparent fee on settled paid bounties (currently planned at
2–3%, with free play remaining free), sponsored tournaments and branded community challenges.
Validate willingness to pay before treating this as a forecast.

**Go-to-market hypothesis:** recruit small cohorts through campus and neighborhood game clubs,
local creators and WhatsApp challenge links. Lead with free play, then test whether social
challenges and weekly leagues bring people back; don't scale paid acquisition until retention is
measured.

### 7. Documentation quality

| Document                                                 | What's in it                                                    |
| -------------------------------------------------------- | --------------------------------------------------------------- |
| [docs/API.md](docs/API.md)                               | REST and WebSocket API, and the bounty state machine            |
| [docs/SECURITY.md](docs/SECURITY.md)                     | Threat model, every review finding and fix, production settings |
| [docs/STRESS-TEST.md](docs/STRESS-TEST.md)               | Server load-test method, results and limits                     |
| [docs/DECISIONS.md](docs/DECISIONS.md)                   | Every technical decision and why it was made                    |
| [docs/DESIGN.md](docs/DESIGN.md)                         | The design system                                               |
| [docs/rules/](docs/rules/)                               | The rules of all ten games                                      |
| [docs/SPIKE-BROWSER-NODE.md](docs/SPIKE-BROWSER-NODE.md) | Running a Fiber node in the browser, tested on a real phone     |
| [docs/DEPLOY-PHONE-MODE.md](docs/DEPLOY-PHONE-MODE.md)   | Free-tier Vercel phone-mode deployment                          |
| [deploy/README.md](deploy/README.md)                     | Full server-backed deployment on an Ubuntu VPS                  |
| [docs/MARKET-STRATEGY.md](docs/MARKET-STRATEGY.md)       | Market evidence, validation plan and go-to-market strategy      |
| [infra/fiber/README.md](infra/fiber/README.md)           | Running and funding the Fiber testnet nodes                     |

### 8. Practical usefulness

The product goal is to make the agreed testnet bounty outcome visible to both players. In phone
mode, the bounty is held in the opponent's Fiber node and the referee attempts settlement or
cancellation after the result. The server-backed app uses hosted custodial wallet nodes, so its
wallet model is different.

Testnet CKB has no real-world value, and the current product does not process Naira payments.

### 9. Potential for further development

The live phone mode runs each player's Fiber node in their browser and supports peer-to-peer
testnet bounties. Its location-based nearby grouping uses a coarse geohash cell and its eight
neighbors (roughly 5–10 km); the app also lists other players seen online through Nostr and
provides a Challenge action for them. The current code does not enforce a strict 5 km maximum.
Online play depends on both browsers and relay availability; paid bounties also depend on Fiber
connectivity. The separate server-backed `/app` code uses hosted wallet nodes. Phone mode supports
seven games that can be replayed from public, signed moves; Battleship needs hidden information,
Rock-Paper-Scissors needs simultaneous choices, and Ludo needs trustworthy dice rolls, so those
remain in the server-backed app.

The browser node is **not a background service**. Closing the tab stops its JavaScript process, and mobile browsers may pause a background tab. Fiber channel state recovery after an unexpected shutdown is not reliable enough for real funds; phone mode is testnet-only. A service worker/PWA cannot guarantee that a Fiber node stays alive after the browser is closed. Reliable background operation would require a native mobile app with OS-managed background execution and a tested channel-state recovery path, or a hosted node.

### Product roadmap

Mainnet and fiat access are gated on safety, partner availability and regulatory review. These are
future goals, not features currently available in the live testnet demo.

| Phase | Roadmap | Why it matters | Gate |
| --- | --- | --- | --- |
| 1. Safe mainnet foundation | Reliable Fiber-node backups and channel recovery; independent security review; incident and support procedures; clear self-custody versus hosted-wallet choices | Protects players and funds before real value is involved | No mainnet bounties until shutdown recovery and security risks are addressed |
| 2. Daily reason to return | Free daily chess tactics/Ayo challenges, opt-in streaks, skill ratings and cosmetic badges; fast, low-data play | Builds repeat use without requiring a wager or putting money behind a streak | Measure day-1/day-7/day-30 retention and repeat games; keep rewards non-financial |
| 3. Persistent servers, JoyID and remote play | Deploy the server-backed experience with JoyID passkey sign-in and matchmaking so players can find and play each other from any distance | Adds account-based access and reliable server coordination for remote matches | Deploy and monitor persistent API, WebSocket, database and Fiber services; validate account recovery, privacy, uptime and support |
| 4. Local communities | Campus and neighborhood clubs, shareable challenge links, weekly leagues, spectators and sponsor-funded tournament prize pools settled over Fiber | Turns friend-to-friend play into recurring events and brings in new players | Pilot with real clubs; track invite-to-game conversion and returning teams |
| 5. Naira-to-CKB and CKB-to-Naira access | Let players buy CKB with Naira and cash out CKB through a regulated third-party on/off-ramp partner, with transparent quotes, fees and settlement status | Removes a major onboarding step for the target market and gives new users a path into CKB | Partner, liquidity, KYC/AML, consumer-protection and Nigerian legal review required; BeatMe is not a bank or exchange |
| 6. Regional expansion | Native-speaker-reviewed Yoruba, Hausa, Igbo and Naijá; more local games; fair hidden-information and verifiable-randomness protocols for Battleship, RPS and Ludo | Makes the product feel local while preserving fair play across more game types | Validate each game protocol and localization with players before launch |
| 7. Mainnet launch and growth | Limited, monitored launch; opt-in notifications and community calendars; publish product and payment metrics | Scales only after the product is safe and players return | Report active players, retention, completed matches, new CKB funded, Fiber payment volume, fees, disputes and cash-outs separately |

Fiber payment volume is not the same as on-chain transaction volume or net CKB bought on the
market: channel liquidity can be reused, and price impact is not guaranteed. The product will report
those measures separately rather than presenting gross payment volume as new market inflow.

## Check a testnet payout example

This example records a 10 CKB chess bounty on CKB testnet, played on 6 December 2026. Testnet CKB
has no real-world value; the times below are from this single run and are not a latency guarantee.

| Step                                        | Fiber status | Time (UTC)   |
| ------------------------------------------- | ------------ | ------------ |
| Hold invoice created on the opponent's node | `Open`       | 15:31:35.457 |
| Challenger pays it through the hub          | `Created`    | 15:31:35.580 |
| Payment held: **10 CKB locked**             | `Received`   | 15:31:35.870 |
| Opponent wins, the referee settles          | `Paid`       | 15:31:38.607 |
| Challenger's node confirms the payment      | `Success`    | 15:31:38.624 |

The referee reveals the secret only after the game, so anyone can check it is the one the money was locked to:

```sh
node -e "console.log(require('crypto').createHash('sha256').update(Buffer.from('ad9ff0be03559fd04792eed29ef3751762340332f5e12ee9dc5e03b3f968c8d7','hex')).digest('hex'))"
```

You should get `9f9abbd1036251d2003f89962f25eb58cc82ddef137cb9447e61fda42f652d77`, the payment hash of the invoice. That secret, and nothing else, could release the money.

## Architecture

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

| Package                                        | What it is                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)                         | The React PWA: landing page, Games, Wallet and Profile tabs, ten boards, i18n   |
| [`apps/server`](apps/server)                   | Fastify API, wallet and bounty services, referee and WebSocket game server; public deployment and JoyID sign-in are roadmap items |
| [`packages/games`](packages/games)             | The ten game modules: rules, legal moves, hidden-information views              |
| [`packages/engine`](packages/engine)           | The interface every game implements, and the single move pipeline               |
| [`packages/shared`](packages/shared)           | Types and schemas shared by server and app, and the bounty state machine        |
| [`infra/fiber`](infra/fiber)                   | Scripts that run the Fiber testnet nodes                                        |
| [`spikes/fiber-browser`](spikes/fiber-browser) | Browser Fiber-node prototype and recovery limitations                           |

## Team

| Name | Role | Contact |
| ---- | ---- | ------- |
|      |      |         |
|      |      |         |
|      |      |         |

## Try phone mode online

Open [BeatMe Phone Mode](https://beatme-phone-mode.vercel.app/play) on an HTTPS-capable mobile
browser. The player's Fiber node runs in the browser; public Nostr relays handle player discovery
and game events, and a stateless Vercel Edge Function referees bounty claims. Location-based
nearby labels cover a coarse cell and neighboring cells (roughly 5–10 km). The separate online
list can include players outside that area, and the current code does not enforce a 5 km challenge
limit. On first use, the app explains how to start the node, claim at least 400 test CKB from the
Nervos faucet, and open a channel. Keep the tab open while the node or an active game is in use;
the node cannot reliably continue after the tab is closed or suspended.

This free-tier deployment is phone mode only. The hosted `/app` wallet and game server still need
persistent infrastructure. It uses CKB testnet and public third-party services, so free-tier
quotas and service availability apply. See [the phone-mode deployment guide](docs/DEPLOY-PHONE-MODE.md)
for setup and redeployment, or the [full server deployment guide](deploy/README.md) for `/app`.

## Run it locally

You need Node.js 24 and pnpm 11. No Docker.

```sh
pnpm install
cp apps/server/.env.example apps/server/.env        # fill in PREIMAGE_KEY; TREASURY_PRIVATE_KEY enables withdrawals and deposits

pnpm fiber start                                    # the Fiber testnet nodes (hub + wallets)
pnpm --filter @beatme/server db:start               # PostgreSQL 17, in another terminal
pnpm dev                                            # API on :4000, app on :5173
```

Open http://localhost:5173 and choose **Use a test wallet**. JoyID sign-in and persistent-server
matchmaking for players connecting from any distance are future roadmap features.
[infra/fiber/README.md](infra/fiber/README.md) explains funding the nodes.

| Command                                                         | What it does                                                              |
| --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `pnpm check`                                                    | Formatting, lint, types, all tests and the production build               |
| `pnpm test`                                                     | All automated tests                                                       |
| `node e2e/full-flow.mjs`                                        | Server-backed CKB testnet browser flow (needs services running and `vite preview`) |
| `pnpm --filter @beatme/server stress:server` then `stress:load` | The load test                                                             |

---

<p align="center">
  Built for the Fiber Network <em>Show Me the Use Case</em> hackathon, December 2026. CKB testnet only: test CKB has no value.<br />
  Chess pieces by Cburnett (CC BY-SA 3.0). See <a href="docs/CREDITS.md">docs/CREDITS.md</a>.
</p>
