# BeatMe Build Checklist

The plan for building BeatMe, one session at a time. Each session has one goal, a list of tasks, and a **Done when** test. We do not start the next session until the current one passes its test.

- **Source of truth:** the BeatMe PRD (v2, shared with the team separately), plus [API.md](API.md) and [DECISIONS.md](DECISIONS.md) where they refine it
- **Owner tags:** **[A]** is Dev A (Fiber, backend, wallet), **[B]** is Dev B (games, frontend), **[A+B]** is both.
- **Deadline:** submission closes Fri 18 Dec 2026, 23:59 UTC. Our internal deadline is 18 Dec, 12:00 UTC.
- **Tools on this machine (checked 5 Dec):** Node 24.11, pnpm 11.17, git 2.56, Docker 29.1.

Status key: `[ ]` not started, `[~]` in progress, `[x]` done.

---

## Phase 0: Foundations

### Session 1: Repository and tooling [A+B]

Goal: an empty monorepo that installs, builds, lints and tests cleanly.

- [x] `git init`, `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc` (Node 24 LTS, see D2)
- [x] pnpm workspace: `apps/web`, `apps/server`, `packages/engine`, `packages/games`, `packages/shared`, `infra/`
- [x] Shared TypeScript config (strict mode), ESLint (type-aware), Prettier
- [x] Vitest set up at the root, with one passing placeholder test per package
- [x] Root scripts: `dev`, `build`, `test`, `lint`, `typecheck`, `format`, `check`
- [x] First `README.md` skeleton: what BeatMe is, repo layout, how to run
- [x] `docs/` folder with `DECISIONS.md`, a log of every technical decision and why
- [~] GitHub repo created (done) and both devs can push (teammate still to be added as a collaborator)

**Done when:** a fresh clone runs `pnpm install && pnpm build && pnpm test && pnpm lint` with no errors. **Passed 5 Dec** (`pnpm install --frozen-lockfile && pnpm check` on a fresh clone).

### Session 2: Shared contracts [A+B]

Goal: Dev A and Dev B agree the interfaces, so they can work in parallel without blocking each other.

- [x] `packages/shared`: `PublicUser`, `Me`, `Wallet`, `WalletTxn`, `Bounty`, `BountyStatus`, `GameSnapshot`, `GameOutcome`, the game catalog, money helpers (`Payment` stays server-side, in the database only)
- [x] REST request and response schemas for every endpoint, in one route table (`API_ROUTES`)
- [x] WebSocket message schemas for both directions
- [x] The bounty state machine (`transitionBounty`) and the payout rule (`payoutForOutcome`) as pure functions, with every status x event x mode combination tested
- [x] `docs/API.md` matching the types
- [ ] Both devs review and sign off (see D8-D12 for the changes from the PRD)

**Done when:** both devs have reviewed and signed off the contracts, and every illegal bounty state transition is rejected by a test. **Tests passed 5 Dec** (251 tests); **sign-off pending**.

---

## Phase 1: Fiber spike (go/no-go by end of 6 Dec)

### Session 3: Fiber nodes on testnet [A]

Goal: real Fiber nodes running locally that can lock, settle and cancel a hold invoice.

- [x] `infra/fiber/`: fnn **v0.10.1** native binary (SHA-256 checked) plus generated configs for 1 hub and 2 wallet nodes (D13)
- [x] Node keys generated and funded from the faucet via the treasury (6 Dec, tx `0xaa0bf8e0…7018`)
- [x] Hub-to-wallet channels with liquidity on both sides: 500 + 500 CKB each, 400 spendable per side. Opened one at a time (SPIKE-RESULTS finding 4)
- [x] Hub routes for free (D20)
- [x] RPC bound to localhost only; Biscuit deferred to the deployed nodes (D16)
- [x] `infra/fiber/README.md`: how to bring the nodes up from nothing
- [x] All three nodes start and answer RPC (5 Dec)

