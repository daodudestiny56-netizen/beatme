# BeatMe Project Handoff

This is a working orientation for the next person continuing BeatMe. The README is the public,
proof-first project overview; deployment-specific instructions live in `deploy/README.md` and
`docs/DEPLOY-PHONE-MODE.md`.

## Product and current status

BeatMe is a mobile-first game platform with two distinct play paths:

- **Phone mode (`/play`)** is the public, serverless-style experience. Players discover one another
  through Nostr and run their own Fiber node in the browser. Supported matches and optional bounty
  settlement use CKB testnet.
- **Server-backed mode (`/app`)** is a separate implementation in this repository. It includes a
  Fastify API, PostgreSQL, JoyID-based sign-in, hosted Fiber wallet nodes, and additional games. It
  needs persistent infrastructure and is not included in the public Vercel phone-mode deployment.

Phone mode now includes offline Chess, Draughts, Ayo, and Connect Four bot games at `/play/practice`,
plus the Connect Four daily challenge. The app shell must be cached before offline navigation will
work. The `/play/shop` route is a local demo shop with fictional credits and device-only unlocks; it
does not use a wallet, node, CKB, network request, or real money.

The project is deployed on Vercel as `beatme-phone-mode`. The Vercel project provides the phone-mode
static PWA and stateless referee only; it does not host an API or Fiber node. Production URL:
<https://beatme-phone-mode.vercel.app>.

## Repository map

| Path              | Responsibility                                                                                      |
| ----------------- | --------------------------------------------------------------------------------------------------- |
| `apps/web`        | React, TypeScript, Vite, Tailwind and Workbox PWA. Contains phone mode and server-backed UI.        |
| `apps/referee`    | Stateless referee used by the public phone-mode deployment.                                         |
| `apps/server`     | Fastify REST/WebSocket API, JoyID auth, PostgreSQL/Drizzle, wallet, bounty, game and shop services. |
| `packages/games`  | Rules and state machines for the games.                                                             |
| `packages/engine` | Shared game engine primitives.                                                                      |
| `packages/p2p`    | Nostr game events, presence and nearby-cell helpers.                                                |
| `packages/shared` | Shared API route table, Zod schemas, game catalog and money helpers.                                |
| `infra/fiber`     | Local/deployment Fiber node setup, funding, channel and server-environment scripts.                 |
| `deploy`          | Ubuntu VPS setup, Caddy, systemd services, API environment and health checks.                       |
| `docs`            | API contract, security, design, testing and deployment references.                                  |

## Runtime architecture

### Public phone mode

1. The PWA is served from `/play`. Its phone-mode router handles routes such as `/games`,
   `/practice`, `/shop`, `/node` and `/g/:id` within that base path.
2. Nostr relays carry nearby presence and signed game events. The app shares a coarse location cell,
   not precise GPS coordinates. Nearby grouping is approximate; the online list can include players
   farther away.
3. Each player’s Fiber node runs in that browser tab using `fiber-js`. Phone mode does not use a
   BeatMe-hosted wallet. Paid supported games use Fiber hold invoices; the stateless referee checks
   game events and settlement claims.
4. The browser node stops when its tab closes and may be paused in the background. Channel-state
   recovery is not reliable enough for real funds, so this path is testnet-only.

### Offline practice

- Live on the production PWA at `/play/practice`, players can choose Chess, English Draughts,
  Ayo/Oware, or Connect Four and play a local bot without a Fiber node, match, Nostr relay, or
  account.
- The Connect Four daily challenge remains UTC-seeded. Bot moves are local and deterministic for
  the current position and seed; the standard Connect Four bot uses a shallow search.
- Wins, losses, draws, and the forgiving Connect Four daily-win streak are saved on the device.
  Progress does not sync. Share links include the selected practice game and seed, not saved stats.
- Workbox precaches the PWA shell. The large Fiber-node bundle remains excluded from precache and is
  cached only after it has been downloaded. Offline navigation requires the app shell to have been
  cached previously.

### Demo cosmetic shop

The `/play/shop` route is live on the production PWA. It uses fictional credits and saves demo
ownership in local storage:

| Cosmetic                       | Demo-credit cost |
| ------------------------------ | ---------------: |
| Ocean Connect Four board theme |               40 |
| Sunset Connect Four board theme |              40 |
| Golden avatar frame            |               20 |

First use grants 100 demo credits. Balance and ownership are local to the browser and are not a
payment, receipt, or transferable currency. No node, CKB, Nostr identity, API, or network access is
used by this phone-mode shop. The repository still contains the previous server-side testnet shop
API and its deployment code; they are not connected to the public phone-mode shop.

