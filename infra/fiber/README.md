# Local Fiber nodes

Runs a small Fiber Network on CKB **testnet** on your machine: one **hub** that routes every payment, and two hosted **wallet** nodes, each with a channel to the hub. This is what the backend talks to in development, and what the Day 1 spike measures.

```
wallet-1  <-- 500 CKB | 500 CKB -->  hub  <-- 500 CKB | 500 CKB -->  wallet-2
(challenger)                                                          (opponent)
```

| Node     | P2P            | RPC            |
| -------- | -------------- | -------------- |
| hub      | 127.0.0.1:8228 | 127.0.0.1:8227 |
| wallet-1 | 127.0.0.1:8238 | 127.0.0.1:8237 |
| wallet-2 | 127.0.0.1:8248 | 127.0.0.1:8247 |

Fiber version: **fnn v0.10.1**, pinned and verified by SHA-256 (see `src/config.ts`).

## From nothing to open channels

Run these from the repo root.

```sh
pnpm fiber download   # fetch fnn v0.10.1 for this OS and check its SHA-256
pnpm fiber setup      # create keys, node configs and a random key password in infra/fiber/.env
```

`setup` prints a **treasury address**. Claim testnet CKB for it at <https://faucet.nervos.org> (it needs about 2,600 CKB for three nodes), then:

```sh
pnpm fiber fund       # treasury -> each node, in one transaction
pnpm fiber start      # start all nodes (keep this terminal open; logs in nodes/<name>/fnn.log)
pnpm fiber channels   # in a second terminal: connect wallets to the hub and open the channels
pnpm fiber status     # balances, peers and channels
pnpm fiber spike      # the Day 1 hold-invoice tests (docs/SPIKE-RESULTS.md)
```

Every script is safe to re-run. `setup` never overwrites existing keys, and `channels` skips channels that already exist.

## How the hold invoice works here

1. The referee makes a secret preimage `P` and its **sha256** hash `H`.
2. **wallet-2** (the opponent) creates a hold invoice with `payment_hash = H` and `hash_algorithm = "sha256"`.
3. **wallet-1** (the challenger) pays it. The payment goes through the hub and is **held**: the invoice status becomes `Received`.
4. Opponent wins: `settle_invoice(H, P)` on wallet-2. Otherwise: `cancel_invoice(H)`, and the funds return to wallet-1.

## Files (all git-ignored)

| Path                      | What it is                                                             |
| ------------------------- | ---------------------------------------------------------------------- |
| `bin/v0.10.1/`            | The fnn binary and the official testnet config                         |
| `.env`                    | `FIBER_SECRET_KEY_PASSWORD`, which fnn uses to encrypt each node's key |
| `nodes/treasury.key`      | The faucet treasury's private key (plain hex)                          |
| `nodes/<name>/ckb/key`    | The node's CKB key. fnn encrypts it on first start                     |
| `nodes/<name>/address`    | The node's testnet address, saved while the key was still readable     |
| `nodes/<name>/config.yml` | Generated from the official testnet config with exact text edits       |

**Never commit these.** They are testnet-only, but the same layout will hold real keys on the server.

## Notes

- RPC listens on localhost only, so Biscuit auth is off locally. The deployed nodes turn it on (Session 28).
- Local nodes do not announce their addresses, so wallets dial the hub with its full multiaddr (`/ip4/127.0.0.1/tcp/8228/p2p/<peer id>`). The peer id is derived from the hub's pubkey in `src/p2p.ts`.
- The hub auto-accepts each wallet's channel and adds 500 CKB of its own, so payments can flow both ways.
