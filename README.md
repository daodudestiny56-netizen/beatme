<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="BeatMe logo: a 3x3 board with a mint winning diagonal" />
</p>

<h1 align="center">BeatMe</h1>

<p align="center">
  <strong>Beat me. Get paid in seconds.</strong><br />
  Challenge anyone to the games we grew up playing, with a CKB bounty locked on <a href="https://github.com/nervosnetwork/fiber">Fiber Network</a>.<br />
  Beat the challenger and the bounty is yours the moment the game ends. Nobody holds the pot, not even us.
</p>

<p align="center">
  <a href="#how-a-bounty-works">How it works</a> ·
  <a href="#how-beatme-meets-the-judging-criteria">Judging criteria</a> ·
  <a href="#check-a-real-payout-yourself">Verify a payout</a> ·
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

## The idea

In Lagos, Abeokuta or Accra, the best Ayo or draughts player on the street plays for small stakes, and the loser is supposed to pay on the spot. Online, that breaks: you can't see the other person, and "I go send am tomorrow" is the end of it.

BeatMe fixes the trust problem with Fiber. A **challenger** puts up a bounty, say 10 CKB, and shares a link. Whoever accepts plays **for free**. Before the first move, the bounty is locked in a Fiber hold invoice. If the opponent wins, it's theirs within about a second of the final move. If the challenger wins or it's a draw, the lock is released and the money never left the challenger's wallet.

It's **bounties, not bets**. Only the challenger risks anything, and bounties are only allowed on games of skill: Ludo, a game of luck, is free play only.

## How a bounty works

The bounty never touches BeatMe's balance. It sits in a **hold invoice** on the opponent's Fiber node, and the referee (our server) only holds the secret that releases it.

<p align="center">
  <img src="docs/media/escrow.svg" width="880" alt="Animation: the challenger pays a hold invoice on the opponent's node through the hub; the payment is held during the game; if the opponent wins the referee reveals the secret and the opponent is paid, if the challenger wins the invoice is cancelled and the money returns" />
</p>

<details>
<summary><strong>The exact sequence of Fiber calls</strong></summary>
<br />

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

</details>

## How BeatMe meets the judging criteria

### 1. Functional completeness

Every step a player takes works end to end on CKB testnet, with real Fiber payments: sign in, fund the wallet, post a bounty, accept it, lock it, play, get paid, verify the receipt, withdraw on-chain.

|                                                                                           | Status                                                                            |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Sign in with JoyID (passkey), 18+ confirmation                                            | Live. Automated tests use the built-in testnet wallet instead of a phone passkey. |
| Ten server-checked games with clocks, draw offers, resign, rematch, forfeit on disconnect | Live                                                                              |
| Challenger picks the time control: presets from 1 min + 1 s to 30 min, or custom          | Live                                                                              |
| Five languages: English, Yorùbá, Hausa, Igbo, Naijá (Pidgin); profile with record         | Live (translations awaiting native-speaker review)                                |
| Bounty escrow: hold invoice, settle on a win, cancel on a loss, draw or void              | **Live on Fiber testnet**                                                         |
| Fiber receipt with in-browser preimage check                                              | Live                                                                              |
| Wallet: balance, faucet over Fiber, personal deposit address with QR, on-chain withdrawal | **Live on CKB testnet**                                                           |
| Fair play: account-age bounty caps, engine-timing check, reports                          | Live (the timing check is a heuristic)                                            |
| Players' wallets                                                                          | Fiber nodes hosted by us: custodial, and the app says so                          |
| Test CKB                                                                                  | Faucet tokens with no value                                                       |

Proof that it works, rather than a claim: browser scripts drive two real players through the UI against real Fiber nodes and check both balances to the shannon ([`e2e/full-flow.mjs`](e2e/full-flow.mjs), [`e2e/wallet.mjs`](e2e/wallet.mjs), [`e2e/deposit.mjs`](e2e/deposit.mjs), [`e2e/all-boards.mjs`](e2e/all-boards.mjs)), and 577 automated tests cover the rules, the money paths and the game server.

### 2. User flow and experience

One challenge is five steps for the challenger and three for the opponent:

1. **Pick a game and a bounty.** The amount presets and the account's cap are on screen.
2. **Share the link,** to one friend on WhatsApp or to the open board.
3. **The opponent opens it and accepts.** They see what they can win and that they risk nothing.
4. **The bounty locks while they watch:** "Hold invoice created", then "Challenger's node paid the invoice", in under half a second.
5. **They play.** When the game ends, both see the result and the payment status, and the winner gets a link to the Fiber receipt.

Every waiting state is visible ("Locking the bounty on Fiber", "Settling on Fiber…"), and every failure says what happened to the money. Nothing is left as a silent spinner.

<p align="center">
  <img src="docs/media/games.jpg" width="190" alt="Picking a game" />
  <img src="docs/media/chess.jpg" width="190" alt="A chess game in progress" />
  <img src="docs/media/paid.jpg" width="190" alt="The winner, paid over Fiber" />
  <img src="docs/media/receipt.jpg" width="190" alt="The Fiber receipt with in-browser verification" />
