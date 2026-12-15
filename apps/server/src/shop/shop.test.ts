import { AppError } from "../errors.js";
import { FakeFiberNetwork } from "../testing/fake-fiber.js";
import { createTestDatabase } from "../testing/db.js";
import { testConfig } from "../testing/config.js";
import { finalizeEvent, generateSecretKey } from "nostr-tools/pure";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { Database } from "../db/client.js";
import { ShopService } from "./service.js";

const SHOP_URL = "http://127.0.0.1:8837";
const secretKey = generateSecretKey();
const network = new FakeFiberNetwork();
network.addNode("shop", SHOP_URL, 1_000_000_000n);
const buyer = network.addNode("buyer", "http://buyer", 1_000_000_000n);

function signed(content: Record<string, string>) {
  return finalizeEvent(
    {
      kind: 1,
      created_at: Math.floor(Date.now() / 1_000),
      tags: [["t", "beatme-store"]],
      content: JSON.stringify({ domain: "beatme-store", nonce: crypto.randomUUID(), ...content }),
    },
    secretKey,
  );
}

let database: Database;
let shop: ShopService;

beforeAll(async () => {
  database = await createTestDatabase();
  shop = new ShopService({
    db: database.db,
    config: testConfig({ SHOP_FIBER_RPC_URL: SHOP_URL }),
    fiber: network,
  });
});

afterAll(async () => database.close());

describe("testnet cosmetic shop", () => {
  it("creates an idempotent fixed-price invoice and grants the item only after Fiber reports Paid", async () => {
    const request = signed({ action: "purchase", itemId: "board-ocean" });
    const created = await shop.createPurchase("board-ocean", request);
    expect(created.reused).toBe(false);
    expect(created.purchase).toMatchObject({
      itemId: "board-ocean",
      amount: "500000000",
      status: "pending",
    });
    expect(created.purchase.invoice).toContain("fibt-fake");

    const replay = await shop.createPurchase("board-ocean", request);
    expect(replay.reused).toBe(true);
    expect(replay.purchase.id).toBe(created.purchase.id);
    expect((await shop.library(signed({ action: "library" }))).ownedItemIds).toEqual([]);

    await buyer.sendPayment({ invoice: created.purchase.invoice! });
    const receipt = await shop.confirmPurchase(
      created.purchase.id,
      signed({ action: "confirm", purchaseId: created.purchase.id }),
    );
    expect(receipt.purchase.status).toBe("paid");
    expect((await shop.library(signed({ action: "library" }))).ownedItemIds).toEqual([
      "board-ocean",
    ]);

    await expect(
      shop.createPurchase("board-ocean", signed({ action: "purchase", itemId: "board-ocean" })),
    ).rejects.toMatchObject({ code: "conflict" });
  });

  it("rejects a signed request whose item does not match the endpoint", async () => {
    await expect(
      shop.createPurchase("board-sunset", signed({ action: "purchase", itemId: "board-ocean" })),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("rejects a tampered Nostr signature", async () => {
    const event = signed({ action: "library" });
    const tampered = { ...event, content: JSON.stringify({ action: "library" }) };
    await expect(shop.library(tampered)).rejects.toBeInstanceOf(AppError);
  });

  it("does not grant a cosmetic for an unpaid invoice", async () => {
    const request = signed({ action: "purchase", itemId: "board-sunset" });
    const created = await shop.createPurchase("board-sunset", request);
    const receipt = await shop.confirmPurchase(
      created.purchase.id,
      signed({ action: "confirm", purchaseId: created.purchase.id }),
    );
    expect(receipt.purchase.status).toBe("pending");
    expect((await shop.library(signed({ action: "library" }))).ownedItemIds).toEqual([
      "board-ocean",
    ]);
  });
});
