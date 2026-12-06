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
import { and, desc, eq, gt, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { bounties, users, walletNodes, walletTxns } from "../db/schema.js";
import { AppError } from "../errors.js";
import type { FiberApi } from "../fiber/client.js";
import type { FiberDirectory } from "../fiber/nodes.js";
import { waitForPayment } from "../fiber/payments.js";
import { assignWalletNode, type UserRow } from "../users/service.js";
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
  log: Pick<FastifyBaseLogger, "error" | "warn">;
}

const INVOICE_EXPIRY_SECONDS = 600;

export type PaymentResult = "Success" | "Failed" | "Pending";

/**
 * How a payment ended: Success, Failed, or Pending when it cannot be known yet. Never guesses
 * "Failed" from a timeout or an RPC error, since the payment may still land.
 *
 * The payer's record is asked first. If that is unclear, the payee's invoice has the final word:
 * Paid means it arrived; an invoice still Open is cancelled first (so it can never be paid
 * later) and then counts as failed; Cancelled or Expired means it never arrived.
 */
export async function settledResult(
  payer: FiberApi,
  payee: FiberApi,
  paymentHash: string,
): Promise<PaymentResult> {
  try {
    if ((await waitForPayment(payer, paymentHash)).status === "Success") return "Success";
  } catch {
    // The payer does not know the payment (or did not answer): ask the payee.
  }
  try {
    let status = await payee.getInvoiceStatus(paymentHash);
    if (status === "Open") {
      await payee.cancelInvoice(paymentHash);
      status = await payee.getInvoiceStatus(paymentHash); // a payment may have just landed
    }
    if (status === "Paid") return "Success";
    if (status === "Cancelled" || status === "Expired") return "Failed";
    return "Pending";
  } catch {
    return "Pending";
  }
}

/** Sends a payment and waits for its result. A send that errors may still have gone out. */
async function sendAndSettle(payer: FiberApi, payee: FiberApi, invoice: string, hash: string) {
  await payer.sendPayment({ invoice }).catch(() => undefined);
  return settledResult(payer, payee, hash);
}

export class WalletService {
  /** Faucet claims and withdrawals in progress, one per user, so parallel requests cannot race. */
  private readonly busy = new Set<string>();

  constructor(private readonly deps: WalletDeps) {}

  /** Runs `task` unless the same user already has one running. Single server process. */
  private async exclusive<T>(user: UserRow, task: () => Promise<T>): Promise<T> {
    if (this.busy.has(user.id)) {
      throw new AppError(
        "conflict",
        "Your last request is still being processed. Try again shortly.",
      );
    }
    this.busy.add(user.id);
    try {
      return await task();
    } finally {
      this.busy.delete(user.id);
    }
  }

