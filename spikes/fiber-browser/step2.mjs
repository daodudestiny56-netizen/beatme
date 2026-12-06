/**
 * Steps 2 and 3 of the browser-node spike, end to end on CKB testnet:
 *   two Fiber nodes in two Chrome tabs (A = challenger, B = opponent)
 *   -> fund both on-chain -> each opens a channel to the public testnet node "thrall"
 *   -> B issues a HOLD invoice for a payment hash only the "referee" (this script) knows
 *   -> A pays it through thrall -> B sees it held ("Received")
 *   -> the referee reveals the preimage to B -> B settles -> A's payment succeeds.
 * No BeatMe node is involved anywhere.
 *
 *   node step2.mjs
 */
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";

import { ccc } from "@ckb-ccc/core";
import { chromium } from "playwright-core";

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TREASURY = readFileSync(
  new URL("../../infra/fiber/nodes/treasury.key", import.meta.url),
  "utf8",
).trim();
const THRALL = "024714ca19abea4ddc0f3863ffdfb2e2cee76af87c477de4bc67c74a83f8140042";
const CKB = 100_000_000n;
const hex = (n) => `0x${n.toString(16)}`;
const t0 = Date.now();
const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
const log = (...a) => console.log(`[${at()}]`, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Keep node keys and browser profiles between runs, so a rerun resumes instead of refunding.
const STATE_DIR = new URL(`./${process.env.SPIKE_STATE ?? ".spike-state"}/`, import.meta.url);
mkdirSync(STATE_DIR, { recursive: true });
const KEYS_FILE = new URL("keys.json", STATE_DIR);
const keys = existsSync(KEYS_FILE) ? JSON.parse(readFileSync(KEYS_FILE, "utf8")) : {};

const client = new ccc.ClientPublicTestnet();

async function node(name) {
  const context = await chromium.launchPersistentContext(
    new URL(`profile-${name}`, STATE_DIR).pathname.slice(1),
    {
      executablePath: CHROME,
      headless: true,
    },
  );
  const page = context.pages()[0] ?? (await context.newPage());
  page.on("pageerror", (e) => log(`[${name} pageerror]`, e.message));
  page.on("console", (m) => {
    const t = m.text();
    if (/ERROR|WARN|panick/i.test(t) && !/vite/.test(t))
      log(`[${name}]`, t.replace(/%c/g, "").slice(0, 240));
  });
  await page.goto("http://localhost:5190/");
  await page.waitForFunction(() => window.spike, null, { timeout: 120_000 });
  const started = await page.evaluate((k) => window.spike.start(k), keys[name] ?? {});
  keys[name] = { ckbKey: started.ckbKey, fiberKey: started.fiberKey };
  writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2));
  const address = await new ccc.SignerCkbPrivateKey(client, started.ckbKey).getRecommendedAddress();
  log(
    `${name}: node started in ${started.ms} ms, pubkey ${started.info.pubkey.slice(0, 14)}…, CKB address ${address.slice(0, 20)}…`,
  );
  const invoke = (method, params) =>
    page.evaluate(([m, p]) => window.spike.invoke(m, p), [method, params]);
  return { name, context, page, invoke, address, pubkey: started.info.pubkey };
}

async function onchainBalance(address) {
  const { script } = await ccc.Address.fromString(address, client);
  return client.getBalance([script]);
}

async function fund(targets, amount) {
  const need = targets.filter((t) => t.balance < amount);
  if (need.length === 0) return log("both nodes already funded on-chain");
  const signer = new ccc.SignerCkbPrivateKey(client, `0x${TREASURY.replace(/^0x/, "")}`);
  const outputs = [];
  for (const t of need)
    outputs.push({
      lock: (await ccc.Address.fromString(t.address, client)).script,
      capacity: amount,
    });
  const tx = ccc.Transaction.from({ outputs });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);
  const hash = await signer.sendTransaction(tx);
  log(`treasury sent ${amount / CKB} CKB to ${need.map((t) => t.name).join(" and ")}: ${hash}`);
  for (;;) {
    const res = await client.getTransaction(hash);
    if (res?.status === "committed") break;
    await sleep(3000);
  }
  log("funding committed on-chain");
}

async function waitFor(what, fn, timeoutMs, everyMs = 3000) {
  const end = Date.now() + timeoutMs;
  let last;
  while (Date.now() < end) {
    last = await fn();
    if (last.done) return last;
    await sleep(everyMs);
  }
  throw new Error(`timed out waiting for ${what}: ${JSON.stringify(last).slice(0, 300)}`);
}

