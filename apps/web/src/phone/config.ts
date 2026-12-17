/** Phone mode's fixed settings: the public Fiber hub, the relays and the referee. */

/** Nervos' public testnet node every phone opens its channel to (proven in the spike). */
export const THRALL = "024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042";
export const BOOTNODES = [
  "/dns4/thrall.fiber.channel/tcp/443/wss/p2p/Qmes1EBD4yNo9Ywkfe6eRw9tG1nVNGLDmMud1xJMsoYFKy",
  "/dns4/onyxia.fiber.channel/tcp/443/wss/p2p/QmdyQWjPtbK4NWWsvy8s69NGJaQULwgeQDT5ZpNDrTNaeV",
];
export const CKB_RPC = "https://testnet.ckbapp.dev/";

/** Relays tested 13 Dec 2026: each accepts and relays both BeatMe event kinds within seconds. */
export const RELAYS = ["wss://relay.damus.io", "wss://nos.lol", "wss://relay.primal.net"];

export const REFEREE_URL: string =
  (import.meta.env.VITE_REFEREE_URL as string | undefined) ?? "http://localhost:8787";

export const SHANNONS = 100_000_000n;
/** The channel a new phone opens to thrall. */
export const CHANNEL_FUNDING = 400n * SHANNONS;
/** On-chain CKB needed to open it: the channel plus the fee and the change cell. */
export const OPEN_NEEDS = 500n * SHANNONS;
/** Pushed to thrall once, so thrall's side of the channel can carry bounties to this phone. */
export const INBOUND_PUSH = 100n * SHANNONS;
/** Below this on thrall's side, the phone tops up its inbound room. */
export const INBOUND_MIN = 100n * SHANNONS;

/** A hold invoice must outlive the game: 2 hours of play plus locking and the claim. */
export const HOLD_INVOICE_EXPIRY_SECONDS = 3 * 60 * 60;

export const FAUCET_URL = "https://faucet.nervos.org/";