Automatic browser-node funding is implemented but not enabled on the public deployment. The phone
app's **My node** page has an opt-in switch. When enabled, a running node below the channel-opening
balance submits `POST /phone-faucet/claim`, signed by the local Nostr identity, to send one fixed
400 CKB testnet grant to that browser-node address. It requires a funded testnet treasury, a
deployed persistent API and PostgreSQL, the Vercel origin in `WEB_ORIGIN`, and
`VITE_PHONE_FAUCET_API_URL` set to the API's `/api` base URL. Until those prerequisites are met,
the official public faucet link remains the manual fallback.

Claim protections: one grant per Nostr pubkey and one per wallet address; three requests per IP
per hour; a global daily cap of 10 (configurable with `PHONE_FAUCET_MAX_CLAIMS_PER_DAY`). Claim
records are stored in PostgreSQL. If a send times out ambiguously, it remains pending and is not
retried automatically, to avoid duplicate payouts. Migration:
`apps/server/drizzle/0009_fantastic_war_machine.sql`.

## Server and Fiber deployment

The VPS deployment in `deploy/README.md` runs the server-backed API, PostgreSQL, Caddy, and Fiber
nodes. Its existing server-side testnet shop endpoints and merchant-node configuration are legacy
code and are not used by the phone-mode demo. The public Vercel PWA needs no shop API URL, CORS
configuration, merchant node, or testnet funding to use `/play/shop`.

The optional phone faucet grant does use this persistent API and the existing testnet
`TREASURY_PRIVATE_KEY`. Read the automatic grant setup section in `deploy/README.md` before enabling
`VITE_PHONE_FAUCET_API_URL`; never expose the treasury key in the PWA or Vercel build environment.

Other useful deployment facts:

- The legacy full Fiber node funding estimate includes the optional merchant node; it is unrelated
  to the local demo shop.
- The database migration is generated with
  `pnpm --filter @beatme/server db:generate` and is applied automatically at API startup.
- The persistent service is a CKB **testnet** setup only. Do not configure mainnet keys or describe
  these purchases as real-money commerce.

## Important configuration

Never commit or paste secrets. Use the example files and deployment guides:

- `apps/server/.env.example`: local API settings, `WEB_ORIGIN`, `SHOP_FIBER_RPC_URL`,
  `WALLET_NODES` and `HUB_RPC_URL`. The shop RPC setting is only for the legacy server-side shop.
- `deploy/env.production.example`: VPS production settings. `deploy/install.sh` generates secrets
  and fills in Fiber node URLs.
- Vercel project `beatme-phone-mode`: currently needs its existing referee configuration
  (`VITE_REFEREE_URL` and `REFEREE_SECRET`) to remain intact. Do not expose or overwrite the referee
  secret.
- Optional `VITE_PHONE_FAUCET_API_URL`: configure only after the persistent API, testnet treasury,
  and exact-origin CORS allowlist are ready. It is a public API URL, not a secret.

## Useful commands

From the repository root:

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

Focused checks for recent features:

```sh
pnpm --filter @beatme/server typecheck
pnpm exec vitest run --project server apps/server/src/phone-faucet/phone-faucet.test.ts apps/server/src/app.test.ts
pnpm --filter @beatme/web typecheck
pnpm exec vitest run --project web apps/web/src/phone/offline-practice.test.ts apps/web/src/phone/demo-shop.test.ts
pnpm --filter @beatme/fiber-dev typecheck
```

The public Vercel project can be deployed from the repository root with:

```sh
vercel deploy --prod --project beatme-phone-mode
```

This deploys the phone PWA/referee, not the VPS API. The phone-mode shop and offline practice run
locally and do not require the server-side shop service.

## Product and safety boundaries

- Current public phone mode uses browser-run nodes and Nostr. It is not the same deployment as the
  server-backed app.
- Phone mode currently has seven public-state games. The repository’s server-backed app has ten
  games; hidden-information and simultaneous-choice games are not supported in public phone mode.
- Nearby discovery is approximate; the current code does not enforce a strict five-kilometre
  challenge limit.
- JoyID, persistent remote matchmaking, mainnet, fiat/on-off ramps and reliable background browser
  nodes must not be described as live phone-mode features.
- Offline bot practice is free and never settles a wager.
- Demo-shop credits and unlocks are device-local and fictional; they are not real purchases.
- Automatic phone-node grants are testnet-only, opt-in, capped and disabled until the persistent
  API and treasury are configured. They do not automate the public Nervos faucet.
