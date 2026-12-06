import { ccc } from "@ckb-ccc/core";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { buildApp } from "../app.js";
import { testConfig } from "../testing/config.js";
import type { Database } from "../db/client.js";
import { sessions, users, walletNodes } from "../db/schema.js";
import { createTestDatabase } from "../testing/db.js";
import { createChallenge } from "./challenge.js";
import { SESSION_COOKIE } from "./sessions.js";
import type { JoyIdCredentialCheck } from "./verify.js";

const config = testConfig();
const client = new ccc.ClientPublicTestnet();

/** A test wallet with a real secp256k1 key. */
async function wallet(seedByte: string) {
  const signer = new ccc.SignerCkbPrivateKey(client, `0x${seedByte.repeat(32)}`);
  const address = (await signer.getRecommendedAddressObj()).toString();
  const sign = async (message: string) => {
    const s = await signer.signMessage(message);
    return { signature: s.signature, identity: s.identity, signType: s.signType };
  };
  return { address, sign };
}

let database: Database;
let app: FastifyInstance;
const joyIdCalls: Parameters<JoyIdCredentialCheck>[0][] = [];

beforeAll(async () => {
  database = await createTestDatabase();
  app = await buildApp({
    config,
    db: database.db,
    checkJoyIdCredential: (input) => {
      joyIdCalls.push(input);
      return Promise.resolve(true);
    },
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await database.close();
});

async function challenge(): Promise<string> {
  const res = await app.inject({ method: "POST", url: "/auth/challenge" });
  expect(res.statusCode).toBe(200);
  return res.json<{ message: string }>().message;
}

const login = (body: Record<string, unknown>) =>
  app.inject({ method: "POST", url: "/auth/joyid", payload: body });

type InjectResponse = Awaited<ReturnType<FastifyInstance["inject"]>>;

function sessionCookie(res: InjectResponse): string {
  const cookie = res.cookies.find((c) => c.name === SESSION_COOKIE);
  if (!cookie) throw new Error("no session cookie");
  return cookie.value;
}

const me = (token?: string) =>
  app.inject({
    method: "GET",
    url: "/me",
    ...(token ? { cookies: { [SESSION_COOKIE]: token } } : {}),
  });

describe("sign-in", () => {
  it("issues a one-time message that says signing is free", async () => {
    const message = await challenge();
    expect(message).toContain("does not send a transaction or cost anything");
    expect(message).toMatch(/^Nonce: [0-9a-f]{32}$/m);
    expect(message).toContain("Website: http://localhost:5173"); // says which site is asking
  });

  it("signs in with a real wallet signature and sets an HttpOnly session cookie", async () => {
    const ada = await wallet("11");
    const message = await challenge();
    const res = await login({ address: ada.address, message, signature: await ada.sign(message) });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      me: {
        address: ada.address,
        displayName: `Player ${ada.address.slice(-6)}`,
        ageConfirmed: false,
      },
    });
    const cookie = res.cookies.find((c) => c.name === SESSION_COOKIE);
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });

    const who = await me(sessionCookie(res));
    expect(who.statusCode).toBe(200);
    expect(who.json()).toMatchObject({ me: { address: ada.address } });
  });

  it("stores only a hash of the session token", async () => {
    const bo = await wallet("12");
    const message = await challenge();
    const token = sessionCookie(
      await login({ address: bo.address, message, signature: await bo.sign(message) }),
    );
    const rows = await database.db.select().from(sessions);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.some((r) => r.tokenHash === token)).toBe(false);
  });

  it("refuses to reuse a signed message", async () => {
    const ada = await wallet("11");
    const message = await challenge();
    const body = { address: ada.address, message, signature: await ada.sign(message) };
    expect((await login(body)).statusCode).toBe(200);
    const replay = await login(body);
    expect(replay.statusCode).toBe(401);
    expect(replay.json()).toEqual({
      error: {
        code: "unauthorized",
        message: "This sign-in request has expired. Please try again.",
      },
    });
  });

  it("refuses an expired challenge", async () => {
    const ada = await wallet("11");
    const old = await createChallenge(database.db, new Date(Date.now() - 10 * 60_000));
    const res = await login({
      address: ada.address,
      message: old.message,
      signature: await ada.sign(old.message),
    });
    expect(res.statusCode).toBe(401);
  });

  it("refuses a valid signature that claims someone else's address", async () => {
    const victim = await wallet("21");
    const attacker = await wallet("22");
    const message = await challenge();
    const res = await login({
      address: victim.address,
      message,
      signature: await attacker.sign(message),
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({
      error: { message: "We could not verify your wallet's signature." },
    });
  });

  it("refuses a signature over a different message", async () => {
    const ada = await wallet("11");
    const signed = await challenge();
    const submitted = await challenge();
    const res = await login({
      address: ada.address,
      message: submitted,
      signature: await ada.sign(signed),
    });
    expect(res.statusCode).toBe(401);
  });

  it("refuses unsupported and malformed signatures without asking JoyID", async () => {
    const ada = await wallet("11");
    for (const signType of ["EvmPersonal", "JoyId"]) {
      const message = await challenge();
      const res = await login({
        address: ada.address,
        message,
        signature: {
          signature: "0xdead",
          identity: '{"publicKey":"ab","keyType":"main_key"}',
          signType,
        },
      });
      expect(res.statusCode).toBe(401);
    }
    expect(joyIdCalls).toHaveLength(0);
  });

  it("rejects a malformed request body", async () => {
    const res = await login({ address: "not-an-address", message: "x", signature: {} });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: "validation" } });
  });
});

