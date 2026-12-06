import { SHANNONS_PER_CKB, type ApiResponse } from "@beatme/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../app.js";
import { testConfig } from "../testing/config.js";
import type { Database } from "../db/client.js";
import { users, walletNodes, walletTxns } from "../db/schema.js";
import { syncWalletNodes } from "../fiber/nodes.js";
import { newHold } from "../fiber/preimage.js";
import { createTestDatabase } from "../testing/db.js";
import { FakeFiberNetwork } from "../testing/fake-fiber.js";
import { signedInUser } from "../testing/users.js";
import type { OnchainSender } from "./onchain.js";

const CKB = SHANNONS_PER_CKB;
const config = testConfig({
  FAUCET_AMOUNT_CKB: "100",
  FAUCET_COOLDOWN_MINUTES: "60",
});

let database: Database;
let fiber: FakeFiberNetwork;
let app: FastifyInstance;
let sent: { address: string; amount: bigint }[];
let onchainFails: boolean;

const onchain: OnchainSender = {
  send(address, amount) {
    if (onchainFails) return Promise.reject(new Error("CKB node rejected the transaction"));
    sent.push({ address, amount });
    return Promise.resolve(`0x${"cd".repeat(32)}`);
  },
};

async function start(withOnchain = true) {
  await app?.close();
  app = await buildApp({ config, db: database.db, fiber, onchain: withOnchain ? onchain : null });
  await app.ready();
}

beforeAll(async () => {
  database = await createTestDatabase();
});

beforeEach(async () => {
  fiber = new FakeFiberNetwork();
  sent = [];
  onchainFails = false;
  await start();
});

afterAll(async () => {
  await app.close();
  await database.close();
});

let nodeCount = 0;
/** A signed-in user whose hosted node starts with `ckb` CKB. */
async function player(ckb: bigint) {
  const url = `http://fake-wallet-${++nodeCount}`;
  fiber.addNode(`wallet-${nodeCount}`, url, ckb * CKB);
  return {
    ...(await signedInUser(database.db, { walletRpcUrl: url })),
    node: `wallet-${nodeCount}`,
  };
}

const get = (cookies: Record<string, string>) =>
  app.inject({ method: "GET", url: "/wallet", cookies });
const post = (url: string, cookies: Record<string, string>, payload?: Record<string, unknown>) =>
  app.inject({ method: "POST", url, cookies, ...(payload ? { payload } : {}) });

describe("GET /wallet", () => {
  it("shows the hosted wallet's balance and that it is custodial testnet", async () => {
    const { cookies } = await player(250n);
    const res = await get(cookies);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      wallet: {
        available: (250n * CKB).toString(),
        locked: "0",
        mode: "hosted",
        network: "testnet",
      },
      recent: [],
    });
  });

  it("counts a held bounty as locked, not available", async () => {
    const { cookies, node } = await player(250n);
    const hold = newHold();
    const invoice = await fiber.hub.newHoldInvoice({
      amount: 10n * CKB,
      paymentHash: hold.paymentHash,
      description: "bounty",
      expirySeconds: 60,
    });
    await fiber.node(`http://fake-${node}`).sendPayment({ invoice });
    const { wallet } = (await get(cookies)).json<ApiResponse<"wallet">>();
    expect(wallet).toMatchObject({
      available: (240n * CKB).toString(),
      locked: (10n * CKB).toString(),
    });
  });

  it("shows an empty wallet to a user who has no node yet, without giving them one", async () => {
    const { cookies, user } = await signedInUser(database.db);
    const res = await get(cookies);
    expect(res.statusCode).toBe(200);
    expect(res.json<ApiResponse<"wallet">>().wallet).toMatchObject({ available: "0", locked: "0" });
    const [row] = await database.db.select().from(users).where(eq(users.id, user.id));
    expect(row!.walletNodeId).toBeNull();
  });

  it("gives a free node on first real use, and says so when every node is taken", async () => {
    const first = await signedInUser(database.db);
    const second = await signedInUser(database.db);
    const url = `http://fake-wallet-${++nodeCount}`;
    fiber.addNode(`wallet-${nodeCount}`, url, 0n);
    await database.db
      .insert(walletNodes)
      .values({ name: `free-${nodeCount}`, rpcUrl: url, pubkey: `02free${nodeCount}` });
    expect((await post("/wallet/faucet", first.cookies)).statusCode).toBe(200);
    expect(fiber.balance(`wallet-${nodeCount}`).local).toBe(100n * CKB);
    const full = await post("/wallet/faucet", second.cookies);
    expect(full.statusCode).toBe(503);
    expect(full.json()).toMatchObject({ error: { code: "wallet_unavailable" } });
  });

  it("requires a session", async () => {
    expect((await app.inject({ method: "GET", url: "/wallet" })).statusCode).toBe(401);
  });
});

