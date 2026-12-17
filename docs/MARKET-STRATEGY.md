# BeatMe: Market Research and Go-to-Market Strategy

## Executive view

BeatMe has a credible product wedge, but market fit and a material inflow of CKB are not yet
proven. Its strongest hackathon story is demonstrable: players can challenge each other in
familiar games and use Fiber hold invoices for peer-to-peer testnet bounties. Phone mode also runs
a Fiber node in each player's browser instead of routing those players through BeatMe-hosted
wallet nodes.

The opportunity is to make local, social play easier and more trustworthy, not to promise that
crypto adoption statistics automatically translate into BeatMe users. Start with free games and
community-led challenges. Validate that people return before adding more monetary incentives or
spending on acquisition.

## What the public evidence supports

| Evidence | What it supports | What it does not prove |
| --- | --- | --- |
| [DataReportal, Digital 2026: Nigeria](https://datareportal.com/reports/digital-2026-nigeria) estimates 109 million internet users (45.5% penetration) and 47.8 million social-media user identities in October 2025. | There is a large potential online distribution base for a mobile-first product and shareable challenges. | These are not counts of gamers, unique monthly active users, adults, or people willing to wager. Social-media identities are not necessarily unique people. |
| [Chainalysis, 2026 Global Crypto Adoption Index](https://www.chainalysis.com/blog/2026-global-crypto-adoption-index/) ranks Nigeria third overall, first in the domestic peer-to-peer component and first in the cross-border component. The index covers July 2025–June 2026. | Crypto activity is familiar enough to justify testing a crypto-enabled product in Nigeria. | The index is not evidence of demand for CKB, Fiber, gaming, or a particular Naira/CKB product. Its country estimates use on-chain activity and service-traffic attribution, with acknowledged data limitations. |
| BeatMe's current product and deployment docs ([phone-mode guide](DEPLOY-PHONE-MODE.md), [Fiber browser-node spike](SPIKE-BROWSER-NODE.md)) describe a live testnet implementation. | The CKB/Fiber use case can be shown, not just proposed: a challenge, held bounty, game result and settlement proof. | Testnet CKB has no market value. Testnet activity is not proof of mainnet payment volume or new CKB demand. |

These are market signals only. The cited reports do not measure the specific target segment:
adults who play familiar local games, want to challenge other players, and will fund or operate a
Fiber-capable wallet. Treat that segment as a hypothesis to test, not a market-size claim.

## Product-market assessment

### Why the idea could work

- **A recognizable social job:** challenge someone you know to a game, agree on a stake, and avoid
  chasing payment afterward.
- **A differentiated CKB demonstration:** Fiber is part of the payment flow, not only a wallet
  connect button or token balance. Phone mode's personal browser nodes are a useful demonstration
  of self-run infrastructure.
- **Natural sharing:** a challenge link can take an opponent directly to a match. Clubs and
  friend groups can create repeat play without depending on broad paid advertising.
- **Local relevance:** Ayo and draughts complement globally familiar games. This is a plausible
  differentiation to test with players, not evidence that these titles alone guarantee growth.

### What could prevent adoption

- **A steep first-use path for paid play:** free phone-mode games can be played without a ready
  channel, but paid bounties require both players to set up a browser node, claim test CKB, open a
  channel and keep the tab available.
- **Location and discovery expectations:** phone mode marks a coarse cell and its neighboring
  cells (roughly 5–10 km) as nearby. It also shows other players seen online through Nostr and
  currently exposes a Challenge action for them; the code does not enforce a strict 5 km maximum.
- **Mobile reliability:** a browser node is not a background service. Browser suspension or
  unexpected shutdown can interrupt play, and channel recovery is not ready for real funds.
- **A split product experience:** the ten-game server-backed app path and the seven-game,
  self-run phone mode have different wallet and onboarding models. JoyID sign-in and persistent
  server matchmaking are future roadmap features; marketing must distinguish them from the live
  phone-mode demo.
- **Trust and classification:** putting a stake or prize around a game can create legal and
  consumer-protection obligations even when the game is skill-based and the platform is not
  house-banked. A local-currency ramp adds financial-service, payment and identity-verification questions.
- **Unproven economics:** free play, a proposed 2–3% fee, sponsorship and branded events are
  hypotheses. Revenue, prize liquidity, support cost and chargeback/dispute handling need pilots.

## Recommended positioning

Lead with **“challenge your friend; the result determines whether the testnet bounty is settled or
returned”**, not “earn crypto” or “play-to-earn.” Explain that:

1. the games are free to play;
2. bounties are optional and currently use CKB testnet;
3. phone-mode Fiber nodes run in the browser and need the tab to remain available;
4. testnet tokens have no monetary value; and
5. real-money play and multi-currency conversion to CKB are future work subject to reliability and legal review.

Against free game platforms, BeatMe should compete on friend-to-friend challenges and settlement,
not on game count or mature matchmaking. Against betting apps, emphasize that BeatMe does not take
the other side of a wager, while avoiding a claim that peer-to-peer skill stakes are exempt from
gaming laws.

## A practical marketing plan

### 1. Discover before scaling

Run 20–30 interviews with adults in the intended communities and observe real play sessions.
Recruit through chess, draughts and Ayo clubs, campus groups and local creators. Ask about current
ways they challenge friends, how they agree on stakes, what goes wrong, whether they want a digital
version, and what wallet or node setup they would tolerate. Show the working product only after
hearing their current behavior to reduce leading questions.

### 2. Run a small community beta

Pick a few existing groups rather than launching broadly. Provide a host or ambassador who can
help both players start, play free matches first, then optionally try a testnet bounty. Use
shareable links and a recurring weekly event. Record where people stop: install/open, node start,
faucet, channel opening, finding an opponent, match completion or repeat use.

### 3. Build the return loop around play, not spending

- Offer one short daily chess tactic or Ayo puzzle, with a streak that can be paused and no
  financial penalty for missing a day.
- Add friend rematches, personal skill progress, club leagues and cosmetic recognition.
- Make push notifications opt-in, useful and easy to disable; do not use pressure or loss-aversion
  copy.
- Keep the core game enjoyable with no bounty. Do not tie access, rank or streak recovery to
  wagering.

### 4. Use community distribution

Create short, honest demo clips showing the challenge, move, locked bounty and settlement proof.
Give club organizers simple share links and weekly formats. Test WhatsApp sharing, campus
ambassadors and creator-hosted matches in separate cohorts so acquisition sources can be compared.
Do not pay for broad installs until the product shows repeat play.

### 5. Treat Naira-to-CKB as an access partnership

The roadmap should be Naira-to-CKB and CKB-to-Naira access through an appropriately authorized
third-party provider, not an assumed in-house exchange. Before implementation, obtain Nigerian
legal advice on the current laws and rules that apply to games with stakes, digital assets,
custody, payment processing, marketing, age checks and KYC/AML. Assess partner availability,
liquidity, fees, support and cash-out reliability. The [SEC Nigeria](https://sec.gov.ng/) and
[Central Bank of Nigeria](https://www.cbn.gov.ng/) are primary regulator sources; their current
requirements and any relevant state-level gaming requirements should be checked with qualified
counsel. This document is not legal advice.

## Hackathon proof and product metrics

The submission should show a real flow, clearly state that it is testnet, and separate technical
proof from market claims:

- **Activation:** landing-to-first-game completion, time to first game, and drop-off at each node
  and channel step.
- **Retention:** day-1, day-7 and day-30 returning players, repeat games per player, and returning
  pairs or clubs. A streak alone is not retention proof.
- **Distribution:** challenge links opened, invite-to-first-game conversion and accepted
  rematches, grouped by source.
- **Payment utility:** unique players who attempt and complete a bounty, successful settlements,
  failures or disputes, settlement time, fees and cash-outs.
- **CKB adoption:** newly funded unique wallets and externally acquired CKB, separately from
  Fiber payment volume, channel capacity and reused liquidity.

Fiber payment volume is not automatically new on-chain volume or net market purchases: channel
liquidity can be reused. Report testnet activity separately from mainnet CKB acquisition, and
never describe gross Fiber payments as guaranteed price impact or net inflow.

For the hackathon demo, the strongest proof is one uninterrupted two-player match, a verified
Fiber settlement result, the working phone-mode node, and a concise explanation of what remains
testnet-only. A small, honest cohort and its funnel data will make a stronger product case than an
unsupported claim of mass adoption.

## References

- DataReportal, [Digital 2026: Nigeria](https://datareportal.com/reports/digital-2026-nigeria)
- Chainalysis, [2026 Global Crypto Adoption Index](https://www.chainalysis.com/blog/2026-global-crypto-adoption-index/)
- Securities and Exchange Commission Nigeria, [official site](https://sec.gov.ng/)
- Central Bank of Nigeria, [official site](https://www.cbn.gov.ng/)