**Done when:** `list_channels` on the hub shows 2 ready channels. **Passed 6 Dec.**

### Session 4: Day 1 Fiber tests [A]

Goal: run every test in PRD section 14, record the results and make the go/no-go decision.

- [x] `pnpm fiber spike`: lock then settle (0.29 s), lock then cancel (0.30 s), 10 concurrent holds (all lock and resolve). 4 runs, all pass
- [x] Hash algorithm: `sha256` works for hold invoices (D14)
- [x] `cancel_invoice` releases a held (`Received`) payment in about 0.3 s (D15, D21)
- [x] RAM per fnn node: 32 MB idle, 40-62 MB under load, 152 MB peak
- [ ] JoyID sign-in on testnet: **moved to Session 20**, where the sign-in screen is built
- [ ] fiber-js browser node: stretch, **deferred** until after Session 20
- [x] Results written to `docs/SPIKE-RESULTS.md` with timings

**Done when:** `SPIKE-RESULTS.md` records a GO, or a NO-GO with the fallback we switch to. **GO, 6 Dec.**

---

## Phase 2: Game engine and games (Dev B starts here in parallel with Phase 1)

### Session 5: Engine package [B]

Goal: the `GameModule` interface and the tools every game uses.

- [x] The `GameModule<S, M, V>` interface, from PRD section 10 with the additions in D17
- [x] A seeded random number generator (sfc32), deterministic, JSON-serialisable state, unbiased
- [x] `runMatch` and `playMove` (the single way the server applies an untrusted move)
- [x] Conformance kit `@beatme/engine/testing`: malformed moves, out-of-turn moves, purity (deep-frozen state), JSON-stable state and views, seeded random playouts to a valid end. Hiding secrets is tested per game (Battleship, RPS).
- [x] The kit is itself tested against 8 deliberately broken modules

**Done when:** the engine is at 100% test coverage and the conformance kit runs against a dummy game. **Passed 5 Dec**: 100% lines and functions, 99.4% statements (`pnpm test:coverage`).

### Session 6: Chess module [B]