describe("sessions", () => {
  it("requires a session for /me", async () => {
    expect((await me()).statusCode).toBe(401);
    expect((await me("made-up-token")).statusCode).toBe(401);
  });

  it("ends the session on logout", async () => {
    const cy = await wallet("13");
    const message = await challenge();
    const token = sessionCookie(
      await login({ address: cy.address, message, signature: await cy.sign(message) }),
    );
    const out = await app.inject({
      method: "POST",
      url: "/auth/logout",
      cookies: { [SESSION_COOKIE]: token },
    });
    expect(out.statusCode).toBe(204);
    expect((await me(token)).statusCode).toBe(401);
  });

  it("records the 18+ confirmation", async () => {
    const di = await wallet("14");
    const message = await challenge();
    const token = sessionCookie(
      await login({ address: di.address, message, signature: await di.sign(message) }),
    );
    const confirm = (payload: Record<string, unknown>) =>
      app.inject({ method: "POST", url: "/me/age", payload, cookies: { [SESSION_COOKIE]: token } });
    expect((await confirm({ confirmed: false })).statusCode).toBe(400);
    const ok = await confirm({ confirmed: true });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ me: { ageConfirmed: true } });
  });
});

describe("hosted wallet assignment", () => {
  it("does not hand out a wallet node at sign-in, so throwaway accounts cannot use them up", async () => {
    await database.db
      .insert(walletNodes)
      .values({ name: "wallet-test", rpcUrl: "http://127.0.0.1:1", pubkey: "02test" });
    const w = await wallet("31");
    const message = await challenge();
    const res = await login({ address: w.address, message, signature: await w.sign(message) });
    expect(res.json<{ me: { wallet: string } }>().me.wallet).toBe("unassigned");
    const [node] = await database.db
      .select()
      .from(walletNodes)
      .where(eq(walletNodes.name, "wallet-test"));
    const holders = await database.db.select().from(users).where(eq(users.walletNodeId, node!.id));
    expect(holders).toHaveLength(0);
  });

  it("limits sign-ins per client", async () => {
    await app.close();
    app = await buildApp({
      config: testConfig({ SIGN_IN_PER_MINUTE: "2" }),
      db: database.db,
      checkJoyIdCredential: () => Promise.resolve(true),
    });
    await app.ready();
    const codes: number[] = [];
    for (let i = 0; i < 3; i++) {
      codes.push(
        (await app.inject({ method: "POST", url: "/auth/joyid", payload: {} })).statusCode,
      );
    }
    expect(codes.slice(0, 2)).not.toContain(429);
    expect(codes[2]).toBe(429);
  });
});
