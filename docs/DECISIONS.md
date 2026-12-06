# Decisions

Every technical decision we make, with the reason. Newest at the bottom. If a decision is reversed, add a new entry instead of editing the old one.

## D1. pnpm workspace monorepo (5 Dec 2026)

**Decision:** one repository with pnpm workspaces: `apps/server`, `apps/web`, `packages/shared`, `packages/engine`, `packages/games`.

**Why:** the server and the web app share types, schemas and the game rules. One repo lets both devs change a contract and see every break in one `pnpm check`.

## D2. Node.js 24 LTS, not Node 20 (5 Dec 2026)

**Decision:** Node 24 LTS everywhere (`.nvmrc`, `engines`).

**Why:** the PRD said Node 20, but Node 20 reached end of life in April 2026, and Vitest 5 requires Node 22.12 or newer. Node 24 is the active LTS line.

## D3. TypeScript 6.0, not 7 (5 Dec 2026)

**Decision:** pin TypeScript 6.0.3.

**Why:** TypeScript 7 (the native rewrite) is out, but typescript-eslint 8.74 supports TypeScript below 6.1 only. Type-aware linting matters more to us than faster compiles. Revisit when typescript-eslint supports 7.

## D4. Packages export source under a custom condition (5 Dec 2026)

**Decision:** each library's `package.json` exports `./src/index.ts` under the `@beatme/source` condition, and `./dist` otherwise. TypeScript (`customConditions`), Vitest, Vite and `tsx` all resolve the source condition. Build configs turn it off, so `dist` output only depends on other packages' `dist`.

**Why:** no "build the dependencies first" step during development or testing, and jump-to-definition goes to real source, while production still runs plain compiled JavaScript.

## D5. Exact dependency versions (5 Dec 2026)

**Decision:** all dependencies are pinned to exact versions (no `^`), and the lockfile is committed.

**Why:** a 14-day build cannot afford a surprise upgrade breaking the demo. We upgrade on purpose, not by accident.

## D6. Dependency install scripts are blocked by default (5 Dec 2026)

**Decision:** pnpm's `allowBuilds` in `pnpm-workspace.yaml` lists the only packages allowed to run install scripts. Currently: `esbuild` (needed by `tsx`).

**Why:** install scripts are a common supply-chain attack path. Each new entry needs a reason.

## D7. Strict TypeScript and type-aware linting (5 Dec 2026)

**Decision:** `strict` plus `noUncheckedIndexedAccess`, `noImplicitReturns` and `noUnused*`; ESLint uses typescript-eslint's `recommendedTypeChecked` and `stylisticTypeChecked`, with `switch-exhaustiveness-check`.

**Why:** game rules and the bounty state machine are full of switch statements and array indexing. These rules catch the bugs that would otherwise move money wrongly.

## D8. Abandoning is a loss, not a release (5 Dec 2026)

**Decision:** a player who disconnects for more than 60 seconds, or runs out of time, loses. If that player is the challenger, the opponent is paid. A bounty is released without a winner only when the game is void: flagged for cheating, reported, a server fault, or a no-show before the first move.

**Why:** the PRD said "abandoned games release the bounty". A losing challenger could then close the tab and keep their money, which would make every bounty worthless. Implemented in `payoutForOutcome`.

## D9. Free play uses the same bounty flow with amount 0 (5 Dec 2026)

**Decision:** a free-play challenge is a bounty with `amount: "0"`. It skips the Fiber steps (`posted -> accepted -> in_game -> finished`) and has its own terminal status, `finished`. We also added `cancelled` for a posted bounty that is withdrawn or expires (24 h) before anyone accepts.

**Why:** Ludo is free play only, and any game can be played for fun. One flow for links, the lobby and history is simpler than a second "challenge" entity. The state machine rejects Fiber events on free bounties and free events on paid ones.

## D10. Friend bounties are unlisted links (5 Dec 2026)

**Decision:** a `friend` bounty does not appear on the open board, but anyone with its link can accept it. There is no per-user invite.

**Why:** the challenger does not know the friend's BeatMe account yet, because the friend may not have one. The link is the invite.

## D11. Withdrawals only go to the user's own address (5 Dec 2026)

**Decision:** `POST /wallet/withdraw` takes an amount only. The destination is always the address the user signed in with.

**Why:** if a session is stolen, the attacker cannot send funds to their own address.

## D12. API additions beyond the PRD (5 Dec 2026)

