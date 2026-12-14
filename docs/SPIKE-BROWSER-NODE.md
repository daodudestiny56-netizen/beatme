# Spike: a Fiber node in the player's browser

> **Current status:** This browser-node work has since been integrated into the live
> [phone mode](https://beatme-phone-mode.vercel.app/play) for CKB testnet play. The channel-state
> recovery limitation below still applies; keep the browser open and do not use real funds.

**Question:** can BeatMe run without hosted wallet nodes, with each player's phone running their
own Fiber node in the browser? Run on 6 Dec 2026 against CKB testnet with
[`@nervosnetwork/fiber-js`](https://www.npmjs.com/package/@nervosnetwork/fiber-js) 0.10.1 (the
same Fiber version as our hub, 0.10.1). Code: [`spikes/fiber-browser`](../spikes/fiber-browser).

## Results

| Question                                         | Answer                                                                                                                                                                                                                                         | Evidence     |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| Does a Fiber node run in a browser tab?          | **Yes, in desktop Chrome.** Boots in 9 to 12 s.                                                                                                                                                                                                | `step1.mjs`  |
| Does it run in a phone browser?                  | **Yes, on Android Chrome**: started in 10.7 s and connected to the public testnet in 2.1 s. iPhone not tested yet.                                                                                                                             | `phone.html` |
| Can it reach public testnet nodes?               | **Yes.** Connects to Nervos' public nodes `thrall` and `onyxia` over secure WebSocket within 5 s.                                                                                                                                              | `step1.mjs`  |
| Can it open a channel to a public node?          | **Yes.** Funded on-chain from its own key; `ChannelReady` 95 to 125 s after opening.                                                                                                                                                           | `step2.mjs`  |
| Can a browser node pay another browser node?     | **Yes**, through `thrall` as a trampoline hop.                                                                                                                                                                                                 | `step2.mjs`  |
| Can it create, hold and settle a hold invoice?   | **Yes.** Browser B issued a hold invoice for a hash only the "referee" knew; browser A paid it; it was held on B's side 2.6 s later; B settled with the revealed preimage and A's payment succeeded 0.7 s after that. Fee 0.05 CKB for 10 CKB. | `step2.mjs`  |
| Can it cancel a held payment (the release path)? | **Yes.** B cancelled a held 5 CKB invoice and A's payment came back (`Failed`, funds returned) 1.7 s later.                                                                                                                                    | `step2.mjs`  |
| Does it survive restarts?                        | **Not reliably.** See "State loss" below.                                                                                                                                                                                                      | runs 3 to 5  |

Final balances after the first settle test matched to the hundredth of a CKB: A 100 → 89.95 (paid 10 + 0.05 fee), B 100 → 70 (pushed 40 to `thrall`, received 10).

A second, fresh pair of nodes then ran the whole cycle in one go: channels ready in 119 and 125 s, B pushed 40 CKB for inbound liquidity, a 10 CKB hold invoice was held in 1.85 s and settled in 0.97 s, and a second 5 CKB bounty was cancelled with the money back in 1.66 s.

### State loss

The first pair's browsers were closed without `fiber.stop()`. On the next start, node A had lost its latest channel update: it reported 89.95 CKB where the true balance was 79.90, and the channel was unusable ("max outbound liquidity 0") even after reconnecting to `thrall`. The second pair was stopped with `fiber.stop()`; A stopped cleanly, but **B's `stop()` panicked inside fiber-js** (`gossip.rs: actor alive: SendErr`), which per the library's own docs does not guarantee the last writes were saved.

On phones, where the operating system kills background tabs without warning, this is the biggest risk: a player's channel can be left out of step with the network. In Lightning-style channels publishing an outdated state can even be penalised. A product would need the node's state backed up after every payment and a recovery path, which fiber-js does not provide yet.

## What we learned

1. **It works, and no BeatMe node is needed to move the money.** Two browser tabs paid each other
   through Nervos' public testnet node with a hold invoice, which is exactly BeatMe's escrow.
2. **Inbound liquidity is the real constraint.** `thrall` accepts channels from 100 CKB but puts
   nothing on its own side, so a new browser node can send but cannot receive. In the spike the
   receiver first pushed 40 CKB to `thrall` to create room. In a product, someone has to provide
   that inbound capacity: either the player pushes some of their own funds (as in the spike), or
   a liquidity provider (LSP) node funds its side of new channels. Our own hub already does that
   (it auto-accepts channels of 100 CKB or more and adds 500 CKB of its own).
3. **Private channels need trampoline routing.** Browser nodes' channels are private, so the
   payer cannot see the last hop; naming `thrall` as a trampoline hop lets it route the final step.
4. **Only half the channel funding is spendable.** A 200 CKB channel left 100 CKB to spend; the
   rest is the channel's reserve and the capacity of the on-chain cell.
5. **Browser requirements.** fiber-js shares memory between workers, so the page must be
   cross-origin isolated (`Cross-Origin-Opener-Policy: same-origin`,
   `Cross-Origin-Embedder-Policy: require-corp`) and served over HTTPS (or localhost). Those
   headers can break popup-based sign-in (JoyID) and third-party embeds; to be checked.
6. **Size.** The package is 16 MB of JavaScript (the WebAssembly is embedded). Fine on Wi-Fi,
   heavy on mobile data; it must load only when a player opens their wallet, never on the
   landing page.
7. **Start-up and storage.** The node keeps its state in IndexedDB and takes 9 to 23 s to start,
   so the app should start it in the background as soon as a player signs in.
8. **Lock time if a player vanishes.** In a peer-to-peer escrow the opponent's own node holds the
   bounty. If a losing opponent closes the app without cancelling, the challenger's funds stay
   held until the payment's timeout (hours on testnet defaults) instead of returning in seconds.

## Recommendation at the time of this spike

**The technology worked on testnet, but was not ready to carry real players' money.** Every step
of BeatMe's escrow ran browser to browser with no BeatMe node involved. But inbound liquidity,
state loss when a tab dies, a crash on shutdown, a 7.4 MB download and two minutes plus an on-chain
transaction to open a channel were each a reason a player could get stuck. Phone mode now
demonstrates this flow in the live testnet app; it remains testnet-only until node recovery is
reliable.

The next step is reliable state backup and shutdown recovery, plus liquidity for new players.

## Phone test

Phones only allow cross-origin isolation on HTTPS pages. `phone.html` is a one-button check
(isolation, download, start-up, peers), built with `vite build -c vite.phone.config.js` and
served through a temporary Cloudflare tunnel. Through the tunnel from desktop Chrome: download
37 s (7.4 MB compressed), start 6.5 s, connected to `thrall` in 2 s.

| Phone                                  | Result                                                                                                                                            |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Android Chrome 158 (real phone, 6 Dec) | **Passed.** Isolated, `SharedArrayBuffer` available, downloaded in 23.3 s, node started in 10.7 s (Fiber 0.10.1), connected to `thrall` in 2.1 s. |
| iPhone Safari                          | Not tested yet (no iPhone available).                                                                                                             |
