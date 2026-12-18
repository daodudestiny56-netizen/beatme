<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

“Beat me at Ayo and I’ll give you a prize.” BeatMe lets two friends take that challenge on their phones. They can find each other at a games night, agree on the rules and play for free. If one offers a bounty, Fiber holds it during the match so the winner can collect without asking the host to hold the money.

**[Play BeatMe](https://beatme-phone-mode.vercel.app/play) · [Watch Kunle and Ama play for 10 test CKB](https://drive.google.com/file/d/1ctTDj73i0odsWHDtMR8Y4S5tT0tuH7BU/view?usp=sharing) · [Watch two people play live](https://drive.google.com/file/d/1S6EjMV8uA3AvN-nrmHQIsQo-s0q9i9YF/view?usp=drivesdk) · [Check the payout receipt](#verify-a-testnet-payout)**

[Try it](#try-phone-mode) · [Games and community](#a-games-night-in-lagos) · [System design](#how-a-bounty-works) · [Testing](#what-we-tested) · [Market](#who-would-pay) · [Roadmap](#product-roadmap) · [Team](#team) · [Local setup](#run-server-backed-app-locally)

## Judge quick start

**One device:** open [BeatMe Phone Mode](https://beatme-phone-mode.vercel.app/play), choose **Offline practice**, select Ayo, read the rules and press **Continue**. This starts a complete game without funding or location permission.

New visitors see three plain-language choices before any technical setup: **Play now** starts free practice, **Challenge a friend** creates a one-hour share link, and **Find someone nearby** opens local player discovery. Wallets, nodes and Fiber channels only appear when a player chooses to play for a bounty.

**Two devices:** open the link on two phones or separate Chrome profiles. Choose different names, open **Near you**, and tap **Find players near me**. On one device tap **Challenge**, choose Chess, choose **Free**, and send. On the other open **Games** and accept. Press **Continue** on both rules dialogs. Moves should arrive without refreshing.

**Challenge anyone:** from **Near you**, tap **Challenge anyone**, choose any phone-mode game and share the free invitation through WhatsApp, Telegram, SMS or the device share sheet. The recipient can open the link without location permission or an existing BeatMe account, choose a display name and accept. The link expires after one hour. The first version uses free play so a new player can experience the game before setting up a wallet.

**Fiber evidence:** watch the [demo video](https://drive.google.com/file/d/1ctTDj73i0odsWHDtMR8Y4S5tT0tuH7BU/view?usp=sharing) or the [live two-player recording](https://drive.google.com/file/d/1S6EjMV8uA3AvN-nrmHQIsQo-s0q9i9YF/view?usp=drivesdk), then inspect the [recorded payout](#verify-a-testnet-payout). The Kunle and Ama demo video uses test wallets and scripted moves; the live recording shows two people playing the game. The public interface and Fiber payment flow are live testnet functionality. Testnet CKB has no real-world value.

**Repository review:** start with [Technical implementation](TECHNICAL.md), [Security](#security-and-responsible-rollout), and [the team](#team). Planned or unverified work is labeled separately from recorded testnet evidence.

## A games night in Lagos

Two players can recognize the same wooden Ayo board and still disagree about a capture. At home, they can settle the question before sowing the first handful of seeds. At a campus event with six games underway, the captain may have missed the move and may also be holding the prize. BeatMe gives both players the rules up front, checks the moves and ties the prize to that match.

Our first audience is adults who already meet to play at campus clubs, cafés and community games nights in Nigeria. Ayo uses Oware Abapa, with two rows of six pits and four seeds in each pit at the start. Players who know draughts can choose that board. The interface offers English, Nigerian Pidgin, Yoruba, Igbo and Hausa. The detailed pre-game explanations are currently in English. Prize challenges are intended for the two adult participants. [Read the Ayo rules](docs/rules/ayo.md) · [Browse all boards](docs/rules/).

<p align="center">
  <img src="docs/media/board.svg" width="420" alt="A chessboard playing a game by itself: Morphy's Opera Game, Paris 1858" />
  <br />
  <sub>Replay Morphy's Opera Game (Paris, 1858), on the same board and pieces as the app.</sub>
</p>

## Try phone mode

| If you have…                           | What to do                                                                                                                                                                                                                                | What you should see                                                                                     |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| One phone                              | Open **Offline practice**, pick a game and read the rules. Tap **Maybe later** if the node guide opens first.                                                                                                                             | A board you can play against the computer. Free practice needs no funding.                              |
| Two phones or separate Chrome profiles | Choose distinct names. In **Near you**, share an approximate location or use **Online now**. Challenge your friend, choose **Free** and a clock. On the second device, open **Games**, accept and press **Continue** on both rule popups. | Each move appears on the other board. At the end, each player sees their own result.                    |
| A friend who has not opened BeatMe     | Tap **Challenge anyone**, choose one of the seven games and share the free link. The recipient opens it, accepts and continues through the rules popup.                                                                                   | The recipient joins without location permission or wallet setup. The invitation expires after one hour. |
| Two funded testnet channels            | Check **My node** on both devices. Choose a small prize such as 5 test CKB that the challenger can send and the opponent can receive. Keep both tabs open.                                                                                | The bounty locks before play. After settlement the result shows what happened to the payment.           |

For a new channel, phone mode starts the browser node when online. Fund its displayed address with 500 test CKB, then open the configured 400 CKB channel. Automatic grants require a configured treasury. A player can create receiving capacity by sending test CKB to the hub. For a 100 CKB prize, the challenger needs 101 CKB of spending capacity including the fee allowance, and the opponent needs room to receive 100 CKB. Testnet tokens have no cash value. [Open the app](https://beatme-phone-mode.vercel.app/play) · [Get test CKB](https://faucet.nervos.org).

## How a bounty works

Ada offers Tunde 10 test CKB. Tunde accepts without matching her stake. His node creates a Fiber hold invoice, and Ada’s node pays it through the hub. Nostr relays carry the signed game moves between phones. If Tunde wins, the referee replays the moves and releases the secret his node needs to settle the invoice. If Ada wins or the players draw, the invoice is cancelled and Ada gets the held amount back. The channel can serve their next match too. [Fiber Network](https://github.com/nervosnetwork/fiber).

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

In the film, Kunle offers a chess bounty, Ama accepts, declines his draw offer and wins. Watch her open the receipt. The footage uses the server-backed app, test wallets and scripted moves. The fingerprint scene illustrates planned passkey sign-in. The lock, payout and receipt verification used Fiber testnet. The timestamps below come from a recorded 10 CKB run on 6 December 2026.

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

Expected digest: `9f9abbd1036251d2003f89962f25eb58cc82ddef137cb9447e61fda42f652d77`. This receipt belongs to the recorded 10 CKB run. Since that recording, the team has verified the 100 CKB flow across four devices.

## What we tested

| Team-run test    | What we learned or changed                                                                                                                                                                                                |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live multiplayer | A phone could show a move before a relay accepted it. We added delivery confirmation and a retry. Two Chrome profiles then found each other, accepted a free challenge and reached the same checkmate without refreshing. |
| Payment outcomes | We recorded the 10 CKB payout above, a separate 5 CKB cancellation with funds returned, and have since verified the 100 CKB flow across four devices.                                                                     |
| Mobile setup     | A long hub-payment button overflowed on a narrow screen. We shortened its label, moved the explanation below it and tested touch feedback at widths from 320 to 430 pixels with a simulated payment.                      |

The cosmetic shop uses demo credits. The team also played real matches with 10 people between 17 and 18 December 2026. Those sessions are early validation rather than a representative market study. We are still measuring repeat play, independent host setup and paid organizer bookings. [Browser-node experiment](docs/SPIKE-BROWSER-NODE.md).

## Where the game runs

The public **/play** app uses React, TypeScript and Vite. Each browser runs a Fiber node through WebAssembly with `@nervosnetwork/fiber-js`. The CCC SDK derives the testnet address and reads its balance. Seven boards are available in phone mode: Ayo, draughts, chess, Connect Four, Ultimate Tic-Tac-Toe, Dots and Boxes, and Reversi. Discovery uses approximate location cells and public relays. Online multiplayer needs connectivity even when both players sit at the same table.

The separate **/app** implementation adds Battleship, Ludo and Rock-Paper-Scissors. It needs persistent services for hosted wallets and matches. The screenshots and architecture diagram below follow that implementation. [Technical overview](TECHNICAL.md).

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

| Package                                        | Responsibility                                                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [`apps/web`](apps/web)                         | The React PWA: landing page, Games, Wallet and Profile tabs, ten server-backed boards, and i18n           |
| [`apps/server`](apps/server)                   | Fastify API, wallet and bounty services, referee, and WebSocket game server; not in the public deployment |
| [`packages/games`](packages/games)             | Ten game modules: rules, legal moves, and hidden-information views                                        |
| [`packages/engine`](packages/engine)           | The interface every game implements and the shared move pipeline                                          |
| [`packages/shared`](packages/shared)           | Types and schemas shared by the server and app, including the bounty state machine                        |
| [`infra/fiber`](infra/fiber)                   | Scripts that run the Fiber testnet nodes                                                                  |
| [`spikes/fiber-browser`](spikes/fiber-browser) | Browser Fiber-node prototype and recovery limitations                                                     |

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

## Who would pay

Players already arrange matches in WhatsApp groups, play on a physical board and settle by cash or transfer. Chess.com, Lichess and standalone Ayo apps also give people places to play. Our opportunity is the organizer who wants familiar local rules, a record of each match and a prize the players can verify. The browser-node experiment makes that last step demonstrable today. The harder advantage to earn is a club network whose captains trust the rules enough to invite another club.

Our research so far is desk research and product testing. DataReportal provides context on internet access in Nigeria. US Chess reports roughly 1,300 affiliated organizations in one country for one game. Neither figure measures willingness to pay for BeatMe. Our working model assumes a host pays the local equivalent of US$5 for registration, brackets and published results at 12 events a year. These organizer tools and prices are proposals. [DataReportal](https://datareportal.com/reports/digital-2026-nigeria) · [US Chess](https://new.uschess.org/about).

| Planning estimate        | Assumption                                                                            | Illustrative annual event revenue |
| ------------------------ | ------------------------------------------------------------------------------------- | --------------------------------: |
| Total addressable market | 10,000 adult clubs, venues and independent hosts worldwide at $60 per year            |                          $600,000 |
| Serviceable market       | 500 reachable organizers in Nigeria and English-speaking diaspora communities         |                           $30,000 |
| Obtainable market        | 50 paying organizers by year two, assuming 200 qualified prospects and 25% conversion |                   $3,000 run rate |

At a hypothetical $2 in direct costs per $5 event, $3 remains for acquisition, development and overhead. We will measure actual support time, payment costs, hosting and recruitment spend. A second paid booking tells us more about sustainability than a first event subsidized by the team. Recurring venue subscriptions and sponsor-funded leagues could follow. A disclosed fee on settled real-value prizes is a later option where permitted.

## From one club to the next

Start with a Lagos captain sharing a link in the club’s WhatsApp group. Watch three adult pairs find each other and play a free round. Record time to first move and where they ask for help. Over four weeks, count who returns on another day without a reminder or token reward. Ask players who return to the physical board what they preferred. Then give the captain a short host guide and offer a second booking at a quoted local price. The next acquisition milestone is another club running a games night on that captain’s recommendation. [Launch plan](GO_TO_MARKET.md) · [Market research](docs/MARKET-STRATEGY.md).

For CKB, track first-time and repeat bounty payers and the sum actually paid to winners. For example, 20 clubs each producing five settled 10 CKB payouts would generate 1,000 CKB of weekly Fiber payment volume. This is an illustration. Count each payout once and report channel funding, refunds and fiat purchases separately. Game moves stay off-chain. Testnet and future mainnet figures belong in separate reports.

## Security and responsible rollout

A browser closing mid-match can interrupt channel recovery. A relay outage can delay moves and an underfunded channel can prevent settlement. Before real funds, we need an independent review of wallet key storage and the referee, and recovery tests that follow a disrupted payment to its final outcome. Signed moves identify the signing key. Detecting outside help such as a chess engine and resolving disputes require additional safeguards. Location sharing is optional, and public relays can retain the approximate area a player shares. [Security review](docs/SECURITY.md).

For real-value adult prizes in Lagos, we would seek local counsel on classification, licensing, age verification and responsible play. A fiat purchase flow also needs an appropriately authorized partner and advice on identity checks, disputes and refunds. We would review each jurisdiction before opening those features there. [Lagos gaming authority](https://lslga.org/faq/) · [SEC Nigeria](https://www.sec.gov.ng/our-mandate/regulation/rules-and-regulations/).

## Product roadmap

| Next step                                                                                        | Evidence we want before expanding                                                                                  |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Harden recovery after the verified 100 CKB payment and refund                                    | Both phones recover a consistent result after an interrupted connection and can account for the funds.             |
| Pilot local events and add club-selected boards and translated rules                             | A host runs a second event independently, and returning players agree on the rules.                                |
| Connect clubs across cities and countries using hosted rooms, invites and fixtures in local time | Two clubs complete a fixture, reconnect successfully and schedule another.                                         |
| Pilot local-currency purchases of CKB for eligible adults                                        | Confirm partner coverage, visible fees, deposits and refunds in each market. NGN, USD, EUR and GBP are candidates. |

Lagos gives us a first community to learn from. Chess and draughts give a diaspora club a way to join immediately, and its players can nominate the next regional game. [Full roadmap](ROADMAP.md).

## Team

| Team member        | Role                         |
| ------------------ | ---------------------------- |
| Daodu Destiny      | Full Stack Engineer          |
| Ryan James         | Games Designer               |
| Akinwamide Racheal | Product Manager              |
| Badejo Emmanuel    | Backend Developer and Tester |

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

| Command                                                         | What it does                                                                                              |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `pnpm check`                                                    | Formatting, lint, types, all tests and the production build                                               |
| `pnpm test`                                                     | All automated tests                                                                                       |
| `node e2e/full-flow.mjs`                                        | Server-backed CKB testnet browser flow (needs services running and `vite preview`)                        |
| `node e2e/phone-mode.mjs free`                                  | Phone-mode UI flow in two Windows Chrome profiles; needs `vite preview` on :4173 and the referee on :8787 |
| `node e2e/phone-mode.mjs paid`                                  | Same flow with testnet bounties; also needs funded nodes and open channels                                |
| `pnpm --filter @beatme/server stress:server` then `stress:load` | The load test                                                                                             |

## Developer references

To trace a disputed move, start with the rules for that board. To trace a held payment, follow the bounty state in the API. The deployment guides cover the infrastructure each version needs.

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
