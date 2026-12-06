# Day 1 Fiber spike: results

**Decision: GO.** The hold-invoice bounty mechanism in PRD section 8 works on Fiber testnet, faster than every target, four runs out of four.

- **Date:** 6 Dec 2026
- **Fiber:** fnn v0.10.1 (`d9b6bbd`), official Windows build, CKB testnet
- **Script:** [`infra/fiber/src/spike/run.ts`](../infra/fiber/src/spike/run.ts) (`pnpm fiber spike`)
- **Setup:** see [`infra/fiber/README.md`](../infra/fiber/README.md)

```
wallet-1 (challenger)  <-- channel -->  hub  <-- channel -->  wallet-2 (opponent)
```

Each channel was funded with 500 CKB by the wallet and 500 CKB by the hub, and showed **400 CKB spendable per side**: 100 CKB per side stays locked as the channel cell's reserve.

## Results

Bounty size 10 CKB. Times are wall-clock from the RPC call until the state is confirmed by polling (250 ms interval), so real latency is a little lower.

| Test                                             | Run 1         | Run 2         | Run 3         | Run 4 (zero fee) | Target      | Result   |
| ------------------------------------------------ | ------------- | ------------- | ------------- | ---------------- | ----------- | -------- |
| Lock: invoice `Received`, payer `Inflight`       | 0.41 s        | 0.38 s        | 0.39 s        | 0.37 s           | (none)      | PASS     |
| Settle: invoice `Paid`, payer `Success`          | 0.29 s        | 0.29 s        | 0.28 s        | 0.30 s           | under 5 s   | **PASS** |
| Cancel: payer's funds back, payer `Failed`       | 0.30 s        | 0.27 s        | 0.28 s        | 0.31 s           | under 60 s  | **PASS** |
| 10 concurrent holds lock                         | 10/10, 0.40 s | 10/10, 0.40 s | 10/10, 0.38 s | 10/10, 0.73 s    | all lock    | **PASS** |
| 10 concurrent holds resolve (5 settle, 5 cancel) | all correct   | all correct   | all correct   | all correct      | all resolve | **PASS** |

After runs 1-3, the channel balances matched exactly: 18 settled bounties moved 180 CKB to wallet-2 (400 to 580), wallet-1 paid 180 CKB plus 0.18 CKB of hub routing fees, every cancelled bounty came back in full, and nothing was left held.

## What we learned

1. **`cancel_invoice` works on a held payment.** The RPC docs say only `Open` invoices can be cancelled; the v0.10.1 source and this test both show a `Received` hold invoice cancels, and the payer's funds return in about 0.3 s. This is the release path for every challenger win, draw and void game (D15).
2. **`hash_algorithm: "sha256"` works** for hold invoices, so the referee uses Node's built-in SHA-256 (D14).
3. **The hub must route for free.** By default it charges 0.1%, so a 10 CKB bounty locked 10.01 CKB. With `tlc_fee_proportional_millionths: 0` on the hub, a 10 CKB bounty locks exactly 10 CKB (D20).
4. **Channels must be opened one at a time.** The hub funds its side of every channel; opened together, the second fails with "capacity not enough" because the hub's change output is not yet confirmed. `pnpm fiber channels` now opens them sequentially (about 2-4 minutes each on testnet).
5. **Liquidity drifts.** After 18 bounties, wallet-1 had 219.82 CKB left and wallet-2 580. Hosted wallets will need topping up or rebalancing between games (Session 15, wallet service).
6. **Memory is small.** Each fnn node uses 32 MB idle and 40-62 MB under this load, with a 152 MB peak. Ten hosted wallets plus the hub fit comfortably in 2 GB.

## Not tested yet (and where it will be)

| Risk                                                                               | Where                                |
| ---------------------------------------------------------------------------------- | ------------------------------------ |
| A node or the server restarting while a bounty is held                             | Session 16 (bounty service recovery) |
| The hold expiry backstop (`final_expiry_delta`, minimum 16 hours per the RPC docs) | Session 16                           |
| Peer disconnects during a held payment (known issue #1791, force-close)            | Session 29 (hardening)               |
| JoyID sign-in on testnet                                                           | Session 20                           |
| fiber-js browser node (stretch)                                                    | After Session 20, if time allows     |
