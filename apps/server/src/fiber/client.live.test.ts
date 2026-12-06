/**
 * Runs the client against the local testnet nodes from infra/fiber. Skipped unless FIBER_LIVE=1:
 *
 *   pnpm fiber start                     (in another terminal)
 *   FIBER_LIVE=1 pnpm vitest run --project server src/fiber/client.live
 */
import { describe, expect, it } from "vitest";

import { FiberClient, type InvoiceStatus } from "./client.js";
import { newHold } from "./preimage.js";

const live = process.env.FIBER_LIVE === "1";
const challenger = new FiberClient({ url: "http://127.0.0.1:8237" }); // wallet-1
const opponent = new FiberClient({ url: "http://127.0.0.1:8247" }); // wallet-2
const BOUNTY = 1_000_000_000n; // 10 CKB

async function waitForStatus(hash: string, wanted: InvoiceStatus) {
  for (let i = 0; i < 120; i++) {
    if ((await opponent.getInvoiceStatus(hash)) === wanted) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`invoice never reached ${wanted}`);
}

const balance = async (client: FiberClient) =>
  (await client.listChannels()).reduce((sum, c) => sum + c.localBalance, 0n);

describe.skipIf(!live)("FiberClient on testnet", () => {
  it("talks to both wallet nodes", async () => {
    for (const node of [challenger, opponent]) {
      const info = await node.nodeInfo();
      expect(info.version).toBe("0.10.1");
      expect(info.channelCount).toBeGreaterThan(0);
    }
  });

  it("locks a bounty and settles it to the opponent", async () => {
    const before = [await balance(challenger), await balance(opponent)];
    const hold = newHold();
    const invoice = await opponent.newHoldInvoice({
      amount: BOUNTY,
      paymentHash: hold.paymentHash,
      description: "BeatMe live test: settle",
      expirySeconds: 3600,
    });
    const sent = await challenger.sendPayment({ invoice });
    expect(sent.paymentHash).toBe(hold.paymentHash);
    await waitForStatus(hold.paymentHash, "Received");

    await opponent.settleInvoice(hold.paymentHash, hold.preimage);
    await waitForStatus(hold.paymentHash, "Paid");
    expect((await challenger.getPayment(hold.paymentHash)).status).toBe("Success");
    expect(await balance(challenger)).toBe(before[0]! - BOUNTY);
    expect(await balance(opponent)).toBe(before[1]! + BOUNTY);
  }, 60_000);

  it("locks a bounty and cancels it back to the challenger", async () => {
    const before = await balance(challenger);
    const hold = newHold();
    const invoice = await opponent.newHoldInvoice({
      amount: BOUNTY,
      paymentHash: hold.paymentHash,
      description: "BeatMe live test: cancel",
      expirySeconds: 3600,
    });
    await challenger.sendPayment({ invoice });
    await waitForStatus(hold.paymentHash, "Received");

    // While held, the bounty shows as an offered TLC; local_balance only moves on settlement.
    const held = await challenger.listChannels();
    expect(held.reduce((sum, c) => sum + c.offeredTlcBalance, 0n)).toBe(BOUNTY);

    await expect(opponent.cancelInvoice(hold.paymentHash)).resolves.toBe("Cancelled");
    for (let i = 0; i < 120; i++) {
      if ((await challenger.getPayment(hold.paymentHash)).status === "Failed") break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    expect((await challenger.getPayment(hold.paymentHash)).status).toBe("Failed");
    const released = await challenger.listChannels();
    expect(released.reduce((sum, c) => sum + c.offeredTlcBalance, 0n)).toBe(0n);
    expect(await balance(challenger)).toBe(before);
  }, 60_000);
});