**Decision:** added `POST /auth/challenge` (sign-in nonce), `POST /auth/logout`, `GET /me`, `POST /me/age` (18+ confirmation), `GET /me/bounties`, `GET /bounties/:id` and `POST /bounties/:id/cancel`; WebSocket `respond_draw`, `draw_offered`, `draw_declined`, `move_rejected`, `opponent_connection` and `error`.

**Why:** each one is needed by a screen or a flow in the PRD (sign-in, the 18+ checkbox, draw offers, disconnect countdowns, the accept page opened from a link). The PRD listed the minimum.

## D13. Local Fiber nodes run the native binary, one process per node (5 Dec 2026)

**Decision:** in development, `infra/fiber` downloads the official fnn v0.10.1 release for the current OS (checked against its published SHA-256) and runs a hub plus two wallet nodes as plain processes. Docker is for the server deploy (Session 28).

**Why:** the official release ships a Windows build, Docker Desktop was not running, and plain processes make logs and restarts simpler while we learn how Fiber behaves.

## D14. Hold invoices use sha256 (5 Dec 2026)

**Decision:** the referee hashes the preimage with SHA-256 and creates invoices with `hash_algorithm: "sha256"`.

**Why:** Fiber's default is `ckb_hash` (Blake2b with a CKB personalisation). SHA-256 is built into Node and browsers, so the server and a future self-custody browser node need no extra hashing library.

## D15. Releasing a bounty uses `cancel_invoice` on a held payment (5 Dec 2026)

**Decision:** we keep PRD section 8's design: cancel the hold invoice to release the challenger's funds.

**Why:** the RPC docs say only `Open` invoices can be cancelled, which would break the design. The v0.10.1 source (`NetworkActorState::cancel_invoice`) only refuses `Paid`, `Cancelled`, or `Received` **with a stored preimage**. A hold invoice never has a stored preimage, so a held (`Received`) payment can be cancelled, and the node then fails the held payment back to the payer. The Day 1 spike confirms this on testnet; until it does, this is INFERRED from source.

## D16. Biscuit RPC auth off locally, on for deployed nodes (5 Dec 2026)

**Decision:** local nodes bind RPC to 127.0.0.1 without Biscuit. The deployed nodes and the backend's RPC client add Biscuit tokens (Sessions 13 and 28).

**Why:** Fiber only requires Biscuit when RPC listens on a public address. Locally it adds key management for no security gain.

## D17. Changes to the GameModule contract (5 Dec 2026)

**Decision:** compared with PRD section 10, the interface gains `moveSchema` (zod), `toMove(state)` (the seats that may move, instead of one turn), and `legalMoves(state, seat)`. `bountyAllowed` stays in the shared game catalog only. `view` takes `null` for spectators.

**Why:** moves come from untrusted clients, so each game must declare its move shape. `toMove` covers simultaneous games (RPS) and tells the server whose clock runs. `legalMoves` powers move hints and lets one conformance kit fuzz every game with random playouts.

## D18. Chess draws by repetition and the fifty-move rule are automatic (5 Dec 2026)

**Decision:** threefold repetition and the fifty-move rule end the game at once, with no claim needed.

**Why:** matches chess.com, keeps games short, and avoids disputes over a bounty about whether a draw should have been claimed.

## D19. Ayo uses Oware Abapa rules, plus a 100-move limit (5 Dec 2026)

**Decision:** Abapa rules (lap skip, 2-or-3 captures, grand slam captures nothing, must feed). Online addition: 100 moves without a capture end the game, and each player keeps the seeds on their side.

**Why:** Abapa is the written, widely agreed form. The limit replaces the face-to-face agreement to stop endless cycles, which strangers cannot negotiate. See docs/rules/ayo.md.

## D20. The hub routes bounties for free (6 Dec 2026)

**Decision:** the hub's channels use `tlc_fee_proportional_millionths: 0`.

**Why:** with Fiber's default 0.1% routing fee, a 10 CKB bounty locked 10.01 CKB (measured in the spike). Bounty amounts must be exact, and the PRD has no house edge. The hub is ours, so it charges nothing.

## D21. D15 confirmed on testnet (6 Dec 2026)

**Decision:** D15 is no longer INFERRED. The spike cancelled held (`Received`) hold invoices 7 times in 4 runs, and the payer's funds returned in about 0.3 s every time. See docs/SPIKE-RESULTS.md.

