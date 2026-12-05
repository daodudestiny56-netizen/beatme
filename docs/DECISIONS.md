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
