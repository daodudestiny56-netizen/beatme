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