  /**
   * The user's hosted Fiber node. A user without one gets the first free node now (first real
   * use); if every node is taken, they are told to try again later.
   */
  async nodeFor(user: UserRow): Promise<FiberApi> {
    if (!user.walletNodeId) {
      user.walletNodeId = await assignWalletNode(this.deps.db, user.id);
      if (!user.walletNodeId) {
        throw new AppError(
          "wallet_unavailable",
          "Every game wallet is in use right now. Please try again a little later.",
        );
      }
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
    if (!user.walletNodeId) return { available: 0n, locked: 0n }; // looking never assigns a node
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

  claimFaucet(user: UserRow): Promise<WalletTxn> {
    return this.exclusive(user, () => this.claimFaucetNow(user));
  }

  private async claimFaucetNow(user: UserRow): Promise<WalletTxn> {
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
    if (!user.walletNodeId) return 0n;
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
    /** Called before paying, so a caller can resume an unclear payment later. */
    beforePaying?: (paymentHash: string, txnId: string) => Promise<void>,
  ): Promise<WalletTxn> {
    const { db, fiber } = this.deps;
    const userNode = await this.nodeFor(user);
    return this.record(user, kind, amount, async (txnId) => {
      const { invoice, paymentHash } = await userNode.newInvoice({
        amount,
        description,
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
      await db.update(walletTxns).set({ paymentHash }).where(eq(walletTxns.id, txnId));
      await beforePaying?.(paymentHash, txnId);
      const result = await sendAndSettle(fiber.hub, userNode, invoice, paymentHash);
      if (result === "Failed") {
        throw new AppError(
          "fiber_unavailable",
          "We could not pay into your wallet right now. Try again soon.",
        );
      }
      if (result === "Pending") {
        // Still in flight: the record stays pending (and counts towards the faucet cooldown).
        throw new AppError("internal", "Your CKB is on its way. It will show up shortly.");
      }
      return reference;
    });
  }

  /** How a hub-to-user credit ended, for resuming one whose result was unclear. */
  async creditResult(user: UserRow, paymentHash: string): Promise<PaymentResult> {
    return settledResult(this.deps.fiber.hub, await this.nodeFor(user), paymentHash);
  }

  /**
   * Finishes withdrawals left pending because their Fiber leg was unclear. If the user's CKB did
   * reach the hub, the on-chain payment is sent; if not, the withdrawal is marked failed. The row
   * is claimed ("sending") before the on-chain send, so a crash can never send it twice: a row
   * stuck at "sending" needs a person to check it.
   */
  async reconcileWithdrawals(olderThanMs = 2 * 60_000): Promise<number> {
    const { db, fiber, onchain, log } = this.deps;
    if (!onchain) return 0;
    const stuck = await db
      .select({ txn: walletTxns, user: users })
      .from(walletTxns)
      .innerJoin(users, eq(users.id, walletTxns.userId))
      .where(
        and(
          eq(walletTxns.kind, "withdraw"),
          eq(walletTxns.status, "pending"),
          isNull(walletTxns.reference),
          isNotNull(walletTxns.paymentHash),
          lt(walletTxns.createdAt, new Date(Date.now() - olderThanMs)),
        ),
      );
    let finished = 0;
    for (const { txn, user } of stuck) {
      if (this.busy.has(user.id)) continue; // a withdrawal for this user is running right now
      try {
        const result = await settledResult(await this.nodeFor(user), fiber.hub, txn.paymentHash!);
        if (result === "Pending") continue;
        if (result === "Failed") {
          await db.update(walletTxns).set({ status: "failed" }).where(eq(walletTxns.id, txn.id));
          finished++;
          continue;
        }
        const [claimed] = await db
          .update(walletTxns)
          .set({ reference: "sending" })
          .where(and(eq(walletTxns.id, txn.id), isNull(walletTxns.reference)))
          .returning();
        if (!claimed) continue;
        const hash = await onchain.send(user.address, txn.amount);
        await db
          .update(walletTxns)
          .set({ status: "succeeded", reference: hash })
          .where(eq(walletTxns.id, txn.id));
        finished++;
      } catch (error) {
        log.error({ err: error, txnId: txn.id }, "could not finish a pending withdrawal");
      }
    }
    return finished;
  }

  /**
   * Gives idle, empty wallet nodes back to the pool, so nodes taken by accounts that never came
   * back are not lost. Only an account over `idleMs` old, with no wallet or bounty activity for
   * that long, no open bounty, and nothing in its wallet. Anyone with CKB keeps their node.
   */
  async releaseIdleNodes(idleMs = 3 * 24 * 60 * 60 * 1000): Promise<number> {
    const { db, log } = this.deps;
    const cutoff = new Date(Date.now() - idleMs);
    const idle = await db
      .select()
      .from(users)
      .where(
        and(
          isNotNull(users.walletNodeId),
          lt(users.createdAt, cutoff),
          sql`not exists (select 1 from ${walletTxns} where ${walletTxns.userId} = ${users.id} and ${walletTxns.createdAt} > ${cutoff})`,
          sql`not exists (select 1 from ${bounties} where (${bounties.challengerId} = ${users.id} or ${bounties.opponentId} = ${users.id}) and (${bounties.updatedAt} > ${cutoff} or ${bounties.status} in ('posted', 'accepted', 'locking', 'locked', 'in_game')))`,
        ),
      );
    let released = 0;
    for (const user of idle) {
      try {
        // Every channel, in any state, must be empty: a channel that is closing or
        // re-establishing still holds the user's money.
        const channels = await (await this.nodeFor(user)).listChannels();
        const holdsMoney = channels.some(
          (c) =>
            c.state !== "ChannelReady" ||
            c.localBalance !== 0n ||
            c.offeredTlcBalance !== 0n ||
            c.receivedTlcBalance !== 0n,
        );
        if (holdsMoney) continue;
        const [freed] = await db
          .update(users)
          .set({ walletNodeId: null })
          .where(and(eq(users.id, user.id), eq(users.walletNodeId, user.walletNodeId!)))
          .returning({ id: users.id });
        if (freed) released++;
      } catch (error) {
        log.warn({ err: error, userId: user.id }, "could not check an idle wallet node");
      }
    }
    return released;
  }

  withdraw(user: UserRow, amount: bigint): Promise<WalletTxn> {
    return this.exclusive(user, () => this.withdrawNow(user, amount));
  }

  private async withdrawNow(user: UserRow, amount: bigint): Promise<WalletTxn> {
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

    return this.record(user, "withdraw", amount, async (txnId) => {
      // 1. Off-chain: the user's node pays the hub.
      const { invoice, paymentHash } = await fiber.hub.newInvoice({
        amount,
        description: "BeatMe withdrawal",
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
      await this.deps.db.update(walletTxns).set({ paymentHash }).where(eq(walletTxns.id, txnId));
      const result = await sendAndSettle(userNode, fiber.hub, invoice, paymentHash);
      if (result === "Failed") {
        throw new AppError(
          "fiber_unavailable",
          "Your withdrawal could not be sent. Nothing was taken.",
        );
      }
      if (result === "Pending") {
        // It may still land: keep the record pending rather than tell the user nothing moved.
        log.error({ userId: user.id, paymentHash }, "withdrawal Fiber leg still in flight");
        throw new AppError(
          "internal",
          "Your withdrawal is taking longer than usual. We'll complete it; nothing is lost.",
        );
      }
      // 2. On-chain: the treasury pays the user's own address. Claim the row first: if the send
      // fails unclearly it may still have gone out, so it is left for a person ("sending"),
      // never retried automatically.
      await this.deps.db
        .update(walletTxns)
        .set({ reference: "sending" })
        .where(eq(walletTxns.id, txnId));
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
    run: (txnId: string) => Promise<string | null>,
  ): Promise<WalletTxn> {
    const { db } = this.deps;
    const [txn] = await db.insert(walletTxns).values({ userId: user.id, kind, amount }).returning();
    try {
      const reference = await run(txn!.id);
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
