/**
 * The hosted wallet: balance, history, testnet faucet and withdrawals.
 *
 * Each user's CKB lives in their hosted Fiber node's channel to the hub (custodial, testnet).
 * - Faucet: the user's node issues an invoice and the hub pays it.
 * - Withdraw: the user's node pays the hub over Fiber, then the treasury pays the same amount
 *   on-chain to the user's own address.
 */
import {
  MIN_WITHDRAW,
  SHANNONS_PER_CKB,
  formatCkb,
  type ApiResponse,
  type WalletTxn,
  type WalletTxnKind,
} from "@beatme/shared";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { walletNodes, walletTxns } from "../db/schema.js";
import { AppError } from "../errors.js";
import type { FiberApi } from "../fiber/client.js";
import type { FiberDirectory } from "../fiber/nodes.js";
import { waitForPayment } from "../fiber/payments.js";
import type { UserRow } from "../users/service.js";
import type { OnchainSender } from "./onchain.js";

type TxnRow = typeof walletTxns.$inferSelect;

export function toWalletTxn(row: TxnRow): WalletTxn {
  return {
    id: row.id,
    kind: row.kind,
    amount: row.amount.toString(),
    status: row.status,
    bountyId: row.bountyId,
    reference: row.reference,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface WalletDeps {
  db: Db;
  config: Config;
  fiber: FiberDirectory;
  /** Null when no treasury key is configured: withdrawals are switched off. */
  onchain: OnchainSender | null;
  log: Pick<FastifyBaseLogger, "error">;
}

const INVOICE_EXPIRY_SECONDS = 600;

export class WalletService {
  constructor(private readonly deps: WalletDeps) {}

  /** The user's hosted Fiber node, or an error if they are still on the waiting list. */
  async nodeFor(user: UserRow): Promise<FiberApi> {
    if (!user.walletNodeId) {
      throw new AppError(
        "wallet_unavailable",
        "You're on the waiting list for a game wallet. Sign in again a little later.",
      );
    }
    const [node] = await this.deps.db
      .select({ rpcUrl: walletNodes.rpcUrl })
      .from(walletNodes)
      .where(eq(walletNodes.id, user.walletNodeId))
      .limit(1);
    if (!node) throw new AppError("wallet_unavailable", "Your game wallet could not be found.");
    return this.deps.fiber.node(node.rpcUrl);
  }

  /** Spendable and locked CKB across the user's channels. */
  async balances(user: UserRow): Promise<{ available: bigint; locked: bigint }> {
    const channels = await (await this.nodeFor(user)).listChannels();
    return channels
      .filter((c) => c.state === "ChannelReady")
      .reduce(
        (sum, c) => ({
          available: sum.available + c.localBalance,
          // A held bounty is an offered TLC: it has left local_balance but is not spent yet.
          locked: sum.locked + c.offeredTlcBalance,
        }),
        { available: 0n, locked: 0n },
      );
  }

  async getWallet(user: UserRow): Promise<ApiResponse<"wallet">> {
    const { available, locked } = await this.balances(user);
    const recent = await this.deps.db
      .select()
      .from(walletTxns)
      .where(eq(walletTxns.userId, user.id))
      .orderBy(desc(walletTxns.createdAt))
      .limit(20);
    return {
      wallet: {
        available: available.toString(),
        locked: locked.toString(),
        mode: "hosted",
        network: "testnet",
      },
      recent: recent.map(toWalletTxn),
    };
  }

  async claimFaucet(user: UserRow): Promise<WalletTxn> {
    const { db, config } = this.deps;
    await this.nodeFor(user); // a waitlisted user hears that first

    const since = new Date(Date.now() - config.FAUCET_COOLDOWN_MINUTES * 60_000);
    const [recentClaim] = await db
      .select({ createdAt: walletTxns.createdAt })
      .from(walletTxns)
      .where(
        and(
          eq(walletTxns.userId, user.id),
          eq(walletTxns.kind, "faucet"),
          inArray(walletTxns.status, ["pending", "succeeded"]),
          gt(walletTxns.createdAt, since),
        ),
      )
      .orderBy(desc(walletTxns.createdAt))
      .limit(1);
    if (recentClaim) {
      const waitMs =
        recentClaim.createdAt.getTime() + config.FAUCET_COOLDOWN_MINUTES * 60_000 - Date.now();
      throw new AppError(
        "rate_limited",
        `You can claim test CKB again in ${Math.max(1, Math.ceil(waitMs / 60_000))} minutes.`,
      );
    }

    const amount = BigInt(config.FAUCET_AMOUNT_CKB) * SHANNONS_PER_CKB;
    return this.creditFromHub(user, "faucet", amount, null, "BeatMe test CKB");
  }

  /** How much more the user's wallet can receive now: the hub's side of their channels. */
  async receivable(user: UserRow): Promise<bigint> {
    const channels = await (await this.nodeFor(user)).listChannels();
    return channels
      .filter((c) => c.state === "ChannelReady")
      .reduce((sum, c) => sum + c.remoteBalance, 0n);
  }

  /**
   * Pays `amount` from the hub into the user's wallet over Fiber (their node issues an invoice,
   * the hub pays it) and records it in their history. Used by the faucet and by deposits.
   */
  async creditFromHub(
    user: UserRow,
    kind: "faucet" | "deposit",
    amount: bigint,
    reference: string | null,
    description: string,
  ): Promise<WalletTxn> {
    const { fiber } = this.deps;
    const userNode = await this.nodeFor(user);
    return this.record(user, kind, amount, async () => {
      const { invoice, paymentHash } = await userNode.newInvoice({
        amount,
        description,
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
      await fiber.hub.sendPayment({ invoice });
      const payment = await waitForPayment(fiber.hub, paymentHash);
      if (payment.status !== "Success") {
        throw new AppError(
          "fiber_unavailable",
          "We could not pay into your wallet right now. Try again soon.",
        );
      }
      return reference;
    });
  }

  async withdraw(user: UserRow, amount: bigint): Promise<WalletTxn> {
    const { fiber, onchain, log } = this.deps;
    if (!onchain) {
      throw new AppError("wallet_unavailable", "Withdrawals are switched off on this server.");
    }
    if (amount < MIN_WITHDRAW) {
      throw new AppError(
        "validation",
        `The smallest withdrawal is ${formatCkb(MIN_WITHDRAW)} CKB.`,
      );
    }
    const userNode = await this.nodeFor(user);
    const { available } = await this.balances(user);
    if (amount > available) {
      throw new AppError(
        "insufficient_balance",
        `You have ${formatCkb(available)} CKB available to withdraw.`,
      );
    }

    return this.record(user, "withdraw", amount, async () => {
      // 1. Off-chain: the user's node pays the hub.
      const { invoice, paymentHash } = await fiber.hub.newInvoice({
        amount,
        description: "BeatMe withdrawal",
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
      await userNode.sendPayment({ invoice });
      const payment = await waitForPayment(userNode, paymentHash);
      if (payment.status !== "Success") {
        throw new AppError(
          "fiber_unavailable",
          "Your withdrawal could not be sent. Nothing was taken.",
        );
      }
      // 2. On-chain: the treasury pays the user's own address.
      try {
        return await onchain.send(user.address, amount);
      } catch (error) {
        // The Fiber leg succeeded, so the user's CKB is at the hub: this needs a human.
        log.error(
          { err: error, userId: user.id, amount: amount.toString() },
          "withdrawal on-chain leg failed",
        );
        throw new AppError(
          "internal",
          "Your withdrawal is taking longer than usual. We'll complete it; nothing is lost.",
        );
      }
    });
  }

  /**
   * Runs a wallet operation with a history row: pending first, then succeeded with its
   * reference, or failed. Failures where money may have moved stay pending for review.
   */
  private async record(
    user: UserRow,
    kind: WalletTxnKind,
    amount: bigint,
    run: () => Promise<string | null>,
  ): Promise<WalletTxn> {
    const { db } = this.deps;
    const [txn] = await db.insert(walletTxns).values({ userId: user.id, kind, amount }).returning();
    try {
      const reference = await run();
      const [done] = await db
        .update(walletTxns)
        .set({ status: "succeeded", reference })
        .where(eq(walletTxns.id, txn!.id))
        .returning();
      return toWalletTxn(done!);
    } catch (error) {
      const stuck = error instanceof AppError && error.code === "internal";
      if (!stuck) {
        await db.update(walletTxns).set({ status: "failed" }).where(eq(walletTxns.id, txn!.id));
      }
      throw error;
    }
  }
}