## D22. Checkers uses English draughts rules (6 Dec 2026)

**Decision:** 8×8, men move and capture forward only, kings move one square, captures compulsory (any sequence, not the longest), crowning ends the move. Draws by threefold repetition or 40 moves each with no capture and no man moving, both automatic.

**Why:** English draughts is the best-documented 8×8 ruleset. Automatic draws stop endless king shuffles in bounty games. See docs/rules/checkers.md.

## D23. Quick-game rule choices (6 Dec 2026)

**Decision:**

- **Ultimate Tic-Tac-Toe:** being sent to a closed board frees you to play anywhere; a drawn small board counts for nobody; all boards closed without a line is a draw (no tie-break on board count).
- **Dots and Boxes:** 5×5 dots (16 boxes), the common casual size; 8-8 is a draw.
- **Reversi:** passing is automatic, never a move the player has to make.

**Why:** these are the most common versions, they keep games short (about 3-5 minutes), and automatic passing removes a move that only confuses new players.

## D24. Rules for RPS, Battleship and Ludo (6 Dec 2026)

**Decision:**

- **RPS:** first to 3 round wins; ties are replayed; a 15-round cap ends endless ties (leader wins, else draw).
- **Battleship:** 10×10, fleet 5-4-3-3-2, ships may touch, one shot per turn whether it hits or not, ships revealed only when sunk.
- **Ludo:** two players on opposite sides, server-seeded dice, 6 to leave the yard, exact roll home, captures except on 8 safe squares, a 6 gives another roll and a third 6 forfeits the turn, rolls with no move are skipped.

**Why:** the most common rules for each game, kept short for online play. The 15-round cap means an RPS bounty always resolves. The dice RNG never leaves the server, so a player cannot predict rolls (tested).

## D25. The game registry is complete and compiler-checked (6 Dec 2026)

**Decision:** `GAME_MODULES` is a `Record<GameId, AnyGameModule>`, not a partial map.

**Why:** adding a game to the catalog without a module is now a type error, not a runtime crash.

## D26. No Docker in development; Drizzle instead of Prisma (6 Dec 2026)

**Decision:**

- Local development runs a real **PostgreSQL 17** with `embedded-postgres` (`pnpm --filter @beatme/server db:start`), not Docker.
- Tests use **PGlite** (Postgres compiled to WebAssembly) in-process: each test file gets a fresh database with every migration applied.
- The ORM is **Drizzle**, not Prisma. Migrations are SQL files generated by drizzle-kit, committed, and applied when the server starts.
- The server listens on **port 4000** by default.

**Why:** Docker Desktop was unreliable on the development machine and takes 4 GB of RAM. Drizzle runs on both node-postgres and PGlite with the same code, so tests need nothing installed and start in milliseconds; Prisma has no first-class PGlite support. Port 3000 was taken by another local project. Docker is still used on the production server (Session 28), where it is reliable.

## D27. Fiber client rules: whitelist, no write retries, held funds are offered TLCs (6 Dec 2026)

**Decision:**

- The server talks to Fiber only through `FiberClient` (`apps/server/src/fiber/client.ts`), which refuses any method outside an 8-method whitelist and validates every response with zod.
- Reads (`node_info`, `list_channels`, `get_invoice`, `get_payment`) are retried twice on network errors. **Writes are never retried automatically**: a `send_payment` that timed out may still have gone through, so the bounty service must check `get_payment` before trying again.
- A held bounty shows in the payer's channel as `offered_tlc_balance`; `local_balance` only drops when the payment settles. The wallet's "locked" figure comes from offered TLCs (Session 15).

**Why:** a whitelist limits the damage of any bug in the server, and blind write retries are how payment systems pay twice. The third point was found by the live test and would otherwise make balances look wrong.

## D28. How sign-in proves wallet ownership (6 Dec 2026)

**Decision:**

- `POST /auth/challenge` stores a one-time message (nonce, 5-minute lifetime). `POST /auth/joyid` burns the nonce atomically, verifies the signature with CCC (`Signer.verifyMessage`), then checks the signer **owns the claimed address**:
  - **CKB secp256k1 keys:** the address is derived from the public key and compared lock-script to lock-script.
  - **JoyID passkeys:** JoyID's credential API (`JOYID_SERVER_URL`, `/credentials/{address}`) must list that public key for that address. This covers main keys and sub keys.
  - Any other signature type is refused for now.
