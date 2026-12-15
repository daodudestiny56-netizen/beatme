import { PHONE_FAUCET_AMOUNT_CKB, SHANNONS_PER_CKB } from "@beatme/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { finalizeEvent, generateSecretKey } from "nostr-tools/pure";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "../db/client.js";
import { buildApp } from "../app.js";
import { phoneFaucetClaims } from "../db/schema.js";
import { AppError } from "../errors.js";
import { createTestDatabase } from "../testing/db.js";
import { testConfig } from "../testing/config.js";
import type { OnchainSender } from "../wallet/onchain.js";
import { PhoneFaucetService } from "./service.js";

const address = (suffix: string) =>
  `ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq${suffix}`;

function signed(secretKey: Uint8Array, walletAddress: string) {
  return finalizeEvent(
    {
      kind: 1,
      created_at: Math.floor(Date.now() / 1_000),
      tags: [["t", "beatme-phone-faucet"]],
      content: JSON.stringify({
        domain: "beatme-phone-faucet",
        action: "claim",
        address: walletAddress,
        nonce: crypto.randomUUID(),
      }),
    },
    secretKey,
  );
}

function createSender() {
  const sent: { address: string; amount: bigint }[] = [];
  const sender: OnchainSender = {
    send: (target, amount) => {
      sent.push({ address: target, amount });
      return Promise.resolve(`0x${"a".repeat(64)}`);
    },
  };
  return { sender, sent };
}

let database: Database;

beforeAll(async () => {
  database = await createTestDatabase();
});

afterAll(async () => database.close());

describe("phone-node faucet grants", () => {
  it("enforces the shared daily treasury budget", async () => {
    const { sender, sent } = createSender();
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig({ PHONE_FAUCET_MAX_CLAIMS_PER_DAY: "1" }),
      onchain: sender,
      log: console,
    });
    await service.claim(address("aaccdd22"), signed(generateSecretKey(), address("aaccdd22")));

    await expect(
      service.claim(address("aaccdd33"), signed(generateSecretKey(), address("aaccdd33"))),
    ).rejects.toMatchObject({ code: "rate_limited" });
    expect(sent).toHaveLength(1);
  });

  it("sends a fixed testnet grant once and reuses the saved claim", async () => {
    const { sender, sent } = createSender();
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig(),
      onchain: sender,
      log: console,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("aacdd224");
    const event = signed(secretKey, walletAddress);

    const first = await service.claim(walletAddress, event);
    const replay = await service.claim(walletAddress, event);

    expect(first).toMatchObject({
      reused: false,
      claim: {
        amount: (BigInt(PHONE_FAUCET_AMOUNT_CKB) * SHANNONS_PER_CKB).toString(),
        status: "succeeded",
        txHash: `0x${"a".repeat(64)}`,
      },
    });
    expect(replay).toEqual({ ...first, reused: true });
    expect(sent).toEqual([{ address: walletAddress, amount: 400n * SHANNONS_PER_CKB }]);
  });

  it("allows only one payout per identity or address", async () => {
    const { sender, sent } = createSender();
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig(),
      onchain: sender,
      log: console,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("b1b2c3d4");
    await service.claim(walletAddress, signed(secretKey, walletAddress));

    const sameIdentity = await service.claim(
      address("b2b2c3d4"),
      signed(secretKey, address("b2b2c3d4")),
    );
    const sameAddress = await service.claim(
      walletAddress,
      signed(generateSecretKey(), walletAddress),
    );

    expect(sameIdentity.reused).toBe(true);
    expect(sameAddress.reused).toBe(true);
    expect(sent).toHaveLength(1);
  });

  it("keeps an unclear send pending and never retries the same transfer", async () => {
    let attempts = 0;
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig(),
      onchain: {
        send: () => {
          attempts++;
          return Promise.reject(new Error("RPC timed out after broadcast"));
        },
      },
      log: console,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("ddacc234");
    await expect(
      service.claim(walletAddress, signed(secretKey, walletAddress)),
    ).rejects.toBeInstanceOf(AppError);

    const retry = await service.claim(walletAddress, signed(secretKey, walletAddress));
    expect(retry.claim.status).toBe("pending");
    expect(retry.claim.txHash).toBeNull();
    expect(attempts).toBe(1);
    expect(
      await database.db
        .select()
        .from(phoneFaucetClaims)
        .where(eq(phoneFaucetClaims.address, walletAddress)),
    ).toHaveLength(1);
  });

  it("rejects a tampered signature and a browser address on the wrong network", async () => {
    const { sender, sent } = createSender();
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig(),
      onchain: sender,
      log: console,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("eeacc234");
    const tampered = { ...signed(secretKey, walletAddress), content: "{}" };
    await expect(service.claim(walletAddress, tampered)).rejects.toBeInstanceOf(AppError);

    const mainnet = `ckb1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq`;
    await expect(service.claim(mainnet, signed(secretKey, mainnet))).rejects.toMatchObject({
      code: "validation",
    });
    expect(sent).toHaveLength(0);
  });

  it("does not claim when the treasury is disabled", async () => {
    const service = new PhoneFaucetService({
      db: database.db,
      config: testConfig(),
      onchain: null,
      log: console,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("ffacc234");
    await expect(
      service.claim(walletAddress, signed(secretKey, walletAddress)),
    ).rejects.toMatchObject({
      code: "wallet_unavailable",
    });
  });

  it("accepts a signed claim through the API and returns the transaction receipt", async () => {
    const { sender } = createSender();
    const app: FastifyInstance = await buildApp({
      config: testConfig({ WEB_ORIGIN: "https://beatme-phone-mode.vercel.app" }),
      db: database.db,
      onchain: sender,
    });
    const secretKey = generateSecretKey();
    const walletAddress = address("aaccdd44");
    try {
      const response = await app.inject({
        method: "POST",
        url: "/phone-faucet/claim",
        headers: {
          origin: "https://beatme-phone-mode.vercel.app",
          "content-type": "application/json",
        },
        payload: { address: walletAddress, event: signed(secretKey, walletAddress) },
      });

      expect(response.statusCode).toBe(200);
      expect(response.headers["access-control-allow-origin"]).toBe(
        "https://beatme-phone-mode.vercel.app",
      );
      expect(response.json()).toMatchObject({
        reused: false,
        claim: { status: "succeeded", txHash: `0x${"a".repeat(64)}` },
      });
    } finally {
      await app.close();
    }
  });
});