const result = {};
const A = await node("A");
const B = await node("B");

// --- Step 2: fund and open channels to the public node ---------------------------------------
A.balance = await onchainBalance(A.address);
B.balance = await onchainBalance(B.address);
await fund([A, B], 300n * CKB);

for (const n of [A, B]) {
  const { channels } = await n.invoke("list_channels", {});
  const existing = channels.find((c) => c.pubkey === THRALL && !/CLOSED/i.test(c.state.state_name));
  if (existing) {
    log(`${n.name}: already has a channel to thrall (${existing.state.state_name})`);
    continue;
  }
  await waitFor(
    `${n.name} connected to thrall`,
    async () => {
      const { peers } = await n.invoke("list_peers");
      return { done: peers.some((p) => p.pubkey === THRALL) };
    },
    60_000,
  );
  n.openedAt = Date.now();
  const opened = await n.invoke("open_channel", {
    pubkey: THRALL,
    funding_amount: hex(200n * CKB),
    public: false,
  });
  log(`${n.name}: open_channel sent`, JSON.stringify(opened));
}

for (const n of [A, B]) {
  const ready = await waitFor(
    `${n.name} channel ready`,
    async () => {
      const { channels } = await n.invoke("list_channels", {});
      const c = channels.find((ch) => ch.pubkey === THRALL);
      if (c && c.state.state_name !== n.lastState) {
        n.lastState = c.state.state_name;
        log(`${n.name}: channel state ${c.state.state_name}`);
      }
      return {
        done: c?.state.state_name === "ChannelReady" || c?.state.state_name === "CHANNEL_READY",
        c,
      };
    },
    600_000,
    5000,
  );
  const c = ready.c;
  result[`${n.name}Channel`] = {
    secondsToReady: n.openedAt ? Math.round((Date.now() - n.openedAt) / 1000) : "existing",
    local: Number(BigInt(c.local_balance) / CKB),
    remote: Number(BigInt(c.remote_balance) / CKB),
  };
  log(
    `${n.name}: CHANNEL READY with thrall: local ${Number(BigInt(c.local_balance)) / 1e8} CKB, remote (thrall's side) ${Number(BigInt(c.remote_balance)) / 1e8} CKB`,
  );
}

// After a restart a channel is only usable once the node has reconnected to thrall.
for (const n of [A, B]) {
  await waitFor(
    `${n.name} reconnected to thrall`,
    async () => {
      const { peers } = await n.invoke("list_peers");
      return { done: peers.some((p) => p.pubkey === THRALL) };
    },
    120_000,
  );
}
await sleep(5_000); // let the channels re-establish with the peer
log("both nodes connected to thrall");

// --- Inbound liquidity for B ------------------------------------------------------------------
// thrall accepted B's channel but put nothing on its own side, so nothing can flow to B yet.
// B pushes some CKB to thrall (a keysend) so thrall's side of B's channel can carry a payment.
{
  const { channels } = await B.invoke("list_channels", {});
  const c = channels.find((ch) => ch.pubkey === THRALL);
  if (BigInt(c.remote_balance) < 20n * CKB) {
    const push = await B.invoke("send_payment", {
      target_pubkey: THRALL,
      amount: hex(40n * CKB),
      keysend: true,
    });
    const pushed = await waitFor(
      "B's keysend to thrall",
      async () => {
        const p = await B.invoke("get_payment", { payment_hash: push.payment_hash });
        return {
          done: p.status === "Success" || p.status === "Failed",
          status: p.status,
          error: p.failed_error,
        };
      },
      60_000,
      1000,
    );
    log(`B: pushed 40 CKB to thrall for inbound liquidity: ${pushed.status} ${pushed.error ?? ""}`);
  }
  const after = (await B.invoke("list_channels", {})).channels.find((ch) => ch.pubkey === THRALL);
  log(
    `B: channel now local ${Number(BigInt(after.local_balance)) / 1e8} CKB, thrall's side ${Number(BigInt(after.remote_balance)) / 1e8} CKB`,
  );
  result.bInboundCkb = Number(BigInt(after.remote_balance) / CKB);
}