</p>

### 3. Relevance to Fiber and CKB

Fiber isn't a payment button bolted on: the product _is_ a Fiber escrow. It uses:

- **Hold invoices as escrow:** `new_invoice` with a referee-chosen payment hash, then `settle_invoice` or `cancel_invoice` depending on who won.
- **Payments and routing:** `send_payment` through a hub that routes for free, with `get_payment`, `get_invoice`, `list_channels` and `node_info` to confirm every state before acting.
- **Instant credits and debits over Fiber:** the faucet, deposits and withdrawals all move money between the hub and the player's node over Fiber.
- **CKB on-chain:** a personal deposit address per player (watched every 20 seconds, credited after 3 confirmations) and withdrawals to the player's own address, both built with the [CCC SDK](https://github.com/ckb-devrel/ccc).
- **JoyID** passkey sign-in, verified against the player's CKB address.

This is what Fiber is for: a payment that has to be instant, tiny, conditional and trustworthy, which an on-chain transaction can't be.

### 4. Technical soundness

The money paths were designed to fail safe:

- Every bounty status change is a conditional `UPDATE ... WHERE status = <old status>`, so nothing can be accepted or paid twice.
- A Fiber payment that times out is never assumed to have failed. The payer's node is asked first, then the payee's invoice decides. An open invoice is cancelled first, so it can never be paid later.
- The preimage is encrypted at rest with AES-256-GCM, under its own key.
- After a crash, unfinished games resume with their original clocks, and a sweeper retries payouts and lock cancellations that didn't finish.
- Hold invoices live 3 hours and games end at 2 hours, so a lock can't expire mid-game.

Three independent security reviews found issues; every one was fixed and tested ([docs/SECURITY.md](docs/SECURITY.md)). A load test signed up **10,000 accounts with real signatures** and ran **500 live games at once on one laptop core**, with 0 wrong outcomes and 0 of 100 paid wallets wrong ([docs/STRESS-TEST.md](docs/STRESS-TEST.md)).

<details>
<summary><strong>Try to break it: what happens when…</strong></summary>
<br />

