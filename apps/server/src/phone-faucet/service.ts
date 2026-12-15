import { PHONE_FAUCET_AMOUNT_CKB, SHANNONS_PER_CKB } from "@beatme/shared";
import { and, eq, lt, or, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";
import { verifyEvent, type Event } from "nostr-tools/pure";
import { z } from "zod";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { phoneFaucetClaims, phoneFaucetDailyClaims } from "../db/schema.js";
import { AppError } from "../errors.js";
import type { OnchainSender } from "../wallet/onchain.js";

const AUTH_MAX_AGE_SECONDS = 120;
const ClaimAuthSchema = z.object({
  domain: z.literal("beatme-phone-faucet"),
  action: z.literal("claim"),
  address: z.string(),
  nonce: z.string().uuid(),
});

type ClaimRow = typeof phoneFaucetClaims.$inferSelect;

function authorize(event: Event, address: string): void {
  const now = Math.floor(Date.now() / 1_000);
  if (
    event.kind !== 1 ||
    !event.tags.some(
      (tag) => tag.length === 2 && tag[0] === "t" && tag[1] === "beatme-phone-faucet",
    ) ||
    Math.abs(now - event.created_at) > AUTH_MAX_AGE_SECONDS ||
    !verifyEvent(event)
  ) {
    throw new AppError("unauthorized", "Sign a fresh faucet request with your Nostr identity.");
  }

  let content: unknown;
  try {
    content = JSON.parse(event.content);
  } catch {
    throw new AppError("unauthorized", "The signed faucet request is invalid.");
  }
  const parsed = ClaimAuthSchema.safeParse(content);
  if (!parsed.success || parsed.data.address !== address) {
    throw new AppError("unauthorized", "The signed faucet request is invalid.");
  }
}

function toClaim(row: ClaimRow) {
  return {
    id: row.id,
    amount: row.amount.toString(),
    status: row.status,
    txHash: row.txHash,
  };
}

export interface PhoneFaucetDeps {
  db: Db;
  config: Config;
  onchain: OnchainSender | null;
  log: Pick<FastifyBaseLogger, "error">;
}

export class PhoneFaucetService {
  constructor(private readonly deps: PhoneFaucetDeps) {}

  async claim(address: string, event: Event) {
    authorize(event, address);
    if (!address.startsWith("ckt1")) {
      throw new AppError("validation", "Phone-node grants are only available on CKB testnet.");
    }
    if (!this.deps.onchain) {
      throw new AppError("wallet_unavailable", "Automatic testnet funding is not configured.");
    }

    const [existing] = await this.deps.db
      .select()
      .from(phoneFaucetClaims)
      .where(
        or(
          eq(phoneFaucetClaims.eventId, event.id),
          eq(phoneFaucetClaims.nostrPubkey, event.pubkey),
          eq(phoneFaucetClaims.address, address),
        ),
      )
      .limit(1);
    if (existing) return { claim: toClaim(existing), reused: true };

    const amount = BigInt(PHONE_FAUCET_AMOUNT_CKB) * SHANNONS_PER_CKB;
    const day = new Date().toISOString().slice(0, 10);
    const reserved = await this.deps.db.transaction(async (tx) => {
      const [claim] = await tx
        .insert(phoneFaucetClaims)
        .values({
          nostrPubkey: event.pubkey,
          address,
          eventId: event.id,
          amount,
        })
        .onConflictDoNothing()
        .returning();
      if (!claim) return null;

      const [budget] = await tx
        .insert(phoneFaucetDailyClaims)
        .values({ day, claims: 1 })
        .onConflictDoUpdate({
          target: phoneFaucetDailyClaims.day,
          set: {
            claims: sql`${phoneFaucetDailyClaims.claims} + 1`,
            updatedAt: new Date(),
          },
          setWhere: lt(
            phoneFaucetDailyClaims.claims,
            this.deps.config.PHONE_FAUCET_MAX_CLAIMS_PER_DAY,
          ),
        })
        .returning();
      if (!budget) {
        throw new AppError(
          "rate_limited",
          "Today's automatic testnet funding limit has been reached.",
        );
      }
      return claim;
    });

    if (!reserved) {
      const [raced] = await this.deps.db
        .select()
        .from(phoneFaucetClaims)
        .where(
          or(
            eq(phoneFaucetClaims.eventId, event.id),
            eq(phoneFaucetClaims.nostrPubkey, event.pubkey),
            eq(phoneFaucetClaims.address, address),
          ),
        )
        .limit(1);
      if (raced) return { claim: toClaim(raced), reused: true };
      throw new AppError("conflict", "This faucet claim was already processed.");
    }

    let txHash: string;
    try {
      txHash = await this.deps.onchain.send(address, amount);
    } catch (error) {
      this.deps.log.error(
        { err: error, claimId: reserved.id },
        "phone faucet transaction outcome unclear",
      );
      throw new AppError(
        "internal",
        "Your funding request may still be processing. Check your node balance before retrying.",
      );
    }

    const [updated] = await this.deps.db
      .update(phoneFaucetClaims)
      .set({ status: "succeeded", txHash })
      .where(and(eq(phoneFaucetClaims.id, reserved.id), eq(phoneFaucetClaims.status, "pending")))
      .returning();
    if (!updated) {
      throw new AppError("internal", "The transfer was sent, but its receipt could not be saved.");
    }
    return { claim: toClaim(updated), reused: false };
  }
}
