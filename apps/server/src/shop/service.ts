import { SHOP_ITEMS, ShopItemIdSchema, type ShopPurchase, type ShopItemId } from "@beatme/shared";
import { and, desc, eq, inArray } from "drizzle-orm";
import { verifyEvent, type Event } from "nostr-tools/pure";
import { z } from "zod";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { shopPurchases } from "../db/schema.js";
import { AppError } from "../errors.js";
import { FiberUnavailableError, type FiberApi } from "../fiber/client.js";
import type { FiberDirectory } from "../fiber/nodes.js";

const SHOP_TAG = ["t", "beatme-store"];
const AUTH_MAX_AGE_SECONDS = 120;
const INVOICE_EXPIRY_SECONDS = 15 * 60;
const StoreAuthSchema = z.discriminatedUnion("action", [
  z.object({
    domain: z.literal("beatme-store"),
    action: z.literal("library"),
    nonce: z.string().uuid(),
  }),
  z.object({
    domain: z.literal("beatme-store"),
    action: z.literal("purchase"),
    itemId: z.string(),
    nonce: z.string().uuid(),
  }),
  z.object({
    domain: z.literal("beatme-store"),
    action: z.literal("confirm"),
    purchaseId: z.string().uuid(),
    nonce: z.string().uuid(),
  }),
]);

type PurchaseRow = typeof shopPurchases.$inferSelect;

function authorize(event: Event, action: z.infer<typeof StoreAuthSchema>["action"]) {
  const now = Math.floor(Date.now() / 1_000);
  if (
    event.kind !== 1 ||
    !event.tags.some(
      (tag) => tag.length === 2 && tag[0] === SHOP_TAG[0] && tag[1] === SHOP_TAG[1],
    ) ||
    Math.abs(now - event.created_at) > AUTH_MAX_AGE_SECONDS ||
    !verifyEvent(event)
  ) {
    throw new AppError("unauthorized", "Sign a fresh shop request with your Nostr identity.");
  }

  let content: unknown;
  try {
    content = JSON.parse(event.content);
  } catch {
    throw new AppError("unauthorized", "The signed shop request is invalid.");
  }
  const parsed = StoreAuthSchema.safeParse(content);
  if (!parsed.success || parsed.data.action !== action) {
    throw new AppError("unauthorized", "The signed shop request is invalid.");
  }
  return parsed.data;
}

function toShopPurchase(row: PurchaseRow): ShopPurchase {
  return {
    id: row.id,
    itemId: ShopItemIdSchema.parse(row.itemId),
    amount: row.amount.toString(),
    invoice: row.invoice,
    paymentHash: row.paymentHash,
    status: row.status,
  };
}

function activeForItem(db: Db, pubkey: string, itemId: string) {
  return db
    .select()
    .from(shopPurchases)
    .where(
      and(
        eq(shopPurchases.nostrPubkey, pubkey),
        eq(shopPurchases.itemId, itemId),
        inArray(shopPurchases.status, ["pending", "paid"]),
      ),
    )
    .limit(1);
}

export interface ShopDeps {
  db: Db;
  config: Config;
  fiber: FiberDirectory;
}

export class ShopService {
  constructor(private readonly deps: ShopDeps) {}

  catalog() {
    return { items: [...SHOP_ITEMS] };
  }

  async library(event: Event) {
    authorize(event, "library");
    const [ownedRows, rows] = await Promise.all([
      this.deps.db
        .select({ itemId: shopPurchases.itemId })
        .from(shopPurchases)
        .where(and(eq(shopPurchases.nostrPubkey, event.pubkey), eq(shopPurchases.status, "paid"))),
      this.deps.db
        .select()
        .from(shopPurchases)
        .where(eq(shopPurchases.nostrPubkey, event.pubkey))
        .orderBy(desc(shopPurchases.createdAt))
        .limit(50),
    ]);
    return {
      ownedItemIds: [...new Set(ownedRows.map((row) => ShopItemIdSchema.parse(row.itemId)))],
      purchases: rows.map(toShopPurchase),
    };
  }