- [x] Wrap `chess.js` 1.4.0 (BSD) as a `GameModule`; moves are `{ from, to, promotion? }`
- [x] Results: checkmate, stalemate, threefold repetition, 50-move rule, insufficient material (resign and timeout are the server's job)
- [x] Passes the conformance kit, plus tests for each ending, promotion, castling, en passant and illegal moves
- [x] Position analysis cached per FEN (~4 ms per new position, measured)
- [x] `docs/rules/chess.md`

**Done when:** all chess tests pass. **Passed 5 Dec.**

### Session 7: Ayo module [B]

- [x] Oware Abapa rules: sowing, skipping the starting pit, captures of 2 or 3, the "grand slam" rule, the "must feed the opponent" rule, end-of-game counting, plus a 100-move limit (D19)
- [x] `docs/rules/ayo.md`: the exact rules variant we implement, with sources
- [x] Passes the conformance kit (200 random games), plus tests for each rule

**Done when:** all Ayo tests pass and the rules doc is written. **Passed 5 Dec.**

### Session 8: Checkers module [B]

- [x] English draughts 8x8: forced captures, multi-jumps, kinging (ends the move), no legal moves means a loss, threefold repetition and 40-move draws (D22)
- [x] `docs/rules/checkers.md`; conformance kit (150 random games) and rule tests

**Passed 6 Dec.**

### Session 9: Connect Four module [B]

- [x] 7x6 board, gravity drops, win detection in 4 directions (winning line returned), full board is a draw
- [x] `docs/rules/connect-four.md`; conformance kit (300 random games) and tests

**Passed 6 Dec.**

### Session 10: Quick games, part 1 [B]

- [x] Ultimate Tic-Tac-Toe (send-to-board rule, closed board means free choice; 200 random games)
- [x] Dots and Boxes (5x5 dots; completing a box gives an extra turn; 200 random games)
- [x] Reversi (8x8, flips, automatic pass, game ends when neither player can move; 100 random games)
- [x] Conformance kit, rule tests and `docs/rules/` for each (D23)

**Passed 6 Dec.**

### Session 11: Quick games, part 2 [B]

- [x] Rock-Paper-Scissors best of 5 (moves hidden until both submit; `view` never leaks the other move; 15-round cap)
- [x] Battleship (simultaneous placement, `view` hides the opponent's ships until sunk, hit/miss/sunk)
- [x] Ludo, 2 players, free play only (`bountyAllowed: false`, dice from the server seed, RNG never in the view)
- [x] Conformance kit, rule tests and `docs/rules/` for each (D24); registry complete and compiler-checked (D25)

**Done when (sessions 8-11):** every game passes the conformance kit and its own rule tests. **Passed 6 Dec: all 10 games, 441 tests.**

---

## Phase 3: Backend

### Session 12: Server skeleton [A]

- [x] Fastify 5 app with config loaded from env (validated with zod), structured logging (pino, cookies redacted), `/health`
- [x] Drizzle schema for `users`, `wallet_nodes`, `bounties`, `games`, `payments`, `wallet_txns`, with safety constraints, plus the first migration (applied on startup) (D26)
- [x] Local PostgreSQL 17 without Docker (`db:start`), tests on in-process PGlite (D26). Docker Compose moves to Session 28 (deploy)
- [x] Error handling (every error in the shared `ApiError` shape, internals hidden) and rate limiting

**Done when:** a healthy server connected to Postgres. **Passed 6 Dec**: `/health` returns ok from both `pnpm dev` and the compiled `node dist/index.js`, on PostgreSQL 17.12 with all 6 tables migrated.

### Session 13: Fiber RPC client [A]

- [x] Typed client for only the methods we use (`new_invoice`, `get_invoice`, `settle_invoice`, `cancel_invoice`, `send_payment`, `get_payment`, `list_channels`, `node_info`), every response validated, hex to bigint
- [x] Method whitelist, Biscuit bearer token, timeouts, read-only retries (writes never retried) (D27)
- [x] Referee preimages: 32 random bytes, sha256 payment hash (`fiber/preimage.ts`)
- [x] 16 tests against a mock RPC server, plus a live test (`FIBER_LIVE=1`) that settles and cancels a real 10 CKB bounty on testnet

**Passed 6 Dec**: mock tests pass; live test passed 3 runs out of 3.

### Session 14: Auth [A]

- [x] `POST /auth/challenge` + `POST /auth/joyid`: one-time nonce, CCC signature check, address ownership (local for CKB keys, JoyID credential API for passkeys) (D28)
- [x] Session tokens (HTTP-only cookie, only the hash stored), `GET /me`, `POST /auth/logout`, `POST /me/age`
- [x] First sign-in assigns a hosted wallet node; if none are free, the user joins a waiting list
- [x] 13 tests with real secp256k1 signatures: replay, expiry, wrong address, wrong message, unsupported types, logout
- [ ] A real JoyID passkey sign-in end to end: **Session 20** (needs the browser)

**Passed 6 Dec** (server side).

### Session 15: Wallet service [A]

- [x] `GET /wallet`: available and locked balance read live from the user's hosted node, plus the 20 latest history rows
- [x] `POST /wallet/faucet`: 100 test CKB from the hub over Fiber, once an hour per user
- [x] `POST /wallet/withdraw`: Fiber payment to the hub, then an on-chain payment to the user's own address; minimum 61 CKB; serialised treasury sends (D29)
- [x] Hosted wallet nodes registered at startup from `WALLET_NODES`
- [x] 13 tests against an in-memory fake Fiber network (`testing/fake-fiber.ts`, reused by Session 16)
- [x] Live test on testnet (`FIBER_LIVE=1`): real faucet payment and two back-to-back real withdrawals

**Passed 6 Dec.**

### Session 16: Bounty service and referee [A]

The core of the product. We go slowly here.

- [x] `POST /bounties`: create a bounty (friend link or open), with 18+, balance and amount limits checked; random challenger seat; `GET /bounties/open`, `GET /bounties/:id`, `GET /me/bounties`, `POST /bounties/:id/cancel`
- [x] `POST /bounties/:id/accept`: race-safe claim, preimage encrypted with AES-256-GCM, hold invoice on the opponent's node, paid from the challenger's node
- [x] Poller: `get_invoice` until `Received`, then the bounty becomes `locked`; any failure cancels the invoice and ends as `lock_failed`
- [x] Referee: `settle_invoice` (opponent won) or `cancel_invoice` (anything else), idempotent, final status only once the payer's side confirms (D30)
- [x] Recovery on restart: mid-lock bounties released, unfinished payouts completed, games in progress left to the game server; posted bounties expire after 24 h
- [x] Every payment step written to the `payments` table
- [x] 22 tests on the fake network (balances checked at every step), plus the live test (`FIBER_LIVE=1`)

**Done when:** both end-to-end tests pass on testnet three times in a row. **Passed 6 Dec**: 3 runs x 2 flows, balances exact to the shannon.

### Session 17: Game server over WebSocket [A]

- [x] Authenticated WebSocket rooms, one per game (cookie checked before the upgrade)
- [x] Moves checked by the game module; the server is the only authority; per-room message queue
- [x] Server clocks with increments; timeout is a loss
- [x] Disconnects: 60 s away is a forfeit for the absent player (D8), cancelled if they return; no-shows void the game and release the bounty
- [x] On game end, call the referee and send `result` and `payment_update` to both players
- [x] Each connection only receives `view(state, seat)` (tested with Battleship); `GET /games/:id` returns the same snapshot

- [x] 12 tests over real WebSockets: full game, illegal and out-of-turn moves, resign, draw, forfeit, return in time, timeout, no-show, hidden fleets, no session, bad messages

**Done when:** two scripted clients play a full chess game over WebSocket and the bounty settles. **Passed 6 Dec.**

---

## Phase 4: Frontend

### Session 18: Design system [B]

Goal: decide how BeatMe looks before building screens, so every screen is consistent.

- [x] Brand: name, logo mark, colour tokens (dark first, per the team), type scale, spacing, radius, motion (docs/DESIGN.md, D32)
- [x] Landing page with a 4 s hero loop (43 KB WebM / 34 KB MP4) and an install section
- [ ] Mockups of the in-app screens: sign-in, Games home, create challenge, accept, game screen, result card, Wallet (**next**, for team review)
- [~] Core components: Button, Badge, Logo, surface card done; Sheet, Dialog, Toast, Avatar, Amount, StatusPill, Skeleton with the app screens
- [x] Accessibility rules: contrast, focus states, tap targets of at least 44 px, reduced motion

**Done when:** the mockups are approved by both devs. **Landing page and design system ready for review (7 Dec).**

### Session 19: App shell [B]

- [~] Vite, React, TypeScript, Tailwind 4, wouter (D33) done; TanStack Query with the API client
- [x] PWA: manifest, maskable and Apple icons, install prompt (Android/desktop) and Add to Home Screen steps (iOS), Workbox precache so it opens offline
- [ ] Bottom navigation with the Games and Wallet tabs; mobile-first layout that also works on desktop
- [ ] API client and WebSocket client built from `packages/shared` types

### Session 20: Sign-in and onboarding [B]

- [ ] "Continue with JoyID" through `@ckb-ccc/connector-react`
- [ ] 18+ checkbox and short "how bounties work" explainer (3 screens at most)
- [ ] Clear "Hosted wallet (custodial, testnet)" label

### Session 21: Wallet tab [B]

- [ ] Balance, history list, claim test CKB, withdraw
- [ ] Loading, empty and error states for each

### Session 22: Games tab and challenges [B]

- [ ] Games grid with all 10 games; Ludo marked "free play"
- [ ] Create challenge: pick a game, a bounty amount and friend link or open bounty; share the link
- [ ] Open bounties list
- [ ] Accept screen for the opponent, with the locking progress shown step by step (accepted, locking, "10 CKB locked")

### Session 23: Game screen and chess board [B]

- [ ] Shared game screen: players, clocks, bounty status, resign, offer draw, connection status
- [ ] Chess board with `react-chessboard`: legal-move hints, promotion picker, last-move highlight, sounds

**Done when:** two phones play a real chess game for a real testnet bounty end to end.

### Session 24: Boards for the headline games [B]

- [ ] Ayo board (sowing animation), Checkers board, Connect Four board (drop animation)

### Session 25: Boards for the quick games and Ludo [B]

- [ ] Ultimate Tic-Tac-Toe, Dots and Boxes, Reversi, RPS, Battleship (placement screen), Ludo

### Session 26: Result card, share and rematch [B]

- [ ] Result screen: winner, payment status, time to payout
- [ ] Shareable result card image (for X, WhatsApp and Telegram)
- [ ] Rematch button and head-to-head record

---

## Phase 5: Safety, deployment and quality

### Session 27: Open bounties, limits and anti-cheat [A]

- [ ] Bounty caps that grow with account age; a cap on open bounties
- [ ] Chess move-time heuristic; flagged games are cancelled
- [ ] Report button: cancels the bounty while the game is under review

### Session 28: Deploy [A]

- [ ] VPS (4 vCPU / 8 GB): Docker Compose with the hub, about 10 wallet nodes, server, Postgres and Caddy (TLS)
- [ ] Frontend deployed (same VPS or Vercel), with a real domain
- [ ] Backups of the database and node keys; a restart runbook in `infra/README.md`

**Done when:** a stranger on mobile data can sign in, claim CKB and play a bounty game on the live URL.

### Session 29: Hardening and testing [A+B]

- [ ] Failure handling with clear messages: route failure, node offline, lock timeout, disconnect mid-game
- [ ] End-to-end browser tests (Playwright) for the main journey
- [ ] Mobile QA on Android and iPhone, slow-network test
- [ ] Load test: 10 concurrent bounty games
- [ ] First real-player sessions; fix what they trip over

---

## Phase 6: Documentation and submission

### Session 30: Documentation [A+B]

- [ ] Final `README.md`: what it is, a screenshot or GIF, live link, how it works, how to run locally, tech stack, team
- [ ] `docs/ARCHITECTURE.md`: diagram and the payment flow with the real Fiber calls
- [ ] `docs/TECHNICAL-BREAKDOWN.md` for the judges
- [ ] `docs/REAL-VS-MOCKED.md` (PRD section 16)
- [ ] `docs/rules/` complete for all 10 games
- [ ] Licence file and third-party licences (chess.js BSD, react-chessboard MIT)

### Session 31: Demo video and submission [A+B]

- [ ] Demo script: sign-in, challenge, lock, play, payout in seconds, release on a loss, all 10 games shown briefly
- [ ] Record and edit the video; record a fallback video in case the live demo fails
- [ ] Submission text on CKBoost, checked against every judging criterion
- [ ] Submit before the internal deadline (18 Dec, 12:00 UTC)

---

## Open questions (we need answers before the session that uses them)

| Question                                                                | Needed by                                     |
| ----------------------------------------------------------------------- | --------------------------------------------- |
| Do we have a VPS, or do we buy one?                                     | Session 28 (Sessions 3-4 can run on a laptop) |
| GitHub organisation or personal account for the repo?                   | Session 1                                     |
| What is the CKBoost campaign page text (exact submission requirements)? | Session 31                                    |
| Final product name: keep "BeatMe"?                                      | Session 18                                    |
