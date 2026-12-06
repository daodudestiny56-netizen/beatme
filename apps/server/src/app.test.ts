import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildApp } from "./app.js";
import { testConfig } from "./testing/config.js";
import type { Database } from "./db/client.js";
import { bounties, games, payments, users, walletNodes, walletTxns } from "./db/schema.js";
import { AppError } from "./errors.js";
import { createTestDatabase } from "./testing/db.js";

const config = testConfig({
  RATE_LIMIT_PER_MINUTE: "5",
});

let database: Database;
let app: FastifyInstance;

beforeAll(async () => {
  database = await createTestDatabase();
  app = await buildApp({ config, db: database.db });
  app.get("/boom/app-error", () => {
    throw new AppError("bounty_unavailable", "Someone else accepted this bounty");
  });
  app.get("/boom/crash", () => {
    throw new Error("secret internal detail");
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await database.close();
});

describe("server", () => {
  it("reports healthy when the database answers", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok", db: "ok" });
  });

  it("answers unknown routes with the shared error shape", async () => {
    const res = await app.inject({ method: "GET", url: "/nope" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "not_found", message: "No route for GET /nope" } });
  });

  it("passes AppError messages and codes through", async () => {
    const res = await app.inject({ method: "GET", url: "/boom/app-error" });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      error: { code: "bounty_unavailable", message: "Someone else accepted this bounty" },
    });
  });

  it("hides internal error details", async () => {
    const res = await app.inject({ method: "GET", url: "/boom/crash" });
    expect(res.statusCode).toBe(500);
    expect(res.body).not.toContain("secret internal detail");
    expect(res.json()).toEqual({
      error: { code: "internal", message: "Something went wrong on our side." },
    });
  });

  it("rate-limits each client", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) {
      codes.push(
        (await app.inject({ method: "GET", url: "/health", remoteAddress: "10.0.0.9" })).statusCode,
      );
    }
    // The earlier tests used a different address, so this client gets its own 5 requests.
    expect(codes.filter((c) => c === 200)).toHaveLength(5);
    const limited = await app.inject({ method: "GET", url: "/health", remoteAddress: "10.0.0.9" });
    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toMatchObject({ error: { code: "rate_limited" } });
  });

  it("ignores a forged X-Forwarded-For unless told it sits behind a proxy", async () => {
    const forged = (i: number) =>
      app.inject({
        method: "GET",
        url: "/health",
        remoteAddress: "10.0.0.10",
        headers: { "x-forwarded-for": `203.0.113.${i}` },
      });
    const codes: number[] = [];
    for (let i = 0; i < 8; i++) codes.push((await forged(i)).statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(5);
  });
});

describe("database schema", () => {
  it("creates every table", async () => {
    const { db } = database;
    for (const table of [users, walletNodes, bounties, games, payments, walletTxns]) {
      await expect(db.select().from(table).limit(1)).resolves.toEqual([]);
    }
  });

  it("refuses a negative bounty and a bounty against yourself", async () => {
    const { db } = database;
    const [user] = await db
      .insert(users)
      .values({ address: "ckt1qtest", displayName: "Ada" })
      .returning({ id: users.id });
    const insert = (amount: bigint, opponentId: string | null) =>
      db.insert(bounties).values({
        gameId: "chess",
        amount,
        mode: "friend",
        challengerId: user!.id,
        opponentId,
        challengerSeat: 0,
        expiresAt: new Date(),
      });
    await expect(insert(-1n, null)).rejects.toThrow();
    await expect(insert(100n, user!.id)).rejects.toThrow();
    await expect(insert(100n, null)).resolves.toBeDefined();
  });
});