- Sessions are a random 32-byte token in an HttpOnly, SameSite=Lax cookie (`beatme_session`, Secure in production), valid 30 days. The database stores only its SHA-256.
- First sign-in creates the user and assigns the first free hosted wallet node (row-locked so two sign-ins cannot take the same node); with no free node the user is waitlisted and gets one on a later sign-in.

**Why:** a valid signature alone proves nothing about the address: anyone can sign with their own key and claim yours (tested). JoyID's `verifyCredential` has no default server URL, so it is configured explicitly; without that every JoyID sign-in would fail. The JoyID path is verified with a real passkey in Session 20.

## D29. How the hosted wallet moves money (6 Dec 2026)

**Decision:**

- **Balance** is read live from the user's hosted node: available = channel local balance, locked = offered TLCs (D27).
- **Faucet:** the user's node issues an ordinary invoice and the hub pays it over Fiber. 100 test CKB, once per hour per user; failed claims do not count.
- **Withdraw:** the user's node pays the hub over Fiber, then a treasury wallet pays the same amount on-chain to the user's own address. Minimum 61 CKB (the smallest ordinary CKB cell). Without `TREASURY_PRIVATE_KEY`, withdrawals are switched off.
- If the Fiber leg succeeds but the on-chain leg fails, the history row stays **pending** for a human, and the user is told nothing is lost.
- **Treasury sends are serialised:** each waits until the previous treasury transaction is committed.
- Hosted wallet nodes are configured as `WALLET_NODES=name=url,...` and registered at startup with their pubkey read from the node.

**Why:** the live testnet run showed a second withdrawal a few seconds after the first fails with `TransactionFailedToResolve`, because it tries to spend the first one's change before the node knows about it. Serialising fixed it (two back-to-back withdrawals passed). The live run also showed liquidity drift is real: wallet-1 ran down to 36.82 CKB and the balance check correctly refused a 61 CKB withdrawal.

## D30. How the referee locks, pays out and recovers (6 Dec 2026)

**Decision:**

- **Accept** claims the bounty with a conditional update (only one of two racing opponents wins), then locks it before answering: new preimage (encrypted at rest with AES-256-GCM, `PREIMAGE_KEY`), hold invoice on the opponent's node, payment from the challenger's node, and a wait (up to `BOUNTY_LOCK_TIMEOUT_SECONDS`) for the invoice to be `Received`.
- **Any lock failure** cancels the invoice, returning anything already held, and ends the bounty as `lock_failed`. Nothing is taken.
- **Settle and release are idempotent:** they read the invoice state first, so a retry after a crash never pays twice. A bounty becomes `paid` only when the challenger's payment shows `Success`, and `released` only when it shows `Failed` (funds back).
- **Every Fiber call** is written to the `payments` table.
- **On startup** the server recovers: a bounty caught in `accepted`/`locking` is released and marked `lock_failed`; a game with a recorded outcome but no payout is paid out. Posted bounties expire after 24 hours (checked every minute).
- A free-play challenge creates the game room on accept and never touches Fiber.

**Why:** the live testnet run showed `cancel_invoice` returns `Cancelled` immediately while the challenger's funds come back a moment later. Marking the bounty `released` at that point would tell the user their money was back before it was. Waiting for the payer's side made all three live runs exact to the shannon.

## D31. How the game server runs a game (6 Dec 2026)

**Decision:**

- One WebSocket per client at `/ws`. The session cookie is checked **before** the upgrade (401 without one). Messages over 16 KB are refused.
- The server is the only authority: moves go through `playMove`, and each connection receives `view(state, seat)` for its own seat, so hidden information never leaves the server (tested with Battleship).
- **Rooms** load from the database on first use and process one message at a time (a per-room queue), so two moves can never interleave. State, move log and clocks are saved after every move.
- **Clocks** run on the server for the seats in `toMove`; increments are added after each move; a timer wakes when the first running clock would hit zero and the player whose clock ran out loses.
- **Disconnects:** the opponent is told at once with `forfeitAt`; after 60 s away the absent player loses (`abandon`, D8). Coming back cancels it.
- **No-shows:** if both players have not joined within `GAME_NO_SHOW_MINUTES` (default 5) of the lock, the game is void and the bounty released.
- When a game ends: `result` to both players, then the referee pays out, then `payment_update`. If the payout fails, the outcome is already saved and startup recovery completes it.

**Why:** the server must decide everything that moves money. Per-room ordering avoids race conditions without database locks on every move.

