import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildApp } from "./app.js";
import { testConfig } from "./testing/config.js";
import type { Database } from "./db/client.js";
import {
  bounties,
  games,
  payments,
  phoneFaucetClaims,
  phoneFaucetDailyClaims,
  shopPurchases,
  users,
  walletNodes,
  walletTxns,
} from "./db/schema.js";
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

  it("trusts exactly one proxy hop when TRUST_PROXY is true", async () => {
    const proxied = await buildApp({
      config: testConfig({ TRUST_PROXY: "true" }),
      db: database.db,
    });
    proxied.get("/ip", (request) => ({ ip: request.ip }));
    const res = await proxied.inject({
      method: "GET",
      url: "/ip",
      remoteAddress: "127.0.0.1", // the proxy
      headers: { "x-forwarded-for": "198.51.100.1, 203.0.113.9" }, // a forged entry, then the real client
    });
    expect(res.json()).toEqual({ ip: "203.0.113.9" });
    await proxied.close();
  });
});

describe("requests from other sites", () => {
  it("refuses a POST or WebSocket upgrade from another origin, allows the app's own", async () => {
    const from = (origin: string | undefined, extra: Record<string, string> = {}) =>
      app.inject({
        method: "POST",
        url: "/auth/logout",
        remoteAddress: "10.0.0.11",
        headers: { ...(origin ? { origin } : {}), ...extra },
      });
    const foreign = await from("https://evil.example");
    expect(foreign.statusCode).toBe(403);
    expect(foreign.json()).toMatchObject({ error: { code: "forbidden" } });
    expect((await from("http://localhost:5173")).statusCode).toBe(401); // reached the route
    expect((await from(undefined)).statusCode).toBe(401); // non-browser clients send no Origin
    const upgrade = await app.inject({
      method: "GET",
      url: "/ws",
      remoteAddress: "10.0.0.11",
      headers: { origin: "http://localhost:6666", upgrade: "websocket", connection: "Upgrade" },
    });
    expect(upgrade.statusCode).toBe(403);
  });

  it("allows only configured origins to call the shop API cross-origin", async () => {
    const allowed = await app.inject({
      method: "OPTIONS",
      url: "/shop/purchases",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const denied = await app.inject({
      method: "OPTIONS",
      url: "/shop/purchases",
      headers: {
        origin: "https://evil.example",
        "access-control-request-method": "POST",
      },
    });
    expect(denied.statusCode).toBe(403);
  });

  it("allows only configured origins to request phone-faucet grants cross-origin", async () => {
    const allowed = await app.inject({
      method: "OPTIONS",
      url: "/phone-faucet/claim",
      headers: {
        origin: "http://localhost:5173",
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type",
      },
    });
    expect(allowed.statusCode).toBe(204);
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const denied = await app.inject({
      method: "OPTIONS",
      url: "/phone-faucet/claim",
      headers: {
        origin: "https://evil.example",
        "access-control-request-method": "POST",
      },
    });
    expect(denied.statusCode).toBe(403);
  });
});

describe("database schema", () => {
  it("creates every table", async () => {
    const { db } = database;
    for (const table of [
      users,
      walletNodes,
      bounties,
      games,
      payments,
      shopPurchases,
      phoneFaucetClaims,
      phoneFaucetDailyClaims,
      walletTxns,
    ]) {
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
