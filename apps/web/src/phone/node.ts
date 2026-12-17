/**
 * The player's own Fiber node, running in this tab (fiber-js / WebAssembly). Loaded only when a
 * player opens phone mode: the package is 16 MB of code.
 *
 * Its keys live on this phone (localStorage). Its channel goes to the public testnet node thrall;
 * payments to other phones route through thrall as a trampoline hop.
 */
import { ccc } from "@ckb-ccc/core";
import type { Fiber } from "@nervosnetwork/fiber-js";

import {
  BOOTNODES,
  CHANNEL_FUNDING,
  CKB_RPC,
  HOLD_INVOICE_EXPIRY_SECONDS,
  INBOUND_MIN,
  INBOUND_PUSH,
  OPEN_NEEDS,
  THRALL,
} from "./config.js";

const KEYS = "beatme.phone.node";
const hexOf = (bytes: Uint8Array) =>
  `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
const bytesOf = (hex: string) =>
  new Uint8Array((hex.replace(/^0x/, "").match(/../g) ?? []).map((b) => parseInt(b, 16)));
const toHexAmount = (n: bigint) => `0x${n.toString(16)}`;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type NodePhase = "off" | "loading" | "starting" | "running" | "error" | "busy-elsewhere";

export interface ChannelInfo {
  state: string;
  ready: boolean;
  /** Spendable by this phone (shannons). */
  local: bigint;
  /** On thrall's side: what this phone can receive (shannons). */
  remote: bigint;
}

export interface NodeSnapshot {
  phase: NodePhase;
  error: string | null;
  pubkey: string | null;
  address: string | null;
  /** On-chain CKB at the node's address (shannons), null until first checked. */
  onchain: bigint | null;
  channel: ChannelInfo | null;
  connected: boolean;
  /** What the player should do next. */
  step: "start" | "fund" | "open" | "opening" | "inbound" | "ready";
  startMs: number | null;
}

let snapshot: NodeSnapshot = {
  phase: "off",
  error: null,
  pubkey: null,
  address: null,
  onchain: null,
  channel: null,
  connected: false,
  step: "start",
  startMs: null,
};
const listeners = new Set<() => void>();
let fiber: Fiber | null = null;
let ckbKey: string | null = null;
let poller: ReturnType<typeof setInterval> | null = null;
let pushing = false;

function stepOf(s: NodeSnapshot): NodeSnapshot["step"] {
  if (s.phase !== "running") return "start";
  if (s.channel?.ready) return s.channel.remote < INBOUND_MIN ? "inbound" : "ready";
  if (s.channel) return "opening";
  if (s.onchain !== null && s.onchain >= OPEN_NEEDS) return "open";
  return "fund";
}

function set(patch: Partial<NodeSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  snapshot = { ...snapshot, step: stepOf(snapshot) };
  for (const listener of listeners) listener();
}

export const nodeStore = {
  get: () => snapshot,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

function storedKeys(): { ckbKey: string; fiberKey: string } | null {
  try {
    const raw = localStorage.getItem(KEYS);
    return raw ? (JSON.parse(raw) as { ckbKey: string; fiberKey: string }) : null;
  } catch {
    return null;
  }
}

export function hasSavedNode(): boolean {
  try {
    return localStorage.getItem(KEYS) !== null;
  } catch {
    return false;
  }
}

/** Runs a Fiber RPC method on the node. */
export async function invoke<T = unknown>(method: string, params?: object): Promise<T> {
  if (!fiber) throw new Error("Your node isn't running");
  return (await fiber.invokeCommand(method, params === undefined ? [] : [params])) as T;
}

/**
 * Starts the node once per browser: a Web Lock keeps a second tab from opening the same node's
 * database, which would corrupt the channel state.
 */
export function startNode(): Promise<void> {
  if (snapshot.phase !== "off" && snapshot.phase !== "error") return Promise.resolve();
  if (!navigator.locks) {
    set({ phase: "error", error: "Open BeatMe over HTTPS in a browser with Web Locks support." });
    return Promise.resolve();
  }
  set({ phase: "loading", error: null });
  return new Promise((resolve) => {
    void navigator.locks
      .request("beatme-fiber-node", { ifAvailable: true }, async (lock) => {
        if (!lock) {
          set({ phase: "busy-elsewhere" });
          resolve();
          return;
        }
        try {
          await boot();
        } catch (error) {
          set({ phase: "error", error: error instanceof Error ? error.message : String(error) });
          resolve();
          return;
        }
        resolve();
        // Hold the lock for as long as this tab lives.
        await new Promise<never>(() => undefined);
      })
      .catch((error: unknown) => {
        set({ phase: "error", error: String(error) });
        resolve();
      });
  });
}

async function boot() {
  if (!globalThis.crossOriginIsolated) {
    throw new Error("This page isn't cross-origin isolated, so your node can't run here.");
  }
  set({ phase: "loading", error: null });
  const t0 = performance.now();
  const [{ Fiber, randomSecretKey }, { parseDocument }] = await Promise.all([
    import("@nervosnetwork/fiber-js"),
    import("yaml"),
  ]);
  set({ phase: "starting" });
  const keys = storedKeys() ?? {
    ckbKey: hexOf(randomSecretKey()),
    fiberKey: hexOf(randomSecretKey()),
  };
  localStorage.setItem(KEYS, JSON.stringify(keys));
  ckbKey = keys.ckbKey;

  const node = new Fiber();
  const config = parseDocument(node.getDefaultConfig("testnet", CKB_RPC), { schema: "failsafe" });
  config.setIn(["fiber", "listening_addr"], "/ip4/127.0.0.1/tcp/8228");
  config.setIn(["fiber", "bootnode_addrs"], BOOTNODES);
  config.setIn(["fiber", "announce_listening_addr"], "false");
  await node.start(
    config.toString({ lineWidth: 0 }),
    bytesOf(keys.fiberKey),
    bytesOf(keys.ckbKey),
    undefined,
    "info",
    "/beatme",
  );
  fiber = node;
  const info = await node.nodeInfo();
  const address = await new ccc.SignerCkbPrivateKey(
    new ccc.ClientPublicTestnet(),
    keys.ckbKey,
  ).getRecommendedAddress();
  set({
    phase: "running",
    pubkey: info.pubkey,
    address,
    startMs: Math.round(performance.now() - t0),
  });

  // Save the latest channel state before the tab goes away (fiber-js guarantees it once stop()
  // resolves); a phone that kills the tab without this can lose its last channel update.
  addEventListener("pagehide", () => void node.stop().catch(() => undefined));
  void refresh();
  poller = setInterval(() => void refresh(), 5_000);
}

let onchainCheckedAt = 0;

/** Re-reads peers, the channel to thrall and (every 15 s) the on-chain balance. */
export async function refresh(): Promise<void> {
  if (!fiber || !ckbKey) return;
  try {
    const [{ peers }, { channels }] = await Promise.all([
      invoke<{ peers: { pubkey: string }[] }>("list_peers"),
      invoke<{
        channels: {
          pubkey: string;
          state: { state_name: string };
          local_balance: string;
          remote_balance: string;
        }[];
      }>("list_channels", {}),
    ]);
    const c = channels.find((ch) => ch.pubkey === THRALL && !/CLOSED/i.test(ch.state.state_name));
    const patch: Partial<NodeSnapshot> = {
      connected: peers.some((p) => p.pubkey === THRALL),
      channel: c
        ? {
            state: c.state.state_name,
            ready: /^(ChannelReady|CHANNEL_READY)$/.test(c.state.state_name),
            local: BigInt(c.local_balance),
            remote: BigInt(c.remote_balance),
          }
        : null,
    };
    if (Date.now() - onchainCheckedAt > 15_000 || snapshot.onchain === null) {
      onchainCheckedAt = Date.now();
      const client = new ccc.ClientPublicTestnet();
      const { script } = await ccc.Address.fromString(snapshot.address!, client);
      patch.onchain = await client.getBalance([script]);
    }
    set(patch);

  } catch (error) {
    console.warn("node refresh failed", error);
  }
}

/** Opens the phone's channel to thrall from its on-chain CKB (about 2 minutes on testnet). */
export async function openChannel(): Promise<void> {
  for (let i = 0; i < 30 && !snapshot.connected; i++) {
    await refresh();
    if (!snapshot.connected) await sleep(2_000);
  }
  if (!snapshot.connected) throw new Error("Can't reach the Fiber network yet. Try again.");
  await invoke("open_channel", {
    pubkey: THRALL,
    funding_amount: toHexAmount(CHANNEL_FUNDING),
    public: false,
  });
  await refresh();
}

/**
 * thrall accepts a channel but puts nothing on its own side, so a new phone could pay but not be
 * paid. Pushing some CKB across once gives thrall room to forward bounties to this phone.
 */
export async function makeInboundRoom(): Promise<void> {
  if (pushing) return;
  const channel = snapshot.channel;
  if (!channel?.ready || !snapshot.connected) throw new Error("Wait for your channel to connect.");
  const amount = INBOUND_PUSH - channel.remote;
  if (amount <= 0n) return;
  if (channel.local < amount + 101n * 100_000_000n) throw new Error("This channel needs more spendable capacity to support 100 CKB in both directions.");
  pushing = true;
  try {
    const sent = await invoke<{ payment_hash: string }>("send_payment", {
      target_pubkey: THRALL,
      amount: toHexAmount(amount),
      keysend: true,
    });
    for (let i = 0; i < 60; i++) {
      const p = await invoke<{ status: string }>("get_payment", {
        payment_hash: sent.payment_hash,
      });
      if (p.status === "Success") return;
      if (p.status === "Failed") throw new Error("The hub payment failed. Check your channel balance and connection.");
      await sleep(1_000);
    }
    throw new Error("The hub payment is still unconfirmed. Check your channel balance before trying again.");
  } finally {
    pushing = false;
    await refresh();
  }
}

/** A hold invoice for the referee's payment hash: the bounty is held here, not paid. */
export async function createHoldInvoice(input: {
  amount: bigint;
  paymentHash: string;
  description: string;
}): Promise<string> {
  const result = await invoke<{ invoice_address: string }>("new_invoice", {
    amount: toHexAmount(input.amount),
    currency: "Fibt",
    description: input.description,
    payment_hash: input.paymentHash,
    hash_algorithm: "sha256",
    expiry: toHexAmount(BigInt(HOLD_INVOICE_EXPIRY_SECONDS)),
  });
  return result.invoice_address;
}

export type InvoiceStatus = "Open" | "Received" | "Paid" | "Cancelled" | "Expired";

export async function invoiceStatus(paymentHash: string): Promise<InvoiceStatus> {
  return (await invoke<{ status: InvoiceStatus }>("get_invoice", { payment_hash: paymentHash }))
    .status;
}

/** Pays another phone's hold invoice, routing through thrall. */
export async function payInvoice(invoice: string, amount: bigint): Promise<string> {
  await refresh();
  if (!snapshot.connected || !snapshot.channel?.ready) {
    throw new Error(
      "Open My node and wait for a connected, ready Fiber channel before locking the bounty.",
    );
  }
  if (snapshot.channel.local < amount) {
    throw new Error(
      "Your Fiber channel has too little spendable CKB. Check Can spend in My node and choose a smaller bounty or play for free.",
    );
  }
  const sent = await invoke<{ payment_hash: string }>("send_payment", {
    invoice,
    trampoline_hops: [THRALL],
  });
  return sent.payment_hash;
}

export async function paymentStatus(paymentHash: string): Promise<string> {
  return (await invoke<{ status: string }>("get_payment", { payment_hash: paymentHash })).status;
}

/** Takes the held bounty, with the preimage the referee released for a proven win. */
export async function settleInvoice(paymentHash: string, preimage: string): Promise<void> {
  await invoke("settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
}

/** Sends the held bounty back to the challenger. */
export async function cancelInvoice(paymentHash: string): Promise<void> {
  await invoke("cancel_invoice", { payment_hash: paymentHash });
}

export function stopPolling(): void {
  if (poller) clearInterval(poller);
}
