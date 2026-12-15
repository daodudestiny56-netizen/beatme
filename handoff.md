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

Phone mode now includes a free offline Connect Four daily challenge and practice bot at
`/play/practice`; the app shell must be cached before offline navigation will work. The repository
also includes a testnet-only cosmetic shop integration. The shop does not become operational just
by deploying the PWA: the persistent API, database migration, merchant Fiber node, channel funding,
API origin allowlist, and frontend shop API URL must all be configured. Testnet CKB has no
real-world value; there is no mainnet or real-money purchase flow.

The project is deployed on Vercel as `beatme-phone-mode`. The Vercel project provides the phone-mode
static PWA and stateless referee only; it does not host the merchant API or Fiber node. Production
URL: <https://beatme-phone-mode.vercel.app>.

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

- Live on the production PWA at `/play/practice`, it runs a local Connect Four bot and needs no
  Fiber node, online match, Nostr relay or account to play.
- The daily board is seeded from the UTC date. The bot checks immediate wins/blocks and uses
  deterministic seeded choices for its selected difficulty.
- Wins, losses, draws and the forgiving daily-win streak are saved on the device. They do not sync
  across devices. A share link shares the challenge/result context, not server-side progress.
- Workbox precaches the PWA shell. The large Fiber-node bundle remains excluded from precache and is
  cached only after it has been downloaded. Offline navigation requires the app shell to have been
  cached previously.

### Testnet cosmetic shop

The shop is a separate online service flow:

1. The phone signs a short-lived Nostr event with the existing local Nostr identity; it is sent to
   the API but not published to relays.
2. The API validates the event kind, signature, shop tag, timestamp and action. Purchase event IDs
   are unique; the server chooses the catalog price and prevents multiple active/paid purchases of
   the same item per Nostr pubkey.
3. The server creates an ordinary fixed-amount invoice on the dedicated Fiber merchant node and
   stores a pending receipt in PostgreSQL.
4. The player’s running browser node pays the invoice. The browser asks the API to check the
   merchant invoice; the server grants ownership only after Fiber reports it paid.

Catalog:

| Cosmetic                        |         Price |
| ------------------------------- | ------------: |
| Ocean Connect Four board theme  | 5 testnet CKB |
| Sunset Connect Four board theme | 5 testnet CKB |
| Golden avatar frame             | 2 testnet CKB |

Receipts are keyed to the signing Nostr pubkey. The current Nostr private identity is stored locally
in the browser; identity export/recovery is not provided here. Losing that identity means the user
cannot sign to retrieve its receipts from another browser. The shop requires internet, a funded
merchant node with a ready hub channel, and the API; it is not usable offline.

## Server and Fiber deployment

The VPS deployment in `deploy/README.md` runs the API, PostgreSQL, Caddy and Fiber nodes. The Fiber
topology contains a hub, a configurable pool of wallet nodes, and one dedicated `shop` merchant
node. RPC stays on localhost. `pnpm fiber server-env` emits `HUB_RPC_URL`, `WALLET_NODES`, and
`SHOP_FIBER_RPC_URL`; the deployment scripts write those values to the API environment.

To activate the shop on a separate-origin phone PWA:

1. Deploy the VPS API/database and apply migrations by starting the API.
2. Fund the Fiber treasury, start the Fiber nodes, and open the wallet and merchant channels.
3. Set `SHOP_FIBER_RPC_URL` to the merchant RPC URL in the API environment. Keep the node RPC
   private.
4. Add the exact phone-mode production origin to the API's comma-separated `WEB_ORIGIN` allowlist.
   The API answers shop CORS preflights only for configured origins; do not use a wildcard.
5. Set the PWA build variable `VITE_STORE_API_URL` to the API base ending in `/api`, then rebuild
   and redeploy the PWA.

The VPS build sets `VITE_STORE_API_URL=/api` and uses its same-origin Caddy proxy. Vercel phone mode
has no shop API URL configured by default, so the shop UI stays disabled until a persistent backend
is deployed and those two cross-origin settings are made.

Other useful deployment facts:

- The full Fiber node funding estimate is `1,200 × (wallet count + 1) + 200` CKB, where the extra
  node is the merchant.
- The database migration is generated with
  `pnpm --filter @beatme/server db:generate` and is applied automatically at API startup.
- The persistent service is a CKB **testnet** setup only. Do not configure mainnet keys or describe
  these purchases as real-money commerce.

## Important configuration

Never commit or paste secrets. Use the example files and deployment guides:

- `apps/server/.env.example`: local API settings, `WEB_ORIGIN`, `SHOP_FIBER_RPC_URL`,
  `WALLET_NODES` and `HUB_RPC_URL`.
- `deploy/env.production.example`: VPS production settings. `deploy/install.sh` generates secrets
  and fills in Fiber node URLs.
- Vercel project `beatme-phone-mode`: currently needs its existing referee configuration
  (`VITE_REFEREE_URL` and `REFEREE_SECRET`) to remain intact. Do not expose or overwrite the referee
  secret.
- `VITE_STORE_API_URL`: optional build-time URL for the shop API; use `/api` on the same-origin VPS
  deployment or `https://<api-host>/api` for a separate-origin PWA.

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
pnpm exec vitest run --project server apps/server/src/shop/shop.test.ts apps/server/src/app.test.ts
pnpm --filter @beatme/web typecheck
pnpm exec vitest run --project web apps/web/src/phone/offline-practice.test.ts
pnpm --filter @beatme/fiber-dev typecheck
```

The public Vercel project can be deployed from the repository root with:

```sh
vercel deploy --prod --project beatme-phone-mode
```

This deploys the phone PWA/referee, not the VPS API or merchant node. The Vercel build has no
`VITE_STORE_API_URL` unless intentionally configured; with no backend, purchases remain disabled.

## Product and safety boundaries

- Current public phone mode uses browser-run nodes and Nostr. It is not the same deployment as the
  server-backed app.
- Phone mode currently has seven public-state games. The repository’s server-backed app has ten
  games; hidden-information and simultaneous-choice games are not supported in public phone mode.
- Nearby discovery is approximate; the current code does not enforce a strict five-kilometre
  challenge limit.
- JoyID, persistent remote matchmaking, mainnet, fiat/on-off ramps and reliable background browser
  nodes must not be described as live phone-mode features.
- The offline bot practice is always free and never settles a wager.
- Shop receipts and cosmetics are testnet-only, and deployment/configuration is still required
  before a purchase can complete.
