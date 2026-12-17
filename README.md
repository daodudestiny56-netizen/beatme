<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

Two friends at a campus games night sit down for Ayo. One offers a testnet CKB bounty for anyone who can beat them. The other accepts on their phone. Fiber holds the challenge payment while they play. If the opponent wins, the referee checks the signed game history and releases the secret needed to collect. If the challenger wins, the bounty returns to them.

## At a local games night

Picture two friends at a Lagos campus games night. One knows Ayo as the wooden board with two rows of six pits. On BeatMe they can sow those same seeds on a phone. Before offering a bounty, both can check the Oware Abapa rules this board uses. Friends who grew up playing draughts can choose checkers. Players can choose English, Nigerian Pidgin, Yoruba, Igbo or Hausa in the language picker. [Read the Ayo rules](docs/rules/ayo.md).

For a 100 test CKB challenge, check My node on both phones. A new node needs 500 test CKB for the configured 400 CKB channel. The receive-capacity button sends the shortfall to the hub. The challenger needs 101 CKB of spendable capacity including the fee allowance, and the opponent needs room to receive 100 CKB.

Future releases will add games chosen by local clubs, hosted rooms for long-distance play, and a planned naira-to-CKB purchase flow for eligible adult bounty players. [Roadmap](ROADMAP.md).

**Try it with a friend.** Open Phone Mode on two devices, find each other in Near you, and start a free challenge. For a bounty match, check My node on both devices first. The challenger needs outgoing channel capacity and the opponent needs room to receive. Keep both phones online through settlement. Testnet CKB has no cash value.

[Technical overview](TECHNICAL.md) ? [Roadmap](ROADMAP.md) ? [Local launch plan](GO_TO_MARKET.md)

<p align="center">
  <strong>Live CKB testnet demo: <a href="https://beatme-phone-mode.vercel.app/play">Open BeatMe Phone Mode</a></strong><br />
  <a href="https://drive.google.com/file/d/1ctTDj73i0odsWHDtMR8Y4S5tT0tuH7BU/view?usp=sharing">Watch the demo video</a><br />
  <a href="docs/DEPLOY-PHONE-MODE.md">Deploy phone mode</a> Â·
  <a href="deploy/README.md">Deploy the full app</a>
</p>

<p align="center">
  <strong>Challenge. Play. Verify a Fiber testnet bounty.</strong><br />
  BeatMe is a mobile-first game demo using optional CKB testnet bounties on <a href="https://github.com/nervosnetwork/fiber">Fiber Network</a>.<br />
  Testnet CKB has no real-world value. Settlement depends on both nodes and network availability.
</p>

<p align="center">
  <a href="#try-phone-mode">Try the demo</a> Â·
  <a href="#verify-a-testnet-payout">Verify a testnet payout</a> Â·
  <a href="#product-roadmap">Product roadmap</a> Â·
  <a href="#run-server-backed-app-locally">Run it locally</a>
</p>

<p align="center">
  <img src="docs/media/board.svg" width="420" alt="A chessboard playing a game by itself: Morphy's Opera Game, Paris 1858" />
  <br />
  <sub>The board plays itself: Morphy's Opera Game (Paris, 1858), on the same board and pieces as the app.</sub>
</p>

---

## Table of contents