describe("POST /wallet/faucet", () => {
  it("pays 100 test CKB from the hub over Fiber and records it", async () => {
    const { cookies, node } = await player(0n);
    const res = await post("/wallet/faucet", cookies);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      txn: { kind: "faucet", amount: (100n * CKB).toString(), status: "succeeded" },
    });
    expect(fiber.balance(node).local).toBe(100n * CKB);
    const { recent } = (await get(cookies)).json<ApiResponse<"wallet">>();
    expect(recent.map((t) => t.kind)).toEqual(["faucet"]);
  });

  it("allows one claim per cooldown", async () => {
    const { cookies } = await player(0n);
    expect((await post("/wallet/faucet", cookies)).statusCode).toBe(200);
    const again = await post("/wallet/faucet", cookies);
    expect(again.statusCode).toBe(429);
    expect(again.json()).toEqual({
      error: { code: "rate_limited", message: "You can claim test CKB again in 60 minutes." },
    });
  });

  it("pays once when the same user claims several times at the same moment", async () => {
    const { cookies, node } = await player(0n);
    const results = await Promise.all(
      Array.from({ length: 5 }, () => post("/wallet/faucet", cookies)),
    );
    expect(results.filter((r) => r.statusCode === 200)).toHaveLength(1);
    expect(fiber.balance(node).local).toBe(100n * CKB);
  });

  it("records a failed claim, which does not count towards the cooldown", async () => {
    fiber = new FakeFiberNetwork(0n); // an empty hub cannot pay
    await start();
    const { cookies, user } = await player(0n);
    const res = await post("/wallet/faucet", cookies);
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ error: { code: "fiber_unavailable" } });
    const rows = await database.db.select().from(walletTxns).where(eq(walletTxns.userId, user.id));
    expect(rows.map((r) => r.status)).toEqual(["failed"]);
    expect((await post("/wallet/faucet", cookies)).statusCode).toBe(503); // not 429
  });
});

describe("finishing unclear withdrawals", () => {
  it("sends the on-chain leg once when the Fiber leg turns out to have paid", async () => {
    const { cookies, node, user } = await player(200n);
    // The Fiber payment goes through, but neither side can say so in time.
    fiber.failNext(node, "get_payment");
    fiber.failNext("hub", "get_invoice");
    const res = await post("/wallet/withdraw", cookies, { amount: (100n * CKB).toString() });
    expect(res.statusCode).toBe(500);
    expect(sent).toEqual([]);
    const [pending] = await database.db
      .select()
      .from(walletTxns)
      .where(eq(walletTxns.userId, user.id));
    expect(pending).toMatchObject({ kind: "withdraw", status: "pending" });
    expect(pending!.paymentHash).toMatch(/^0x/);

    expect(await app.wallet.reconcileWithdrawals(0)).toBe(1);
    expect(await app.wallet.reconcileWithdrawals(0)).toBe(0); // never twice
    expect(sent).toEqual([{ address: user.address, amount: 100n * CKB }]);
    const [done] = await database.db
      .select()
      .from(walletTxns)
      .where(eq(walletTxns.userId, user.id));
    expect(done).toMatchObject({ status: "succeeded" });
  });
});

