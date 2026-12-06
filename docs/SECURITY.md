# Security

BeatMe moves real value on CKB testnet, so the money paths were reviewed three times by independent reviewers and every finding was fixed and covered by a test. This page explains what protects players' CKB, what we fixed, and what is still a known limit.

## What protects the money

| Step                          | Protection                                                                                                                                                                                                                                                                                                               |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Sign-in**                   | A one-time challenge (128-bit nonce, 5 minutes, consumed atomically) signed by the player's wallet. For secp256k1 keys the address is derived from the signing key; for JoyID the passkey is checked against the address with JoyID's credential API. The message names the website.                                     |
| **Sessions**                  | A 256-bit random token in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` on https. Only its SHA-256 hash is stored. Expired sessions and challenges are deleted every minute.                                                                                                                                            |
| **Requests from other sites** | POSTs and WebSocket upgrades must come from the app's own origin (`WEB_ORIGIN`); browsers always send `Origin` on these, so a page on another origin cannot act as the player.                                                                                                                                           |
| **Escrow**                    | The bounty is a Fiber **hold invoice** on the opponent's node. Only the referee knows the preimage, encrypted at rest with AES-256-GCM (separate `PREIMAGE_KEY`, fresh IV, full 16-byte tag). Nobody else can settle it.                                                                                                 |
| **Payout**                    | Status changes go through a state machine and a conditional `UPDATE` on the old status, so two requests can never both pay. Settle and release are idempotent and check Fiber before acting. "Released" is only recorded once the challenger's own node shows the money back.                                            |
| **Unclear payments**          | A payment that times out is never counted as failed: the payer's record is asked, then the payee's invoice decides (an open invoice is cancelled first, so it can never be paid later). History rows keep their payment hash so they can be finished later.                                                              |
| **Deposits**                  | Each player's deposit address is derived from the treasury key and their id. Only plain CKB cells (no type script, no data), at least 3 blocks deep, are credited, each once (keyed by out point). A credit in flight is recorded before paying. Sweeps spend exactly the recorded cells.                                |
| **Withdrawals**               | The on-chain payment is only sent after the player's Fiber payment to the hub succeeded. The row is marked `sending` first, so an unclear failure is left for a person rather than sent twice.                                                                                                                           |
| **Fair play**                 | Games are server-authoritative: every move is parsed and checked by the game module, and each player only receives their own view (Battleship fleets, Ludo dice and Rock-Paper-Scissors choices stay hidden). Chess wins with engine-like timing are void. Games end at 60 minutes, well inside the 3-hour hold invoice. |
| **Abuse limits**              | 300 requests a minute per IP, 10 sign-ins a minute, 5 faucet claims an hour. Bounty caps by account age (50, 200, then 1,000 CKB). WebSocket: 20 messages a second per connection, 5 sockets per player. Wallet nodes are handed out on first real use and idle, empty ones return to the pool.                          |

## Review history

Three review rounds covered the auth and HTTP layer, the money paths, the web app, the game rules and the repository. The main findings, all fixed:

- **A report could void a lost game.** A losing challenger could report the opponent and get the bounty back. Reports are now evidence for review; the game pays out on its real result.
- **The hold invoice could expire mid-game** (10 minutes, while games with increments could run longer). Invoices now live 3 hours and games end at 60 minutes.
- **Timed-out payments were marked failed** although they could still land: a deposit could be paid twice and a withdrawal could take money while saying it had not. Unclear payments now stay pending and are resolved against the payee's invoice.
- **Throwaway accounts could take every wallet node.** Nodes are now assigned on first real use, after an accept wins the race, and released when idle and empty.
- **No Origin check,** so a same-site page could act as a player. Fixed, with security headers and a frame ban against clickjacking.
- **Smaller fixes:** faucet races, sweeps taking unrecorded deposits, a sub-CKB remainder blocking deposits, short GCM tags, truncated stored moves, the draughts capture cap, a node-assignment race found by the load test, and recovery after restarts (stuck lock cancellations, unpaid finished games, game timers).

No secret has ever been committed: `.env`, `*.key` and `*.pem` are ignored, and the history was checked.

## Production headers

The web app must be served with these headers (the Vite dev and preview servers already send them):

```
Content-Security-Policy: frame-ancestors 'none'; object-src 'none'; base-uri 'self'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

The API adds `default-src 'none'` to its own JSON responses. Set `WEB_ORIGIN` to the site's https origin, and `TRUST_PROXY=1` when one reverse proxy sits in front of the API.

## Known limits

- **Custodial wallets.** Players' game wallets are Fiber nodes we host. The escrow itself is trustless, the wallets are not. The [browser-node spike](SPIKE-BROWSER-NODE.md) shows the path to self-custody.
- **One server process.** The per-player locks for the faucet and withdrawals are in memory, which is correct for the single-process deployment we run; several processes would need database locks.
- **Reviewer tooling.** Reports are stored but there is no admin screen yet; reviewing them is a database query.
- **Test wallet.** "Use a test wallet" keeps a testnet key in the browser's local storage. It is for trying BeatMe without JoyID and must be switched off for mainnet.
- **Testnet only.** Mainnet would need wallet limits, terms of service and a check of the law on real-money skill games where it is offered.
