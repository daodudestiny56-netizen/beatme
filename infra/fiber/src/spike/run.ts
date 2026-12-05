/**
 * Day 1 Fiber spike (PRD section 14): measures the hold-invoice flow BeatMe depends on.
 * Challenger = wallet-1, opponent = wallet-2, every payment routed through the hub.
 *
 *   1. lock then settle  (opponent wins)   pass: payee paid in under 5 s
 *   2. lock then cancel  (challenger wins) pass: payer's funds back in under 60 s
 *   3. 10 concurrent holds                 pass: all lock, then all release
 *
 * Prints a Markdown results table for docs/SPIKE-RESULTS.md.
 */
import { createHash, randomBytes } from "node:crypto";

import { getNode, type NodeDef } from "../config.js";
import { fromHex, hex, rpc, waitFor } from "../rpc.js";

const challenger = getNode("wallet-1");
const opponent = getNode("wallet-2");
const BOUNTY = 10n * 100_000_000n; // 10 CKB

interface Hold {
  hash: string;
  preimage: string;
}

/** The referee's secret: a random preimage and its sha256 hash, both 0x-prefixed. */
function newHold(): Hold {
  const preimage = randomBytes(32);
  return {
    preimage: `0x${preimage.toString("hex")}`,
    hash: `0x${createHash("sha256").update(preimage).digest("hex")}`,
  };
}

async function invoiceStatus(hash: string): Promise<string> {
  const { status } = await rpc<{ status: string }>(opponent, "get_invoice", { payment_hash: hash });
  return status;
}

async function paymentStatus(hash: string): Promise<string> {
  const { status } = await rpc<{ status: string }>(challenger, "get_payment", {
    payment_hash: hash,
  });
  return status;
}

/** Sum of the challenger's channel balances: [spendable, locked in outgoing TLCs]. */
async function challengerBalance(node: NodeDef = challenger): Promise<[bigint, bigint]> {
  const { channels } = await rpc<{
    channels: { local_balance: string; offered_tlc_balance: string }[];
  }>(node, "list_channels", {});
  return channels.reduce<[bigint, bigint]>(
    ([local, offered], c) => [
      local + fromHex(c.local_balance),
      offered + fromHex(c.offered_tlc_balance),
    ],
    [0n, 0n],
  );
}

/** Steps 1-4 of PRD section 8: hold invoice on the opponent, paid by the challenger, held. */
async function lock(hold: Hold): Promise<number> {
  const started = performance.now();
  const { invoice_address } = await rpc<{ invoice_address: string }>(opponent, "new_invoice", {
    amount: hex(BOUNTY),
    currency: "Fibt",
    description: "BeatMe spike bounty",
    payment_hash: hold.hash,
    hash_algorithm: "sha256",
    expiry: hex(3600),
  });
  await rpc(challenger, "send_payment", { invoice: invoice_address });
  await waitFor(
    `invoice ${hold.hash.slice(0, 10)} to be Received`,
    async () => ((await invoiceStatus(hold.hash)) === "Received" ? true : undefined),
    { timeoutMs: 60_000 },
  );
  return performance.now() - started;
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)} s`;
const rows: string[] = [];

function report(test: string, measured: string, pass: boolean, note = "") {
  rows.push(`| ${test} | ${measured} | ${pass ? "PASS" : "FAIL"} | ${note} |`);
  console.log(`${pass ? "PASS" : "FAIL"}  ${test}: ${measured} ${note}`);
}

// --- 1. Lock, then settle ---------------------------------------------------------------
{
  const hold = newHold();
  const lockMs = await lock(hold);
  const payState = await paymentStatus(hold.hash);
  report(
    "Lock (hold invoice Received)",
    seconds(lockMs),
    lockMs < 10_000,
    `payer sees ${payState}`,
  );

  const started = performance.now();
  await rpc(opponent, "settle_invoice", {
    payment_hash: hold.hash,
    payment_preimage: hold.preimage,
  });
  await waitFor("invoice Paid and payment Success", async () =>
    (await invoiceStatus(hold.hash)) === "Paid" && (await paymentStatus(hold.hash)) === "Success"
      ? true
      : undefined,
  );
  const settleMs = performance.now() - started;
  report("Settle: opponent paid", seconds(settleMs), settleMs < 5_000);
}

// --- 2. Lock, then cancel ---------------------------------------------------------------
{
  const [before] = await challengerBalance();
  const hold = newHold();
  await lock(hold);
  const [, lockedNow] = await challengerBalance();

  const started = performance.now();
  const cancelled = await rpc<{ status: string }>(opponent, "cancel_invoice", {
    payment_hash: hold.hash,
  });
  await waitFor(
    "challenger's funds to be released",
    async () => {
      const [local, offered] = await challengerBalance();
      return offered === 0n && local === before ? true : undefined;
    },
    { timeoutMs: 120_000 },
  );
  const releaseMs = performance.now() - started;
  report(
    "Cancel: challenger's funds released",
    seconds(releaseMs),
    releaseMs < 60_000,
    `cancel_invoice on a Received hold returned ${cancelled.status}; ${Number(lockedNow) / 1e8} CKB was locked; payer sees ${await paymentStatus(hold.hash)}`,
  );
}

// --- 3. Ten concurrent holds ------------------------------------------------------------
{
  const holds = Array.from({ length: 10 }, newHold);
  const started = performance.now();
  const results = await Promise.allSettled(holds.map(lock));
  const locked = results.filter((r) => r.status === "fulfilled").length;
  report(
    "10 concurrent holds lock",
    `${locked}/10 in ${seconds(performance.now() - started)}`,
    locked === 10,
  );

  // Settle half and cancel half, as ten simultaneous games would.
  await Promise.all(
    holds.map((hold, i) =>
      i % 2 === 0
        ? rpc(opponent, "settle_invoice", {
            payment_hash: hold.hash,
            payment_preimage: hold.preimage,
          })
        : rpc(opponent, "cancel_invoice", { payment_hash: hold.hash }),
    ),
  );
  await waitFor(
    "all concurrent holds to resolve",
    async () => {
      const [, offered] = await challengerBalance();
      return offered === 0n ? true : undefined;
    },
    { timeoutMs: 120_000 },
  );
  const statuses = await Promise.all(holds.map((h) => invoiceStatus(h.hash)));
  const ok = statuses.every((s, i) => s === (i % 2 === 0 ? "Paid" : "Cancelled"));
  report("10 concurrent holds resolve (5 settle, 5 cancel)", statuses.join(", "), ok);
}

console.log(`\n| Test | Measured | Result | Notes |\n|---|---|---|---|\n${rows.join("\n")}`);