## D32. Design system: nervos.org's dark mode, Bricolage Grotesque and Inter (7 Dec 2026)

**Decision:** a dark, premium design system (docs/DESIGN.md): true black, near-black surfaces, white-alpha hairlines, CKB mint `#18efb1` as the single accent, iris `#5700ff` and lilac `#bb9bff` as the second voice, small radii, frosted navigation, a fine grain overlay. Headings in **Bricolage Grotesque**, text in **Inter**, both self-hosted variable fonts.

**Why:** the team asked for the official CKB site's dark, premium feel. Values were read from nervos.org's own stylesheets: black and white base, `--colorSecond: #18efb1` in dark mode, `#5700ff`, the pastel accents, 3-4px radii and `backdrop-filter: blur(7.5px)`. nervos.org uses Articulat CF, a paid font, so we use Bricolage Grotesque as requested. opencircle.com refused connections from our environment, so its font could not be identified; the body font can be swapped in one line once it is known.

## D33. A lean, installable web app (7 Dec 2026)

**Decision:**

- **wouter** for routing instead of React Router, and every screen after the landing page is lazy-loaded.
- The shared package has a dependency-free `@beatme/shared/catalog` entry, so the landing page does not load zod.
- **vite-plugin-pwa** (Workbox) precaches the app shell, Latin fonts, icons and the hero loop; other font subsets are cached on first use; `/api` and `/ws` are never cached. Updates install automatically.
- The hero is a generated 4-second loop: 43 KB WebM and 34 KB MP4, plus a 6 KB poster.

**Why:** the team asked for the best possible optimisation. Measured on the production build: React Router was about a third of the JavaScript and zod was pulled in by the game list. After the changes the first load is 77 KB of gzipped JavaScript and 7 KB of CSS, and the whole offline cache is 469 KB (it was 841 KB before limiting fonts).

## D34. Safety limits: caps, timing check and reports (6 Dec 2026)

**Decision:**

- **Caps by account age:** 50 CKB per bounty on the first day, 200 CKB after a day, 1,000 CKB after a week (`bountyCapFor`). At most 3 open bounties wait at once; friend links are not limited.
- **Chess timing check:** when a chess game ends in a win, the winner's think times are checked (after their first 6 moves, at least 12 more, average above 1.5 s). If they vary by less than 15% around their average, as an engine relayed at a fixed delay does, the game is void (`flagged`) and the bounty released.
- **Reports:** either player in a paid game can report the other for review. The report is stored (once per game, at most 2 per player a day) and **the game carries on** and pays out on its real result.

**Why:** PRD section 12. Most cheating comes from new accounts (chess.com: about 40% of closed accounts are under two weeks old), so caps grow with age. Hold invoices make all of this cheap and safe: a flagged or reported game is simply cancelled, so funds return without anyone clawing money back.

**Changed after the security review (6 Dec):** the first version stopped a reported game and released the bounty. A losing challenger could then report to get their money back, so a report no longer changes the payout. The timing check is what acts during a game; reports are evidence for review. The timing check is deliberately conservative: it misses careful cheaters rather than flag real players. A Stockfish accuracy check is the next step.

## D35. Deposits from an on-chain address (6 Dec 2026)

**Decision:** each player gets their own CKB deposit address, derived from the treasury key and their user id with HMAC-SHA256 (nothing extra stored). A watcher checks watched addresses every 20 seconds. Each plain CKB cell at least 3 blocks deep is recorded once, credited into the game wallet over Fiber (the hub pays the player's node) as far as their channel has room, and then swept to the treasury, which pays withdrawals. Anything that does not fit stays pending and is credited later.

**Why:** players asked to fund their wallet from the public CKB testnet faucet. The faucet pays on-chain, but the game balance lives in a Fiber channel, so a deposit is converted by the hub. Crediting only what fits avoids failed payments when the faucet sends more than a channel holds.

## D36. Security review (6 Dec 2026)

**Decision:** three independent review rounds of the auth layer, the money paths, the web app, the game rules and the repository, plus a load test; every finding fixed with a test. The details and the remaining limits are in [SECURITY.md](SECURITY.md).

**Why:** BeatMe moves value. The rounds found real problems the tests had not: a report could void a lost game, the hold invoice could expire mid-game, timed-out payments were treated as failed (double credits), throwaway accounts could take every wallet node, and there was no Origin check. The load test found a race in handing out wallet nodes.