- [Live demo and deployment paths](#live-demo-and-deployment-paths)
- [Try phone mode](#try-phone-mode)
- [What is live and what is planned](#what-is-live-and-what-is-planned)
- [What this demo proves](#what-this-demo-proves)
- [How a bounty works](#how-a-bounty-works)
- [Verify a testnet payout](#verify-a-testnet-payout)
- [What the repository contains](#what-the-repository-contains)
- [Server-backed architecture](#server-backed-architecture)
- [Why Fiber and CKB](#why-fiber-and-ckb)
- [Technical proof and limitations](#technical-proof-and-limitations)
- [Player experience](#player-experience)
- [Market and retention case](#market-and-retention-case)
- [Limitations and roadmap](#limitations-and-roadmap)
- [Documentation](#documentation)
- [Deployment guides](#deployment-guides)
- [Run server-backed app locally](#run-server-backed-app-locally)

## Live demo and deployment paths

The live link above opens **phone mode** (`/play`) on CKB testnet. The PWA uses public Nostr
relays for player discovery and game events; each player's Fiber node runs in their browser for
bounty play, and a stateless Vercel Edge Function referees bounty claims. The location-based
"nearby" label uses a coarse cell and neighboring cells (roughly 5â€“10 km); the separate online
list can include players outside that area. The current code does not enforce a strict 5 km limit
on challenges.

The separate **server-backed app** (`/app`) contains the ten-game experience, hosted wallet and
bounty services, and on-chain deposit and withdrawal flows. It is **not included in the free
Vercel phone-mode deployment** and needs persistent servers, PostgreSQL and Fiber nodes. JoyID
sign-in and server-backed matchmaking for players connecting from any distance are future
roadmap features for this deployment, not features of the live phone-mode demo.

| Deployment path        | What runs                                                                                            | Cost and limitations                                                                                                       |
| ---------------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Phone mode             | Static PWA and stateless referee on Vercel; browser-run Fiber nodes for bounty play; Nostr relays handle discovery and game events | Free-tier deployment while within provider quotas; CKB testnet only; browser tab must stay open                            |
| Full server-backed app | Web app, Fastify API/WebSocket server, PostgreSQL, Fiber hub and hosted wallet nodes on one Ubuntu server                         | The included VPS deployment guide recommends 4 GB RAM and estimates about $10â€“25/month; not a reliable serverless workload |

## Try phone mode

1. Open [BeatMe Phone Mode](https://beatme-phone-mode.vercel.app/play) on two players' devices or
   browser profiles. Find an online player and send a free challenge; a funded channel isn't
   needed for free play.
2. To try a paid testnet bounty, start each player's browser node. Until automatic phone-node
   grants are configured on a persistent backend, claim at least 500 test CKB from the
   [Nervos faucet](https://faucet.nervos.org), then open a Fiber channel. Keep both tabs open while
   playing. Testnet CKB has no real-world value.

## What is live and what is planned

| Area                                    | Current status                                                                                                                                                                                                               |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public phone mode                       | Live at `/play`: seven public-state games, Nostr discovery, browser-run Fiber nodes for bounty play, and a stateless Vercel referee.                                                                                         |
| Bounties                                | CKB testnet only. The challenger offers the bounty; the other player risks none. Supported skill games can use Fiber hold invoices; Ludo is free-play only.                                                                  |
| Nearby play                             | Nearby labels group a coarse cell and neighboring cells (roughly 5â€“10 km). The online list may show players farther away, and the current code does not enforce a strict 5 km challenge limit.                               |
| Server-backed `/app`                    | Implemented in the repository, not included in the live Vercel deployment. It has ten games, hosted custodial wallet nodes, and on-chain deposit/withdrawal flows; it needs persistent servers, PostgreSQL, and Fiber nodes. |
| Automatic phone-node funding            | A one-time 500 test CKB grant flow is implemented, but not enabled on the public deployment. It needs a funded treasury, persistent API, API URL and Vercel origin allowlist. Until then, players use the official faucet.   |
| Offline practice                        | Live at `/play/practice`: play Chess, Draughts, Ayo or Connect Four against a local bot; the Connect Four daily challenge and device-only progress remain available. Cache the app shell before offline navigation.          |
| Cosmetic shop                           | Live at `/play/shop` as a local demo using fictional credits stored on-device. It does not use CKB, a wallet, a node, or a backend; demo purchases have no real value.                                                    |
| JoyID and persistent-server matchmaking | Future roadmap features, not live phone-mode features.                                                                                                                                                                       |
| Mainnet and Naira access                | Future goals gated on node/channel recovery, security, partner availability, and legal review. No Naira payments are currently processed.                                                                                    |
| Background node operation               | Not supported reliably: closing the tab stops its JavaScript process, and channel-state recovery is not ready for real funds.                                                                                                |

## What this demo proves

- **Browser-run Fiber nodes:** phone mode runs each player's Fiber node in their browser. The
  browser-node experiment documents real node-to-node invoice creation, hold, and settlement on
  testnet ([experiment and limitations](docs/SPIKE-BROWSER-NODE.md)).
- **Testnet bounty settlement:** a separate recorded run shows a 10 CKB testnet chess bounty being
  held and settled. The [payout example](#verify-a-testnet-payout) includes its statuses and a
  reproducible payment-hash check. This demonstrates one run, not guaranteed availability or
  settlement time for every match.
- **Load-test scope:** the server load test exercised simulated Fiber; its results measure the
  tested server/game workload, not Fiber throughput or production capacity
  ([method and results](docs/STRESS-TEST.md)).
- **Not included in this proof:** JoyID, persistent-server remote matchmaking, reliable background
  node operation, mainnet payments, and Naira conversion are future workâ€”not capabilities shown by
  the live phone-mode demo.

## The problem and product hypothesis

BeatMe tests whether people who already play familiar games value a simple way to challenge one
another and verify an optional bounty outcome. That's a product hypothesis, not proof of demand.
The public demo is a CKB testnet prototype, not a live-money gaming service; settlement timing
depends on the nodes and network. This describes the product mechanics, not the legal
classification of games with stakes or prizes.

## How a bounty works

The challenger may offer a testnet CKB bounty; the other player does not put up a bounty. In
phone mode, a supported skill-game bounty is held in the opponent's browser-run Fiber node. After
the result, the referee attempts to settle or cancel the invoice. The outcome depends on both
nodes and network availability. Ludo is free-play only.

The server-backed `/app` code uses hosted custodial wallet nodes. The diagram below describes
that server-backed testnet flow, not the live Vercel phone-mode deployment.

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

This separate recorded testnet run shows a 10 CKB chess bounty on 6 December 2026. Testnet CKB has
no real-world value; the times below are from this single run and are not a latency guarantee.

| Step                                        | Fiber status | Time (UTC)   |
| ------------------------------------------- | ------------ | ------------ |
| Hold invoice created on the opponent's node | `Open`       | 15:31:35.457 |
| Challenger pays it through the hub          | `Created`    | 15:31:35.580 |
| Payment held: **10 CKB locked**             | `Received`   | 15:31:35.870 |
| Opponent wins, the referee settles          | `Paid`       | 15:31:38.607 |
| Challenger's node confirms the payment      | `Success`    | 15:31:38.624 |

The referee reveals the secret only after the game, so anyone can check it is the one the money
was locked to:

```sh
node -e "console.log(require('crypto').createHash('sha256').update(Buffer.from('ad9ff0be03559fd04792eed29ef3751762340332f5e12ee9dc5e03b3f968c8d7','hex')).digest('hex'))"
```

You should get `9f9abbd1036251d2003f89962f25eb58cc82ddef137cb9447e61fda42f652d77`, the payment hash
of the invoice. This preimage is required to settle it; cancellation can return the held payment.

## What the repository contains

The separate server-backed `/app` code includes wallet funding, bounties, all ten games, Fiber
settlement, receipts, on-chain withdrawals and the testnet cosmetic-shop API. It is not part of the
live Vercel deployment.
Phone mode (`/play`) is the public testnet experience: seven public-state games, peer discovery,
and optional Fiber hold-invoice bounties for supported skill games.

| Capability | Server-backed `/app` code | Live phone mode `/play` |
| --- | --- | --- |
| Games | Ten games, including hidden-information and simultaneous-choice games | Seven public-state games with signed move replay |
| Time controls | Presets and custom controls | Presets |
| Languages | English, YorÃ¹bÃ¡, Hausa, Igbo and NaijÃ¡; translations need native-speaker review | English copy |
| Wallets | Hosted custodial Fiber nodes; deposit/withdrawal code | Each player's browser-run testnet node; no BeatMe-hosted wallet |
| Receipts and fair play | Fiber receipt with preimage check; account-age bounty caps and engine-timing heuristic | Settlement proof in game events; signed move replay validation |
| Sign-in and matchmaking | JoyID and persistent remote matchmaking are roadmap features | No account sign-in; Nostr-based discovery |

<p align="center">
  <img src="docs/media/games.jpg" width="190" alt="Picking a game" />
  <img src="docs/media/chess.jpg" width="190" alt="A chess game in progress" />
  <img src="docs/media/paid.jpg" width="190" alt="Testnet bounty status after a Fiber payment" />
  <img src="docs/media/receipt.jpg" width="190" alt="The Fiber receipt with in-browser verification" />
</p>

The server-backed challenge flow lets a player choose a game and bounty, share an invitation,
and have the opponent accept without risking a bounty of their own. Its interface reports the
hold-invoice and settlement states; timing depends on the network.

## Server-backed architecture

This diagram describes the `/app` code path, not the live public Vercel deployment. Phone mode
uses a static PWA, browser-run Fiber nodes for bounty play, public Nostr relays, and a stateless
Vercel Edge Function.

```mermaid
flowchart LR
    subgraph Phone["Player's phone or laptop"]
        PWA["BeatMe PWA<br/>React Â· Vite Â· Tailwind"]
        Joy["Future: JoyID passkey"]
    end
    subgraph Server["Server-backed app code Â· Node.js (not in public deployment)"]
        API["Fastify REST API<br/>auth Â· wallet Â· bounties"]
        WS["Game server<br/>WebSocket Â· referee"]
        Games["Game modules<br/>10 games, one interface"]
        DB[("PostgreSQL<br/>Drizzle")]
    end
    subgraph Fiber["Fiber Network Â· CKB testnet"]
        Hub["Hub node"]
        Wallets["Hosted wallet nodes<br/>one per player"]
    end
    CKB[("CKB testnet<br/>deposits Â· withdrawals")]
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

| Package | What it is |
| --- | --- |
| [`apps/web`](apps/web) | The React PWA: landing page, Games, Wallet and Profile tabs, ten server-backed boards, and i18n |
| [`apps/server`](apps/server) | Fastify API, wallet and bounty services, referee, and WebSocket game server; not in the public deployment |
| [`packages/games`](packages/games) | Ten game modules: rules, legal moves, and hidden-information views |
| [`packages/engine`](packages/engine) | The interface every game implements and the shared move pipeline |
| [`packages/shared`](packages/shared) | Types and schemas shared by the server and app, including the bounty state machine |
| [`infra/fiber`](infra/fiber) | Scripts that run the Fiber testnet nodes |
| [`spikes/fiber-browser`](spikes/fiber-browser) | Browser Fiber-node prototype and recovery limitations |

## Why Fiber and CKB

For paid challenges, Fiber is the settlement layer rather than an add-on wallet button. The flow
uses:

- **Hold invoices as escrow:** `new_invoice` with a referee-chosen payment hash, then `settle_invoice` or `cancel_invoice` depending on who won.
- **Payments and routing:** `send_payment` goes through the configured testnet hub; `get_payment` and `get_invoice` check payment state, while `list_channels` and `node_info` inspect channel and node status.
- **Fiber and on-chain wallet flows:** testnet credits and node-to-node payments use Fiber; on-chain deposits and withdrawals use CKB transactions.
- **CKB on-chain in the server-backed code:** a personal deposit address per player (checked periodically and credited after confirmations) and withdrawals to the player's own address, built with the [CCC SDK](https://github.com/ckb-devrel/ccc).
- **JoyID passkey sign-in (planned):** connect a passkey identity to the future server-backed
  experience and remote matchmaking.

Fiber is designed for conditional off-chain payments; this demo uses hold invoices for bounty
escrow instead of an on-chain transaction for every game.

## Technical proof and limitations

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

End-to-end scripts cover server-backed testnet flows using two test accounts and Fiber nodes:
[`e2e/full-flow.mjs`](e2e/full-flow.mjs), [`e2e/wallet.mjs`](e2e/wallet.mjs),
[`e2e/deposit.mjs`](e2e/deposit.mjs), and [`e2e/all-boards.mjs`](e2e/all-boards.mjs).
Automated tests also cover game rules, payment paths, and server behavior.

<details>
<summary><strong>Try to break it: what happens whenâ€¦</strong></summary>
<br />

These behaviors apply to the server-backed code path:

- **A player disconnects?** The server gives them time to reconnect before applying its forfeit rule ([`games/server.ts`](apps/server/src/games/server.ts#L244)).
- **Two people accept one bounty?** A conditional database update allows only one acceptance ([`accept`](apps/server/src/bounties/service.ts#L267)).
- **The server restarts mid-game?** The server has move persistence, game resume and payout retry logic ([`resume`](apps/server/src/games/server.ts#L386), [`retryPayouts`](apps/server/src/bounties/service.ts#L571)).
- **Who operates the wallets?** The server-backed app uses hosted custodial Fiber nodes. Phone mode instead runs each player's node in their browser.
- **Someone uses a chess engine?** The server uses a move-timing heuristic; it is not proof that a player did or did not use an engine.

</details>

## Player experience

- **No account in phone mode:** free matches need no sign-in or funded channel; paid bounties use
  each player's browser node. JoyID passkey sign-in is planned with persistent-server matchmaking.
- **Installable from the browser,** with no app store. The Fiber node and 3D chessboard are loaded separately from the initial phone-mode screen.
- **In your own language:** the server-backed app code includes English, YorÃ¹bÃ¡, Hausa, Igbo and NaijÃ¡ (Pidgin); translations still need native-speaker review. Phone mode currently uses English copy.
- **Your time, your game:** the server-backed app code supports clock presets and custom controls; phone mode offers presets.
- **Games:** the server-backed app code includes ten games; phone mode includes seven public-state games. Each game's rules are in [docs/rules/](docs/rules/).
- **Plain language in the common flow:** the interface uses statuses such as "Locked", "Paid" and "Returned"; the receipt can show technical payment details.
- **Built for phones:** a dark, high-contrast UI, tap or drag to move, and a familiar chessboard layout.

## Market and retention case

**Market signals, not proof of demand:** DataReportal estimates 109 million internet users and
47.8 million social-media user identities in Nigeria in late 2025. Chainalysis ranks Nigeria third
in its 2026 grassroots crypto-adoption index. These signals support mobile distribution and crypto
familiarity, but they do not establish the number of adults who play these games, will stake money,
or want to run a Fiber node. See the [market research and validation plan](docs/MARKET-STRATEGY.md).

**Positioning:** familiar peer-to-peer skill challenges, with Fiber settlement instead of a
house-banked product. That positioning does not decide the legal classification of games with
stakes or prizes; get jurisdiction-specific advice before a mainnet launch.

**Business model hypothesis:** a transparent fee on settled paid bounties (currently planned at
2â€“3%, with free play remaining free), sponsored tournaments and branded community challenges.
Validate willingness to pay before treating this as a forecast.

**Go-to-market hypothesis:** recruit small cohorts through campus and neighborhood game clubs,
local creators and WhatsApp challenge links. Lead with free play, then test whether social
challenges and weekly leagues bring people back; don't scale paid acquisition until retention is
measured. See the [market research and validation plan](docs/MARKET-STRATEGY.md).

## Limitations and roadmap

Online play depends on both browsers and Nostr relay availability; paid bounties also depend on
Fiber connectivity. Phone mode supports seven games that can be replayed from public, signed
moves. Battleship needs hidden information, Rock-Paper-Scissors needs simultaneous choices, and
Ludo needs trustworthy dice rolls; those games remain in the server-backed app. The repository also
contains offline bot practice for Chess, Draughts, Ayo, and Connect Four; its progress stays on the
device. The phone-mode cosmetic shop is a local demo using fictional credits, not CKB or real money.
An optional sponsored testnet grant flow is implemented for browser nodes, but needs a funded,
persistent API and is not enabled on the public deployment.

The browser node is **not a background service**. Closing the tab stops its JavaScript process,
and mobile browsers may pause a background tab. Channel-state recovery after an unexpected
shutdown is not reliable enough for real funds, so phone mode is testnet-only. A service worker/PWA
cannot guarantee that a Fiber node stays alive after the browser is closed. Reliable background
operation would require a native mobile app with OS-managed background execution and a tested
channel-state recovery path, or a hosted node.

### Product roadmap

Mainnet and fiat access are gated on safety, partner availability and regulatory review. These are
future goals, not features currently available in the live testnet demo.

| Phase                                        | Roadmap                                                                                                                                                                                             | Why it matters                                                                            | Gate                                                                                                                               |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1. Safe mainnet foundation                   | Reliable Fiber-node backups and channel recovery; independent security review; incident and support procedures; clear self-custody versus hosted-wallet choices                                     | Protects players and funds before real value is involved                                  | No mainnet bounties until shutdown recovery and security risks are addressed                                                       |
| 2. Daily reason to return                    | Live offline bot matches for Chess, Draughts, Ayo and Connect Four, a daily Connect Four challenge and local progress; expand with daily puzzles and non-financial cosmetics                     | Builds repeat use without requiring a wager or putting money behind a streak              | Measure day-1/day-7/day-30 retention and repeat games; keep streaks and rewards non-financial                                    |
| 3. Persistent servers, JoyID and remote play | Deploy the server-backed experience with JoyID passkey sign-in and matchmaking so players can find and play each other from any distance                                                            | Adds account-based access and reliable server coordination for remote matches             | Deploy and monitor persistent API, WebSocket, database and Fiber services; validate account recovery, privacy, uptime and support  |
| 4. Local communities                         | Campus and neighborhood clubs, shareable challenge links, weekly leagues, spectators and sponsor-funded tournament prize pools settled over Fiber                                                   | Turns friend-to-friend play into recurring events and brings in new players               | Pilot with real clubs; track invite-to-game conversion and returning teams                                                         |
| 5. Naira-to-CKB and CKB-to-Naira access      | Let players buy CKB with Naira and cash out CKB through a regulated third-party on/off-ramp partner, with transparent quotes, fees and settlement status                                            | Removes a major onboarding step for the target market and gives new users a path into CKB | Partner, liquidity, KYC/AML, consumer-protection and Nigerian legal review required; BeatMe is not a bank or exchange              |
| 6. Regional expansion                        | Native-speaker-reviewed Yoruba, Hausa, Igbo and NaijÃ¡; more local games; fair hidden-information and verifiable-randomness protocols for Battleship, RPS and Ludo                                   | Makes the product feel local while preserving fair play across more game types            | Validate each game protocol and localization with players before launch                                                            |
| 7. Mainnet launch and growth                 | Limited, monitored launch; opt-in notifications and community calendars; publish product and payment metrics                                                                                        | Scales only after the product is safe and players return                                  | Report active players, retention, completed matches, new CKB funded, Fiber payment volume, fees, disputes and cash-outs separately |

Fiber payment volume is not the same as on-chain transaction volume or net CKB bought on the
market: channel liquidity can be reused, and price impact is not guaranteed. The product will report
those measures separately rather than presenting gross payment volume as new market inflow.

## Documentation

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

## Deployment guides

The public Vercel deployment contains phone mode only. It uses CKB testnet and public third-party
services, so provider quotas and service availability apply. The hosted `/app` wallet and game
server need persistent infrastructure.

- [Deploy phone mode on Vercel](docs/DEPLOY-PHONE-MODE.md)
- [Deploy the full server-backed app on an Ubuntu VPS](deploy/README.md)

## Run server-backed app locally

These commands start the server-backed `/app` code, not the live public phone-mode deployment.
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
| `node e2e/phone-mode.mjs free`                                  | Phone-mode UI flow in two Windows Chrome profiles; needs `vite preview` on :4173 and the referee on :8787 |
| `node e2e/phone-mode.mjs paid`                                  | Same flow with testnet bounties; also needs funded nodes and open channels |
| `pnpm --filter @beatme/server stress:server` then `stress:load` | The load test                                                             |

---

<p align="center">
  Built for the Fiber Network <em>Show Me the Use Case</em> hackathon, December 2026. CKB testnet only: test CKB has no value.<br />
  Chess pieces by Cburnett (CC BY-SA 3.0). See <a href="docs/CREDITS.md">docs/CREDITS.md</a>.
</p>
