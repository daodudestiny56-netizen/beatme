import { SHANNONS_PER_CKB, type ApiResponse } from "@beatme/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../app.js";
import type { Database } from "../db/client.js";
import { users, walletTxns } from "../db/schema.js";
import { testConfig } from "../testing/config.js";
import { createTestDatabase } from "../testing/db.js";
import { FakeDepositChain } from "../testing/fake-deposit-chain.js";
import { FakeFiberNetwork } from "../testing/fake-fiber.js";
import { signedInUser } from "../testing/users.js";

const CKB = SHANNONS_PER_CKB;
const config = testConfig();

let database: Database;
let fiber: FakeFiberNetwork;
let chain: FakeDepositChain;
let app: FastifyInstance;

beforeAll(async () => {
  database = await createTestDatabase();
});

beforeEach(async () => {
  await app?.close();
  fiber = new FakeFiberNetwork();
  chain = new FakeDepositChain();
  app = await buildApp({ config, db: database.db, fiber, onchain: null, depositChain: chain });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await database.close();
});

let count = 0;
async function player(ckb = 0n) {
  const name = `d${++count}`;
  fiber.addNode(name, `http://fake-${name}`, ckb * CKB);
  return {
    ...(await signedInUser(database.db, { walletRpcUrl: `http://fake-${name}` })),
    node: name,
  };
}
type Player = Awaited<ReturnType<typeof player>>;

const depositInfo = async (who: Player) => {
  const res = await app.inject({ method: "GET", url: "/wallet/deposit", cookies: who.cookies });
  expect(res.statusCode).toBe(200);
  return res.json<ApiResponse<"deposit">>().deposit;
};
const check = (who: Player) => app.deposits!.check(who.user);
const history = (who: Player) =>
  database.db.select().from(walletTxns).where(eq(walletTxns.userId, who.user.id));

describe("deposits", () => {
  it("gives each player their own address, the same every time, and starts watching it", async () => {
    const a = await player();
    const b = await player();
    const first = await depositInfo(a);
    expect(first.address).toMatch(/^ckt1/);
    expect((await depositInfo(a)).address).toBe(first.address);
    expect((await depositInfo(b)).address).not.toBe(first.address);
    expect(first.pending).toBe("0");
    const [row] = await database.db.select().from(users).where(eq(users.id, a.user.id));
    expect(row!.depositWatchUntil!.getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);
  });

  it("credits a deposit into the game wallet over Fiber, records it and sweeps the cell", async () => {
    const p = await player();
    const cell = chain.send(p.user.id, 500n * CKB);
    await check(p);
    expect(fiber.balance(p.node).local).toBe(500n * CKB);
    const [txn] = await history(p);
    expect(txn).toMatchObject({ kind: "deposit", amount: 500n * CKB, status: "succeeded" });
    expect(txn!.reference).toBe(cell.txHash);
    expect(chain.swept).toEqual([p.user.id]);
    expect(await app.deposits!.pending(p.user.id)).toBe(0n);
  });

  it("credits what fits and keeps the rest pending until the wallet has room", async () => {
    const p = await player();
    fiber.setInbound(p.node, 300n * CKB);
    chain.send(p.user.id, 10_000n * CKB); // a faucet-sized deposit
    await check(p);
    expect(fiber.balance(p.node).local).toBe(299n * CKB); // room minus a 1 CKB margin
    expect(await app.deposits!.pending(p.user.id)).toBe(9_701n * CKB);
    expect((await depositInfo(p)).pending).toBe((9_701n * CKB).toString());

    fiber.setInbound(p.node, 1_000n * CKB); // room frees up (e.g. after playing)
    await app.deposits!.checkAll();
    expect(fiber.balance(p.node).local).toBe(1_298n * CKB);
    expect(await app.deposits!.pending(p.user.id)).toBe(8_702n * CKB);
  });

  it("never credits the same cell twice, even if it is still there on the next check", async () => {
    const p = await player();
    chain.sweepWorks = false;
    chain.send(p.user.id, 200n * CKB);
    await check(p);
    await check(p);
    await app.deposits!.checkAll();
    expect(fiber.balance(p.node).local).toBe(200n * CKB);
    expect((await history(p)).filter((t) => t.kind === "deposit")).toHaveLength(1);
  });

  it("resolves a credit whose result was unclear instead of paying the deposit twice", async () => {
    const p = await player();
    chain.sweepWorks = false;
    chain.send(p.user.id, 200n * CKB);
    // The payment goes through, but neither side can be asked how it ended (both time out).
    fiber.failNext("hub", "get_payment");
    fiber.failNext(p.node, "get_invoice");
    await expect(check(p)).rejects.toThrow();
    expect(fiber.balance(p.node).local).toBe(200n * CKB); // it did land
    expect((await history(p))[0]).toMatchObject({ kind: "deposit", status: "pending" });

    await check(p); // the next pass asks about that payment rather than paying again
    expect(fiber.balance(p.node).local).toBe(200n * CKB);
    expect(await app.deposits!.pending(p.user.id)).toBe(0n);
    const txns = (await history(p)).filter((t) => t.kind === "deposit");
    expect(txns).toHaveLength(1);
    expect(txns[0]).toMatchObject({ status: "succeeded" });
  });

  it("never sweeps a deposit that is not confirmed yet; it is credited once it is", async () => {
    const p = await player();
    chain.send(p.user.id, 100n * CKB);
    chain.sendUnconfirmed(p.user.id, 70n * CKB);
    await check(p);
    expect(fiber.balance(p.node).local).toBe(100n * CKB);
    expect(chain.unconfirmed.get(p.user.id)).toHaveLength(1); // untouched by the sweep
    chain.confirm(p.user.id);
    await check(p);
    expect(fiber.balance(p.node).local).toBe(170n * CKB);
  });

  it("does not let a sliver left on one deposit block the next ones", async () => {
    const p = await player();
    fiber.setInbound(p.node, 101n * CKB); // room for 100 after the margin
    chain.send(p.user.id, 100n * CKB + CKB / 2n); // leaves 0.5 CKB owed
    await check(p);
    fiber.setInbound(p.node, 500n * CKB);
    chain.send(p.user.id, 50n * CKB);
    await check(p);
    expect(fiber.balance(p.node).local).toBe(150n * CKB); // the 0.5 CKB sliver waits, the 50 went in
  });

  it("checks only watched addresses and players still owed CKB", async () => {
    const watched = await player();
    const idle = await player();
    await depositInfo(watched);
    chain.send(idle.user.id, 100n * CKB); // nobody opened the deposit screen
    chain.send(watched.user.id, 100n * CKB);
    await app.deposits!.checkAll();
    expect(fiber.balance(watched.node).local).toBe(100n * CKB);
    expect(fiber.balance(idle.node).local).toBe(0n);
  });

  it("says so when the server has no treasury key", async () => {
    await app.close();
    app = await buildApp({ config, db: database.db, fiber, onchain: null, depositChain: null });
    await app.ready();
    const p = await player();
    const res = await app.inject({ method: "GET", url: "/wallet/deposit", cookies: p.cookies });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ error: { code: "wallet_unavailable" } });
  });
});
