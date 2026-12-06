/**
 * Deposits: a player funds their game wallet from outside, for example from the CKB testnet
 * faucet. Each player has their own on-chain deposit address. When CKB arrives there:
 * 1. each new cell is recorded once (keyed by its out point);
 * 2. the hub pays the same amount into the player's game wallet over Fiber, as far as their
 *    channel has room; anything that does not fit yet stays pending and is credited later;
 * 3. the on-chain CKB is swept to the treasury, which backs withdrawals.
 */
import type { DepositInfo } from "@beatme/shared";
import { and, asc, eq, gt, lt, sql } from "drizzle-orm";
import type { FastifyBaseLogger } from "fastify";

import type { Db } from "../db/client.js";
import { deposits, users, walletTxns } from "../db/schema.js";
import type { UserRow } from "../users/service.js";
import type { DepositChain } from "./deposit-chain.js";
import type { WalletService } from "./service.js";

const CKB = 100_000_000n;
/** Opening the deposit screen watches the address for this long. */
const WATCH_MS = 24 * 60 * 60 * 1000;
/** Left unused in the channel, so a credit never runs it completely dry. */
const MARGIN = 1n * CKB;
/** Smaller credits wait for more room rather than trickle in. */
const MIN_CREDIT = 1n * CKB;

export interface DepositDeps {
  db: Db;
  wallet: WalletService;
  chain: DepositChain;
  log: Pick<FastifyBaseLogger, "info" | "warn" | "error">;
}

export class DepositService {
  /** Users being checked right now, so two checks never credit the same cell twice. */
  private readonly busy = new Set<string>();

  constructor(private readonly deps: DepositDeps) {}

  /** The player's deposit address; starts watching it and checks it straight away. */
  async info(user: UserRow): Promise<DepositInfo> {
    const { db, chain, log } = this.deps;
    const watchingUntil = new Date(Date.now() + WATCH_MS);
    await db.update(users).set({ depositWatchUntil: watchingUntil }).where(eq(users.id, user.id));
    void this.check(user).catch((error: unknown) =>
      log.warn({ err: error, userId: user.id }, "deposit check failed"),
    );
    return {
      address: await chain.addressFor(user.id),
      pending: (await this.pending(user.id)).toString(),
      watchingUntil: watchingUntil.toISOString(),
    };
  }

  /** CKB that arrived on-chain but is not in the player's game wallet yet. */
  async pending(userId: string): Promise<bigint> {
    const [row] = await this.deps.db
      .select({ total: sql<string>`coalesce(sum(${deposits.amount} - ${deposits.credited}), 0)` })
      .from(deposits)
      .where(eq(deposits.userId, userId));
    return BigInt(row?.total ?? 0);
  }

  /** Records new deposits at the player's address, credits what fits and sweeps the cells. */
  async check(user: UserRow): Promise<void> {
    if (this.busy.has(user.id)) return;
    this.busy.add(user.id);
    try {
      const { db, chain, log } = this.deps;
      const cells = await chain.cellsFor(user.id);
      if (cells.length > 0) {
        await db
          .insert(deposits)
          .values(
            cells.map((c) => ({
              userId: user.id,
              txHash: c.txHash,
              outputIndex: c.index,
              amount: c.capacity,
            })),
          )
          .onConflictDoNothing();
      }
      await this.credit(user);
      if (cells.length > 0) {
        // The deposit is recorded, so the cells can move to the treasury, which pays withdrawals.
        const swept = await chain
          .sweep(user.id, cells)
          .catch((error: unknown) => log.warn({ err: error, userId: user.id }, "sweep failed"));
        if (swept) log.info({ userId: user.id, tx: swept }, "deposit swept to the treasury");
      }
    } finally {
      this.busy.delete(user.id);
    }
  }

  /**
   * Pays pending deposits into the player's wallet, oldest first, as far as there is room.
   * A credit whose payment ended unclearly (timeout, crash) is resolved first by asking Fiber
   * about that same payment, so a deposit is never paid twice.
   */
  private async credit(user: UserRow) {
    const { db, wallet } = this.deps;
    const open = await db
      .select()
      .from(deposits)
      .where(and(eq(deposits.userId, user.id), lt(deposits.credited, deposits.amount)))
      .orderBy(asc(deposits.createdAt));
    if (open.length === 0) return;

    for (const row of open.filter((r) => r.creditingHash)) {
      const result = await wallet.creditResult(user, row.creditingHash!);
      if (result === "Pending") return; // still in flight: wait for it before paying anything else
      await db
        .update(deposits)
        .set({
          credited: result === "Success" ? row.credited + row.creditingAmount! : row.credited,
          creditingHash: null,
          creditingAmount: null,
          creditingTxnId: null,
        })
        .where(eq(deposits.id, row.id));
      if (row.creditingTxnId) {
        await db
          .update(walletTxns)
          .set({
            status: result === "Success" ? "succeeded" : "failed",
            reference: row.txHash,
          })
          .where(and(eq(walletTxns.id, row.creditingTxnId), eq(walletTxns.status, "pending")));
      }
      if (result === "Success") row.credited += row.creditingAmount!;
    }

    await wallet.nodeFor(user); // a deposit is a first real use: make sure they have a node
    let room = (await wallet.receivable(user)) - MARGIN;
    for (const row of open) {
      const owed = row.amount - row.credited;
      if (owed < MIN_CREDIT) continue; // a sliver left on this one: do not let it block the rest
      if (room < MIN_CREDIT) return; // the wallet is full for now
      const give = owed < room ? owed : room;
      await wallet.creditFromHub(
        user,
        "deposit",
        give,
        row.txHash,
        "BeatMe deposit",
        (hash, txnId) =>
          db
            .update(deposits)
            .set({ creditingHash: hash, creditingAmount: give, creditingTxnId: txnId })
            .where(eq(deposits.id, row.id))
            .then(() => undefined),
      );
      await db
        .update(deposits)
        .set({
          credited: row.credited + give,
          creditingHash: null,
          creditingAmount: null,
          creditingTxnId: null,
        })
        .where(eq(deposits.id, row.id));
      room -= give;
    }
  }

  /** One pass over every watched address and every player with CKB still pending. */
  async checkAll(now = new Date()): Promise<number> {
    const { db, log } = this.deps;
    const watched = await db.select().from(users).where(gt(users.depositWatchUntil, now));
    const owed = await db
      .selectDistinct({ user: users })
      .from(deposits)
      .innerJoin(users, eq(users.id, deposits.userId))
      .where(lt(deposits.credited, deposits.amount));
    const all = new Map([...watched, ...owed.map((r) => r.user)].map((u) => [u.id, u]));
    for (const user of all.values()) {
      await this.check(user).catch((error: unknown) =>
        log.warn({ err: error, userId: user.id }, "deposit check failed"),
      );
    }
    return all.size;
  }
}