- **The losing challenger closes the app?** They have 60 seconds to come back, then they forfeit. The bounty is already held on the opponent's node, so there is nothing to pull back. ([`games/server.ts`](apps/server/src/games/server.ts#L244))
- **Two people accept the same bounty at once?** The database lets exactly one through; the other is told it's no longer available. ([`accept`](apps/server/src/bounties/service.ts#L267))
- **The server crashes mid-game?** Moves are saved as they happen, unfinished games reload with their clocks on restart ([`resume`](apps/server/src/games/server.ts#L386)), and stuck payouts are retried ([`retryPayouts`](apps/server/src/bounties/service.ts#L571)).
- **Could BeatMe keep the bounty?** Not through the escrow: the referee can only settle (the opponent is paid) or cancel (it goes back). The honest caveat is that players' wallets are nodes we host. See [potential for further development](#9-potential-for-further-development).
- **Someone uses a chess engine?** Wins with engine-like move timing are void, and the bounty goes back. Reports are evidence for review and can never change a result on their own.

</details>

### 5. User friendliness

- **No seed phrase:** sign in with a fingerprint or face through JoyID.
- **Installable from the browser,** with no app store. The first screen loads under 100 KB of code; the 3D board and the wallet SDK load only when needed.
- **In your own language:** English, Yorùbá, Hausa, Igbo or Naijá (Pidgin), chosen from the landing page or the Profile tab, and picked up from the phone's language on first visit.
- **Your time, your game:** the challenger picks the clock, from 1-minute bullet to 30-minute games.
- **Games people already know:** Ayo, draughts, chess and Ludo next to Connect Four and Battleship, each with its [rules](docs/rules/).
- **Plain language:** "Locked", "Paid", "Released", never "HTLC" or "preimage" unless you open the receipt.
- **Built for phones** on mobile data: a dark, high-contrast UI, tap or drag to move, and a chess board laid out like the one players know from chess.com.

### 6. Market viability

**Who it's for:** young Nigerians and West Africans who already play these games for small stakes, in person and on their phones.

- Nigerian betting app users are 96% on mobile, and 58% of African bettors spend under $10 a month ([GeoPoll 2026](https://www.geopoll.com/blog/betting-africa-2026/)). That is the stake size BeatMe is built for, and it's too small for on-chain fees.
- Withdrawal delays are the second biggest reason Nigerian players switch platforms ([P.M. News, 2026](https://pmnewsnigeria.com/2026/02/15/how-bettors-choose-and-switch-platforms-in-2026/)). BeatMe pays in about a second.
- Nigeria ranks third in the world for crypto adoption in 2026 ([Chainalysis, via Technext](https://technext24.com/crypto/africa-101b-crypto-market-stablecoins-2026/)), so the audience already uses crypto.

**Why BeatMe and not a betting site:** it's peer-to-peer skill play, not betting against a house. Only the challenger stakes, and the platform never takes a side.

**Business model:** a small fee on paid bounties (planned 2–3%, nothing on free play), sponsored tournaments, and branded challenges for creators and gaming communities.

**Getting players:** every challenge is a shareable link, so each player brings the next one. Then campus chess and draughts clubs, WhatsApp gaming groups, and weekend tournaments with sponsored bounties.

### 7. Documentation quality

| Document                                                 | What's in it                                                    |
| -------------------------------------------------------- | --------------------------------------------------------------- |
| [docs/API.md](docs/API.md)                               | REST and WebSocket API, and the bounty state machine            |
| [docs/SECURITY.md](docs/SECURITY.md)                     | Threat model, every review finding and fix, production settings |
| [docs/STRESS-TEST.md](docs/STRESS-TEST.md)               | Load test method, results and limits                            |
| [docs/DECISIONS.md](docs/DECISIONS.md)                   | Every technical decision and why it was made                    |
| [docs/DESIGN.md](docs/DESIGN.md)                         | The design system                                               |
| [docs/rules/](docs/rules/)                               | The rules of all ten games                                      |
| [docs/SPIKE-BROWSER-NODE.md](docs/SPIKE-BROWSER-NODE.md) | Running a Fiber node in the browser, tested on a real phone     |
| [infra/fiber/README.md](infra/fiber/README.md)           | Running and funding the Fiber testnet nodes                     |

### 8. Practical usefulness

Anyone who has played for stakes knows the problem: the winner wins, and then has to chase the money. BeatMe removes the chase. The bounty is locked before the first move and released by the result, so:

- the winner can't be stiffed, because the money is already locked;
- the challenger can't be robbed, because a loss, draw or void sends it straight back;
- nobody has to trust BeatMe with the pot, because it never sits in our balance.

An argument over ₦500 becomes a receipt anyone can check.

### 9. Potential for further development

The weak point is custody: today each player's Fiber wallet is a node we host. We've already tested the fix. In [`spikes/fiber-browser`](spikes/fiber-browser), a Fiber node runs **inside the browser**: it connects to public testnet nodes, opens a channel and runs BeatMe's whole escrow from browser to browser. It started on a real Android phone in 11 seconds ([spike results](docs/SPIKE-BROWSER-NODE.md)).

| Next                                                   | Why                                           |
| ------------------------------------------------------ | --------------------------------------------- |
| Players' own Fiber nodes in the browser                | Self-custody: we never hold a player's funds  |
| Stablecoin bounties (RUSD over Fiber)                  | Bounties that keep their value in naira terms |
| Tournaments with prize pools held in hold invoices     | One escrow, many players, sponsor-funded      |
| More local games and a spectator mode                  | Growth through communities that already play  |
| Mainnet, with the licensing a real-money product needs | Testnet only until then                       |

## Check a real payout yourself

Every bounty has a public Fiber receipt. This one is a real 10 CKB chess bounty on CKB testnet, played on 6 December 2026:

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
| [`apps/web`](apps/web)                         | The React PWA: landing page, Games, Wallet and Profile tabs, ten boards, i18n   |
| [`apps/server`](apps/server)                   | Fastify API, sign-in, wallet, bounty service and referee, WebSocket game server |
| [`packages/games`](packages/games)             | The ten game modules: rules, legal moves, hidden-information views              |
| [`packages/engine`](packages/engine)           | The interface every game implements, and the single move pipeline               |
| [`packages/shared`](packages/shared)           | Types and schemas shared by server and app, and the bounty state machine        |
| [`infra/fiber`](infra/fiber)                   | Scripts that run the Fiber testnet nodes                                        |
| [`spikes/fiber-browser`](spikes/fiber-browser) | A Fiber node in the browser: the path to self-custody                           |

## Team

| Name | Role | Contact |
| ---- | ---- | ------- |
|      |      |         |
|      |      |         |
|      |      |         |

## Try phone mode online

Open [BeatMe Phone Mode](https://beatme-phone-mode.vercel.app/play) on an HTTPS-capable mobile
browser. The player's Fiber node runs in the browser; public Nostr relays handle nearby-player
discovery and game events, and a stateless Vercel Edge Function referees bounty claims. Keep the
tab open while the node or an active game is in use.

This free-tier deployment is phone mode only. The hosted `/app` wallet and game server still need
persistent infrastructure. It uses CKB testnet and public third-party services, so free-tier
quotas and service availability apply. See [the phone-mode deployment guide](docs/DEPLOY-PHONE-MODE.md)
for the setup and redeployment steps.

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

---

<p align="center">
  Built for the Fiber Network <em>Show Me the Use Case</em> hackathon, December 2026. CKB testnet only: test CKB has no value.<br />
  Chess pieces by Cburnett (CC BY-SA 3.0). See <a href="docs/CREDITS.md">docs/CREDITS.md</a>.
</p>