  async createPurchase(itemId: ShopItemId, event: Event) {
    const auth = authorize(event, "purchase");
    if (auth.action !== "purchase" || auth.itemId !== itemId) {
      throw new AppError("unauthorized", "The signed request does not match this item.");
    }

    const { db, config, fiber } = this.deps;
    const byEvent = await db
      .select()
      .from(shopPurchases)
      .where(eq(shopPurchases.eventId, event.id))
      .limit(1);
    if (byEvent[0]) return { purchase: toShopPurchase(byEvent[0]), reused: true };

    const item = SHOP_ITEMS.find((candidate) => candidate.id === itemId);
    if (!item) throw new AppError("not_found", "This shop item is not available.");
    const active = await activeForItem(db, event.pubkey, itemId);
    if (active[0]?.status === "paid") {
      throw new AppError("conflict", "You already own this cosmetic.");
    }
    if (active[0]) return { purchase: toShopPurchase(active[0]), reused: true };
    if (!config.SHOP_FIBER_RPC_URL) {
      throw new AppError("wallet_unavailable", "The testnet shop is not configured yet.");
    }

    let invoice: { invoice: string; paymentHash: string };
    try {
      invoice = await fiber.node(config.SHOP_FIBER_RPC_URL).newInvoice({
        amount: BigInt(item.amount),
        description: `BeatMe cosmetic: ${item.name}`,
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
    } catch (error) {
      if (error instanceof FiberUnavailableError) {
        throw new AppError(
          "fiber_unavailable",
          "The shop payment node is temporarily unavailable.",
        );
      }
      throw error;
    }

    try {
      const [row] = await db
        .insert(shopPurchases)
        .values({
          nostrPubkey: event.pubkey,
          eventId: event.id,
          itemId,
          amount: BigInt(item.amount),
          invoice: invoice.invoice,
          paymentHash: invoice.paymentHash.toLowerCase(),
        })
        .onConflictDoNothing()
        .returning();
      if (row) return { purchase: toShopPurchase(row), reused: false };
    } catch (error) {
      const raced = await activeForItem(db, event.pubkey, itemId);
      if (raced[0]) {
        if (raced[0].status === "paid") {
          throw new AppError("conflict", "You already own this cosmetic.");
        }
        return { purchase: toShopPurchase(raced[0]), reused: true };
      }
      throw error;
    }

    const raced = await db
      .select()
      .from(shopPurchases)
      .where(eq(shopPurchases.eventId, event.id))
      .limit(1);
    if (raced[0]) return { purchase: toShopPurchase(raced[0]), reused: true };
    const activeAfterRace = await activeForItem(db, event.pubkey, itemId);
    if (activeAfterRace[0]) {
      if (activeAfterRace[0].status === "paid") {
        throw new AppError("conflict", "You already own this cosmetic.");
      }
      return { purchase: toShopPurchase(activeAfterRace[0]), reused: true };
    }
    throw new AppError("conflict", "This purchase was already processed.");
  }

  async confirmPurchase(purchaseId: string, event: Event) {
    const auth = authorize(event, "confirm");
    if (auth.action !== "confirm" || auth.purchaseId !== purchaseId) {
      throw new AppError("unauthorized", "The signed request does not match this purchase.");
    }
    const [row] = await this.deps.db
      .select()
      .from(shopPurchases)
      .where(and(eq(shopPurchases.id, purchaseId), eq(shopPurchases.nostrPubkey, event.pubkey)))
      .limit(1);
    if (!row) throw new AppError("not_found", "Purchase not found.");
    if (row.status !== "pending") return { purchase: toShopPurchase(row) };
    if (!this.deps.config.SHOP_FIBER_RPC_URL) {
      throw new AppError("wallet_unavailable", "The testnet shop is not configured yet.");
    }

    let status: Awaited<ReturnType<FiberApi["getInvoiceStatus"]>>;
    try {
      status = await this.deps.fiber
        .node(this.deps.config.SHOP_FIBER_RPC_URL)
        .getInvoiceStatus(row.paymentHash);
    } catch (error) {
      if (error instanceof FiberUnavailableError) {
        throw new AppError(
          "fiber_unavailable",
          "The shop payment node is temporarily unavailable.",
        );
      }
      throw error;
    }

    const nextStatus =
      status === "Paid"
        ? "paid"
        : status === "Expired" || status === "Cancelled"
          ? "expired"
          : "pending";
    if (nextStatus === row.status) return { purchase: toShopPurchase(row) };
    const [updated] = await this.deps.db
      .update(shopPurchases)
      .set({
        status: nextStatus,
        ...(nextStatus === "paid" ? { paidAt: new Date() } : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(shopPurchases.id, purchaseId), eq(shopPurchases.status, "pending")))
      .returning();
    if (updated) return { purchase: toShopPurchase(updated) };
    const [latest] = await this.deps.db
      .select()
      .from(shopPurchases)
      .where(eq(shopPurchases.id, purchaseId))
      .limit(1);
    return { purchase: toShopPurchase(latest ?? row) };
  }
}
