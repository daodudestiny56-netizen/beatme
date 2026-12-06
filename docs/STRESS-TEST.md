# Load test

How much can one BeatMe server take? We ran the real server code against thousands of simulated players on one laptop, and report what held up and what did not.

## Method

- **The server** ([`scripts/stress/server.ts`](../apps/server/scripts/stress/server.ts)) runs BeatMe's real server code: the same API, sign-in, wallet, bounty service, referee and WebSocket game server, against a real PostgreSQL 17 database. Production settings: JSON logs, per-IP rate limits on, `TRUST_PROXY=1` so each simulated player arrives from their own IP.
- **Fiber is simulated** in memory (the same fake network the tests use), with one hosted wallet node per player. Hold invoices lock, settle and release through the real referee code; only the network hop to real Fiber nodes is skipped. Real Fiber timings are in the [end-to-end tests](../README.md#tested-on-testnet): about 0.3 s to lock and about 1 s to pay.
- **The players** ([`scripts/stress/load.ts`](../apps/server/scripts/stress/load.ts)) do what the app does:
  1. **Sign up:** a new CKB key signs the server's challenge (a real secp256k1 signature, verified by the server), gets a session and confirms 18+.
  2. **Browse:** random players load their profile, wallet, open bounties and own bounties, as fast as the server answers.
  3. **Play:** pairs create a challenge, accept it, connect over WebSocket and play Connect Four to a win, thinking 1.5 to 4 seconds per move. One game in five carries a 10 CKB bounty locked and settled on (simulated) Fiber; every paid wallet is checked to the shannon afterwards. Games start over 30 seconds and every socket stays open until all games end.
- **The machine:** a Windows laptop with 4 cores and 8 GB of RAM, also running PostgreSQL, the load generator and three real Fiber nodes. The server is one Node.js process, so it uses one core.

## Results

### 10,000 accounts, 2,500 games at once

| Phase           | Result                                                                                                                                                                                                |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sign-up**     | **10,000 accounts in 155 s** (64 a second), each with a verified wallet signature. Whole sign-up p50 0.94 s, p95 1.31 s. No errors.                                                                   |
| **Browse**      | **346 requests a second** across all 10,000 accounts for 60 s at 256 concurrent clients. p50 0.4 to 0.9 s, p95 1 to 2 s. No errors.                                                                   |
| **Play**        | All **5,000 players connected at once.** The server's single core was saturated: moves took 10.5 s to come back (p50) and only 422 of 2,500 games finished within the test's 3-minute limit per game. |
| **Correctness** | **0 wrong outcomes, 0 of 407 paid wallets wrong.** Overloaded, the server got slow, not wrong.                                                                                                        |

### 1,000 accounts, 500 games at once

| Phase           | Result                                                                                                                                                                      |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Play**        | **All 500 games finished**, 1,000 players connected. Move round trip p50 **26 ms**, p95 0.64 s. Challenge, accept and connect all under 8 s at p95, paid bounties included. |
| **Correctness** | **0 wrong outcomes, 0 of 100 paid wallets wrong.**                                                                                                                          |
| **Server**      | 440 MB of memory, one core.                                                                                                                                                 |

Raw numbers: [`results-10k-users-2500-games.json`](../apps/server/scripts/stress/results-10k-users-2500-games.json) and [`results-1k-users-500-games.json`](../apps/server/scripts/stress/results-1k-users-500-games.json).

## What we learned

- **One server process comfortably runs about 500 simultaneous games** (1,000 players) on one laptop core. Every game here is a live, server-checked game with clocks and, for one in five, a bounty on Fiber.
- **The limit is one CPU core.** At 2,500 games the event loop was busy 100% of the time. The costly work is checking wallet signatures in JavaScript at sign-in, and parsing, validating and saving the game state on every move.
- **It fails safe.** Under overload nothing was paid wrongly and no game ended wrongly: requests waited. That is the property that matters most for a product that moves money.
- **The load test found a real bug.** When many newcomers got a wallet at the same moment, two could be offered the same node; the database refused the second and that player got an error. Fixed (the assignment now retries), and covered by a test.

## Scaling further

In order of cost:

1. **More processes.** Games are independent, so they shard cleanly by game id: run one server process per core behind the proxy and route each game's WebSocket to its process. Four cores is roughly four times the games.
2. **Signature checks on worker threads,** so sign-in bursts do not slow running games.
3. **Save moves less often** (in memory, saved every few moves and at the end) instead of writing the whole state on every move.
4. **Fiber itself is the other limit:** one hosted wallet node per player does not scale to many thousands of players. That needs a liquidity service provider, or players running their own nodes in the browser, which we have [already shown working](SPIKE-BROWSER-NODE.md).

## Run it yourself

```sh
pnpm --filter @beatme/server db:start                      # PostgreSQL, if not running
STRESS_WALLETS=10000 pnpm --filter @beatme/server stress:server
STRESS_USERS=10000 STRESS_PAIRS=2500 pnpm --filter @beatme/server stress:load
```

The server drops and recreates its own `beatme_stress` database on each start.