describe("handing out wallet nodes", () => {
  it("gives every one of many simultaneous newcomers their own free node", async () => {
    const newcomers = await Promise.all(
      Array.from({ length: 10 }, () => signedInUser(database.db)),
    );
    for (let i = 0; i < newcomers.length; i++) {
      const url = `http://fake-wallet-${++nodeCount}`;
      fiber.addNode(`wallet-${nodeCount}`, url, 0n);
      await database.db
        .insert(walletNodes)
        .values({ name: `burst-${nodeCount}`, rpcUrl: url, pubkey: `02burst${nodeCount}` });
    }
    const results = await Promise.all(
      newcomers.map((n, i) =>
        app.inject({
          method: "POST",
          url: "/wallet/faucet",
          cookies: n.cookies,
          remoteAddress: `10.9.0.${i + 1}`, // each from their own phone
        }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual(Array(10).fill(200));
  });
});

describe("idle wallet nodes", () => {
  it("gives an idle, empty node back to the pool and keeps one that holds CKB", async () => {
    const empty = await player(0n);
    const funded = await player(50n);
    const old = new Date(Date.now() - 4 * 24 * 3_600_000);
    for (const p of [empty, funded]) {
      await database.db.update(users).set({ createdAt: old }).where(eq(users.id, p.user.id));
    }
    expect(await app.wallet.releaseIdleNodes()).toBeGreaterThanOrEqual(1);
    const [e] = await database.db.select().from(users).where(eq(users.id, empty.user.id));
    const [f] = await database.db.select().from(users).where(eq(users.id, funded.user.id));
    expect(e!.walletNodeId).toBeNull();
    expect(f!.walletNodeId).not.toBeNull();
  });
});

describe("POST /wallet/withdraw", () => {
  it("pays the hub over Fiber, then pays the user's address on-chain", async () => {
    const { cookies, node, user } = await player(200n);
    const res = await post("/wallet/withdraw", cookies, { amount: (150n * CKB).toString() });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      txn: { kind: "withdraw", status: "succeeded", reference: `0x${"cd".repeat(32)}` },
    });
    expect(fiber.balance(node).local).toBe(50n * CKB);
    expect(sent).toEqual([{ address: user.address, amount: 150n * CKB }]);
  });

  it("refuses less than the 61 CKB minimum", async () => {
    const { cookies } = await player(200n);
    const res = await post("/wallet/withdraw", cookies, { amount: (60n * CKB).toString() });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toEqual({
      error: { code: "validation", message: "The smallest withdrawal is 61 CKB." },
    });
  });

  it("refuses more than the available balance", async () => {
    const { cookies } = await player(100n);
    const res = await post("/wallet/withdraw", cookies, { amount: (150n * CKB).toString() });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      error: { code: "insufficient_balance", message: "You have 100 CKB available to withdraw." },
    });
    expect(sent).toEqual([]);
  });

  it("is switched off without a treasury key", async () => {
    await start(false);
    const { cookies } = await player(200n);
    const res = await post("/wallet/withdraw", cookies, { amount: (100n * CKB).toString() });
    expect(res.statusCode).toBe(503);
  });

  it("keeps the record pending for review if the on-chain leg fails", async () => {
    onchainFails = true;
    const { cookies, user } = await player(200n);
    const res = await post("/wallet/withdraw", cookies, { amount: (100n * CKB).toString() });
    expect(res.statusCode).toBe(500);
    expect(res.json<{ error: { message: string } }>().error.message).toContain("nothing is lost");
    const rows = await database.db.select().from(walletTxns).where(eq(walletTxns.userId, user.id));
    expect(rows.map((r) => r.status)).toEqual(["pending"]);
  });
});

describe("wallet node registration", () => {
  it("registers reachable nodes with their pubkey and skips unreachable ones", async () => {
    fiber.addNode("reg-a", "http://reg-a", 0n);
    fiber.addNode("reg-b", "http://reg-b", 0n);
    fiber.failNext("reg-b", "node_info");
    const warnings: unknown[] = [];
    const count = await syncWalletNodes(
      database.db,
      fiber,
      [
        { name: "reg-a", rpcUrl: "http://reg-a" },
        { name: "reg-b", rpcUrl: "http://reg-b" },
      ],
      { info: () => undefined, warn: (obj: unknown) => warnings.push(obj) },
    );
    expect(count).toBe(1);
    expect(warnings).toHaveLength(1);
    const [row] = await database.db.select().from(walletNodes).where(eq(walletNodes.name, "reg-a"));
    expect(row?.pubkey).toBe((await fiber.node("http://reg-a").nodeInfo()).pubkey);
  });
});
