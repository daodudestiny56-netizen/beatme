# BeatMe

**Lock a CKB bounty. Challenge anyone. Beat me and get paid in seconds.**

BeatMe is a 10-game platform built on [Fiber Network](https://github.com/nervosnetwork/fiber), the payment-channel network for CKB. A challenger locks a bounty, an opponent plays for free, and if the opponent wins they are paid over Fiber within seconds. Nobody holds the prize pot, not even us: the bounty stays locked in a Fiber hold invoice until the game ends.

> Status: in development for the Fiber Network Product Hackathon (4-18 Dec 2026). Testnet only.

## How it works

1. **Challenge.** Pick a game, set a bounty (for example 10 CKB) and send the link to a friend, or post it as an open bounty.
2. **Lock.** When the opponent accepts, the bounty is locked on Fiber as a hold invoice. Both players see "10 CKB locked".
3. **Play.** The game is played in real time. The server checks every move.
4. **Settle.** If the opponent wins, the invoice is settled and they are paid. If the challenger wins, the game is drawn or abandoned, the lock is cancelled and the funds are released.

Bounties are one-sided: the opponent never risks anything. Bounties are only allowed on skill games.

## Games

| Tier           | Games                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------ |
| Headline       | Chess, Checkers, Ayo, Connect Four                                                         |
| Quick          | Ultimate Tic-Tac-Toe, Dots and Boxes, Reversi, Rock-Paper-Scissors (best of 5), Battleship |
| Free play only | Ludo                                                                                       |

## Repository layout

```
apps/
  server/      Node.js backend: auth, wallet, bounty service, referee, game server
  web/         React PWA: Games and Wallet tabs
packages/
  shared/      Types, schemas and rules shared by server and web
  engine/      The GameModule contract every game implements
  games/       The 10 game modules
infra/         Fiber node configs and Docker Compose
docs/          Decisions, API and architecture
```

## Getting started

Requirements: Node.js 24 LTS (see `.nvmrc`) and pnpm 11.

```sh
pnpm install
cp apps/server/.env.example apps/server/.env
pnpm --filter @beatme/server db:start   # local PostgreSQL 17, no Docker needed (keep it running)
pnpm dev        # in another terminal: server on :4000, web app on :5173
pnpm check      # format check, lint, typecheck, test and build
```

| Script           | What it does                                     |
| ---------------- | ------------------------------------------------ |
| `pnpm dev`       | Runs the server and web app in watch mode        |
| `pnpm build`     | Builds every package in dependency order         |
| `pnpm test`      | Runs all tests once (`pnpm test:watch` to watch) |
| `pnpm typecheck` | Type-checks every package                        |
| `pnpm lint`      | Lints the whole repo                             |
| `pnpm format`    | Formats the whole repo with Prettier             |

No Docker is needed for development: `db:start` runs real PostgreSQL binaries, and tests use PGlite (Postgres in WebAssembly) in-process.

Workspace packages export their TypeScript source under the `@beatme/source` condition, so tests, the dev server and the web build use `src/` directly. Only `node dist/...` in production uses the compiled output.

## Tech stack

- **Payments:** Fiber Network (fnn v0.10.1) on CKB testnet, using hold invoices
- **Backend:** Node.js, TypeScript, Fastify, WebSocket, Drizzle ORM, PostgreSQL 17
- **Frontend:** React 19, Vite, Tailwind CSS 4, wouter, installable PWA (Workbox), JoyID via CCC
- **Tooling:** pnpm workspaces, TypeScript (strict), ESLint, Prettier, Vitest

## Documentation

- [docs/BUILD-CHECKLIST.md](docs/BUILD-CHECKLIST.md): the session-by-session build plan and progress
- [docs/DESIGN.md](docs/DESIGN.md): the design system: colours, type, components, motion
- [docs/API.md](docs/API.md): the REST, WebSocket and bounty lifecycle contract
- [docs/DECISIONS.md](docs/DECISIONS.md): every technical decision and why we made it
- [docs/rules/](docs/rules/): the exact rules of each game, as the code enforces them
- [docs/SPIKE-RESULTS.md](docs/SPIKE-RESULTS.md): the Day 1 Fiber hold-invoice tests (GO)
- [infra/fiber/README.md](infra/fiber/README.md): running local Fiber testnet nodes

## Team

Built by a team of two for the Fiber Network Product Hackathon.
