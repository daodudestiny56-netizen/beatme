/**
 * The wallet against the real local testnet nodes (infra/fiber) and the real CKB testnet.
 * Skipped unless FIBER_LIVE=1. Needs `pnpm fiber start` running and a funded treasury.
 *
 *   FIBER_LIVE=1 pnpm vitest run --project server src/wallet/wallet.live
 *
 * The withdrawal pays the treasury's own address, so a run only costs a transaction fee.
 */
import { readFileSync } from "node:fs";

import { ccc } from "@ckb-ccc/core";
import { SHANNONS_PER_CKB } from "@beatme/shared";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { loadConfig } from "../config.js";
import type { Database } from "../db/client.js";
import { users, walletNodes } from "../db/schema.js";
import { fiberDirectory, syncWalletNodes } from "../fiber/nodes.js";
import { createTestDatabase } from "../testing/db.js";
import { treasurySender } from "./onchain.js";
import { WalletService } from "./service.js";

const live = process.env.FIBER_LIVE === "1";
const CKB = SHANNONS_PER_CKB;

describe.skipIf(!live)("wallet on testnet", () => {
  let database: Database;
  let wallet: WalletService;
  let treasuryAddress: string;
  let user: typeof users.$inferSelect;

  beforeAll(async () => {
    database = await createTestDatabase();
    const config = loadConfig({
      NODE_ENV: "test",
      DATABASE_URL: "postgres://unused@localhost/unused",
      WALLET_NODES: "wallet-1=http://127.0.0.1:8237",
      FAUCET_COOLDOWN_MINUTES: "0",
    });
    const key = readFileSync(
      new URL("../../../../infra/fiber/nodes/treasury.key", import.meta.url),
      "utf8",
    ).trim();
    const signer = new ccc.SignerCkbPrivateKey(new ccc.ClientPublicTestnet(), `0x${key}`);
    treasuryAddress = (await signer.getRecommendedAddressObj()).toString();

    const fiber = fiberDirectory(config);
    const log = { info: () => undefined, warn: () => undefined, error: console.error };
    expect(await syncWalletNodes(database.db, fiber, config.WALLET_NODES, log)).toBe(1);
    const [node] = await database.db
      .select()
      .from(walletNodes)
      .where(eq(walletNodes.name, "wallet-1"));
    const [created] = await database.db
      .insert(users)
      .values({ address: treasuryAddress, displayName: "Live", walletNodeId: node!.id })
      .returning();
    user = created!;
    wallet = new WalletService({
      db: database.db,
      config,
      fiber,
      onchain: treasurySender(key),
      log,
    });
  });

  afterAll(() => database.close());

  it("claims 100 test CKB from the real hub", async () => {
    const before = (await wallet.balances(user)).available;
    const txn = await wallet.claimFaucet(user);
    expect(txn.status).toBe("succeeded");
    expect((await wallet.balances(user)).available).toBe(before + 100n * CKB);
  }, 60_000);

  it("withdraws 61 CKB twice in a row: Fiber to the hub, then on-chain", async () => {
    // Back to back, so the second treasury transaction must wait for the first's change.
    const before = (await wallet.balances(user)).available;
    for (const _ of [1, 2]) {
      const txn = await wallet.withdraw(user, 61n * CKB);
      expect(txn.status).toBe("succeeded");
      expect(txn.reference).toMatch(/^0x[0-9a-f]{64}$/);
      console.log(
        `withdrawal tx: https://testnet.explorer.nervos.org/transaction/${txn.reference}`,
      );
    }
    expect((await wallet.balances(user)).available).toBe(before - 122n * CKB);
  }, 300_000);
});