// --- Step 3: hold invoice A -> thrall -> B, settled by revealing the referee's preimage -------
const preimage = `0x${randomBytes(32).toString("hex")}`;
const paymentHash = `0x${createHash("sha256")
  .update(Buffer.from(preimage.slice(2), "hex"))
  .digest("hex")}`;
const amount = 10n * CKB;
const invoice = await B.invoke("new_invoice", {
  amount: hex(amount),
  currency: "Fibt",
  description: "BeatMe spike: browser-to-browser hold invoice",
  payment_hash: paymentHash,
  hash_algorithm: "sha256",
  expiry: hex(600),
});
log("B: hold invoice created", invoice.invoice_address.slice(0, 40) + "…");

const sendStart = Date.now();
let sent;
try {
  sent = await A.invoke("send_payment", { invoice: invoice.invoice_address });
  result.routing = "direct";
} catch (error) {
  log(
    "A: plain routing failed, retrying with thrall as a trampoline hop:",
    String(error).slice(0, 120),
  );
  sent = await A.invoke("send_payment", {
    invoice: invoice.invoice_address,
    trampoline_hops: [THRALL],
  });
  result.routing = "trampoline via thrall";
}
log("A: send_payment", sent.status, sent.failed_error ?? "");
const held = await waitFor(
  "B to hold the payment",
  async () => {
    const inv = await B.invoke("get_invoice", { payment_hash: paymentHash });
    return { done: inv.status === "Received" || inv.status === "Paid", status: inv.status };
  },
  60_000,
  500,
);
result.lockSeconds = (Date.now() - sendStart) / 1000;
log(
  `B: invoice ${held.status}: the 10 CKB is LOCKED on B's side, ${result.lockSeconds}s after sending`,
);

const settleStart = Date.now();
await B.invoke("settle_invoice", { payment_hash: paymentHash, payment_preimage: preimage });
const paid = await waitFor(
  "A's payment to succeed",
  async () => {
    const p = await A.invoke("get_payment", { payment_hash: paymentHash });
    return { done: p.status === "Success" || p.status === "Failed", status: p.status, fee: p.fee };
  },
  60_000,
  500,
);
result.settleSeconds = (Date.now() - settleStart) / 1000;
const finalInvoice = await B.invoke("get_invoice", { payment_hash: paymentHash });
log(
  `B: invoice ${finalInvoice.status}; A: payment ${paid.status} (fee ${Number(BigInt(paid.fee ?? 0)) / 1e8} CKB), ${result.settleSeconds}s after settle`,
);
result.holdInvoice = { invoice: finalInvoice.status, payment: paid.status };

// --- The release path: the challenger wins, so B cancels and A gets the bounty back ------------
{
  const pre = `0x${randomBytes(32).toString("hex")}`;
  const hash = `0x${createHash("sha256")
    .update(Buffer.from(pre.slice(2), "hex"))
    .digest("hex")}`;
  const inv = await B.invoke("new_invoice", {
    amount: hex(5n * CKB),
    currency: "Fibt",
    description: "BeatMe spike: release path",
    payment_hash: hash,
    hash_algorithm: "sha256",
    expiry: hex(600),
  });
  await A.invoke("send_payment", { invoice: inv.invoice_address, trampoline_hops: [THRALL] });
  await waitFor(
    "B to hold the second payment",
    async () => {
      const i = await B.invoke("get_invoice", { payment_hash: hash });
      return { done: i.status === "Received", status: i.status };
    },
    60_000,
    500,
  );
  const cancelStart = Date.now();
  const cancelled = await B.invoke("cancel_invoice", { payment_hash: hash });
  const back = await waitFor(
    "A's payment to fail back",
    async () => {
      const p = await A.invoke("get_payment", { payment_hash: hash });
      return { done: p.status === "Success" || p.status === "Failed", status: p.status };
    },
    120_000,
    500,
  );
  result.release = {
    invoice: cancelled.status,
    payment: back.status,
    seconds: (Date.now() - cancelStart) / 1000,
  };
  log(
    `release path: B cancelled (${cancelled.status}); A's payment ${back.status} in ${result.release.seconds}s`,
  );
}

console.log("\nRESULT", JSON.stringify(result, null, 2));
// Stop the nodes cleanly: fiber-js only guarantees the channel state is saved to IndexedDB once
// stop() resolves. Closing the tab without it can lose the latest channel update.
for (const n of [A, B]) {
  await n.page.evaluate(() => window.spike.fiber().stop());
  log(`${n.name}: node stopped cleanly`);
  await n.context.close();
}
