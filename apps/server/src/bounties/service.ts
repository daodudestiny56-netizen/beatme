/**
 * Bounties and the referee (PRD section 8).
 *
 * Paid bounty: the challenger's funds are locked in a Fiber hold invoice on the opponent's node.
 * Only the referee knows the preimage (encrypted at rest). When the game ends, the referee
 * settles the invoice if the opponent won, and cancels it otherwise: nobody else holds the pot.
 *
 * Every status change goes through `transitionBounty` and a conditional UPDATE on the old
 * status, so two requests racing on the same bounty cannot both move it.
 */
import { randomBytes, randomInt } from "node:crypto";

import { getGameModule } from "@beatme/games";
import {
  BOUNTY_POSTED_TTL_MS,
  GAMES,
  OPEN_BOUNTY_LIMIT,
  bountyCapFor,
  formatCkb,
  isFreePlay,
  payoutForOutcome,
  transitionBounty,
  type Bounty,
  type BountyEvent,
  type BountyReceipt,
  type BountyStatus,
  type CreateBountyRequestSchema,
  type GameOutcome,
  type Seat,
} from "@beatme/shared";
import { and, asc, desc, eq, gt, inArray, lt, or, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { FastifyBaseLogger } from "fastify";
import type { z } from "zod";

import type { Config } from "../config.js";
import type { Db } from "../db/client.js";
import { bounties, games, payments, users, walletNodes, walletTxns } from "../db/schema.js";
import { AppError } from "../errors.js";
import type { FiberApi, InvoiceStatus } from "../fiber/client.js";
import type { FiberDirectory } from "../fiber/nodes.js";
import { waitForPayment } from "../fiber/payments.js";
import { newHold } from "../fiber/preimage.js";
import type { PreimageBox } from "../fiber/preimage-box.js";
import type { UserRow } from "../users/service.js";
import type { WalletService } from "../wallet/service.js";

export type BountyRow = typeof bounties.$inferSelect;
type CreateBountyRequest = z.infer<typeof CreateBountyRequestSchema>;

/**
 * How long the hold invoice lives. It must outlive the whole game: the lock, the no-show window,
 * the longest game (MAX_GAME_MS, 2 hours) and a restart that resumes it. 3 hours stays under
 * the hub's 4-hour per-hop payment expiry.
 */
const INVOICE_EXPIRY_SECONDS = 3 * 60 * 60;

export interface BountyDeps {
  db: Db;
  config: Config;
  fiber: FiberDirectory;
  wallet: WalletService;
  box: PreimageBox;
  log: Pick<FastifyBaseLogger, "info" | "warn" | "error">;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class BountyService {
  constructor(private readonly deps: BountyDeps) {}

  // -------------------------------------------------------------------------------------------
  // Reading
  // -------------------------------------------------------------------------------------------

  private async views(where: SQL | undefined, limit = 50): Promise<Bounty[]> {
    const challenger = alias(users, "challenger");
    const opponent = alias(users, "opponent");
    const rows = await this.deps.db
      .select({ bounty: bounties, challenger, opponent, gameRoomId: games.id })
      .from(bounties)
      .innerJoin(challenger, eq(bounties.challengerId, challenger.id))
      .leftJoin(opponent, eq(bounties.opponentId, opponent.id))
      .leftJoin(games, eq(games.bountyId, bounties.id))
      .where(where)
      .orderBy(desc(bounties.createdAt))
      .limit(limit);
    return rows.map(({ bounty, challenger: c, opponent: o, gameRoomId }) => ({
      id: bounty.id,
      gameId: bounty.gameId,
      amount: bounty.amount.toString(),
      mode: bounty.mode,
      status: bounty.status,
      challenger: { id: c.id, displayName: c.displayName, address: c.address },
      opponent: o ? { id: o.id, displayName: o.displayName, address: o.address } : null,
      challengerSeat: bounty.challengerSeat as Seat,
      clock: { initialMs: bounty.clockInitialMs, incrementMs: bounty.clockIncrementMs },
      gameRoomId,
      createdAt: bounty.createdAt.toISOString(),
      updatedAt: bounty.updatedAt.toISOString(),
      expiresAt: bounty.expiresAt.toISOString(),
    }));
  }

  async get(id: string): Promise<Bounty> {
    const [view] = await this.views(eq(bounties.id, id), 1);
    if (!view) throw new AppError("not_found", "That bounty does not exist.");
    return view;
  }

  listOpen(): Promise<Bounty[]> {
    return this.views(and(eq(bounties.mode, "open"), eq(bounties.status, "posted")));
  }

  listMine(user: UserRow): Promise<Bounty[]> {
    return this.views(or(eq(bounties.challengerId, user.id), eq(bounties.opponentId, user.id)));
  }

  /**
   * The bounty's Fiber receipt. The preimage is only revealed once the hold invoice is finished
   * (settled or cancelled): before that it is the key to the locked funds.
   */
  async receipt(id: string): Promise<BountyReceipt> {
    const row = await this.row(id);
    const events = await this.deps.db
      .select()
      .from(payments)
      .where(eq(payments.bountyId, id))
      .orderBy(asc(payments.createdAt));
    const finished = row.status === "paid" || row.status === "released";
    return {
      bountyId: row.id,
      amount: row.amount.toString(),
      status: row.status,
      paymentHash: row.paymentHash,
      invoice: row.invoice,
      preimage: finished && row.preimageEnc ? this.deps.box.open(row.preimageEnc) : null,
      events: events.map((e) => ({
        kind: e.kind,
        fiberStatus: e.fiberStatus,
        at: e.createdAt.toISOString(),
      })),
    };
  }

  private async row(id: string): Promise<BountyRow> {
    const [row] = await this.deps.db.select().from(bounties).where(eq(bounties.id, id)).limit(1);
    if (!row) throw new AppError("not_found", "That bounty does not exist.");
    return row;
  }

  // -------------------------------------------------------------------------------------------
  // State changes
  // -------------------------------------------------------------------------------------------

  /** Applies a state-machine event if the bounty is still in `row.status`. */
  private async move(
    row: BountyRow,
    event: BountyEvent,
    set: Partial<typeof bounties.$inferInsert> = {},
  ): Promise<BountyRow> {
    const next = transitionBounty({ status: row.status, amount: row.amount.toString() }, event);
    const [moved] = await this.deps.db
      .update(bounties)
      .set({ ...set, status: next, updatedAt: new Date() })
      .where(and(eq(bounties.id, row.id), eq(bounties.status, row.status)))
      .returning();
    if (!moved) {
      throw new AppError(
        "bounty_unavailable",
        "This bounty changed a moment ago. Refresh and try again.",
      );
    }
    return moved;
  }

  private async audit(
    bountyId: string,
    kind: (typeof payments.$inferInsert)["kind"],
    status: string,
    detail?: object,
  ) {
    await this.deps.db
      .insert(payments)
      .values({ bountyId, kind, fiberStatus: status, detail: detail ?? null });
  }

  private async nodeOf(userId: string): Promise<FiberApi> {
    const [row] = await this.deps.db
      .select({ rpcUrl: walletNodes.rpcUrl })
      .from(users)
      .innerJoin(walletNodes, eq(users.walletNodeId, walletNodes.id))
      .where(eq(users.id, userId))
      .limit(1);
    if (!row) throw new AppError("wallet_unavailable", "That player has no game wallet yet.");
    return this.deps.fiber.node(row.rpcUrl);
  }

  async create(user: UserRow, request: CreateBountyRequest): Promise<Bounty> {
    if (!user.ageConfirmed) {
      throw new AppError("age_not_confirmed", "Please confirm you are 18 or over first.");
    }
    const amount = BigInt(request.amount);
    const clock = request.clock ?? GAMES[request.gameId].clock;
    const cap = bountyCapFor(user.createdAt);
    if (amount > cap) {
      throw new AppError(
        "bounty_too_large",
        `Your account can post bounties up to ${formatCkb(cap)} CKB for now. The limit grows as your account gets older.`,
      );
    }
    if (request.mode === "open") {
      const waiting = await this.deps.db
        .select({ id: bounties.id })
        .from(bounties)
        .where(
          and(
            eq(bounties.challengerId, user.id),
            eq(bounties.mode, "open"),
            eq(bounties.status, "posted"),
          ),
        )
        .limit(OPEN_BOUNTY_LIMIT);
      if (waiting.length >= OPEN_BOUNTY_LIMIT) {
        throw new AppError(
          "too_many_open_bounties",
          `You already have ${OPEN_BOUNTY_LIMIT} open bounties waiting. Cancel one or send a friend link instead.`,
        );
      }
    }
    if (amount > 0n) {
      const { available } = await this.deps.wallet.balances(user);
      if (available < amount) {
        throw new AppError(
          "insufficient_balance",
          `You have ${formatCkb(available)} CKB available. Claim test CKB or lower the bounty.`,
        );
      }
    }
    const [row] = await this.deps.db
      .insert(bounties)
      .values({
        gameId: request.gameId,
        amount,
        mode: request.mode,
        challengerId: user.id,
        challengerSeat: randomInt(2),
        clockInitialMs: clock.initialMs,
        clockIncrementMs: clock.incrementMs,
        expiresAt: new Date(Date.now() + BOUNTY_POSTED_TTL_MS),
      })
      .returning();
    return this.get(row!.id);
  }

  async cancel(user: UserRow, id: string): Promise<Bounty> {
    const row = await this.row(id);
    if (row.challengerId !== user.id)
      throw new AppError("forbidden", "Only the challenger can cancel.");
    if (row.status !== "posted") {
      throw new AppError("bounty_unavailable", "This bounty has already been accepted.");
    }
    await this.move(row, "cancel");
    return this.get(id);
  }

  /**
   * The opponent accepts. A paid bounty is locked on Fiber before this returns; if locking
   * fails, everything held is released and the bounty ends as `lock_failed`.
   */
  async accept(user: UserRow, id: string): Promise<Bounty> {
    if (!user.ageConfirmed) {
      throw new AppError("age_not_confirmed", "Please confirm you are 18 or over first.");
    }
    let row = await this.row(id);
    if (row.challengerId === user.id) {
      throw new AppError("forbidden", "You cannot accept your own bounty.");
    }
    if (row.status !== "posted" || row.expiresAt.getTime() < Date.now()) {
      throw new AppError("bounty_unavailable", "This bounty is no longer available.");
    }
    row = await this.move(row, "accept", { opponentId: user.id });
    // A paid bounty needs the opponent's own wallet to receive it. Assigned only now, after this
    // accept won (only one can), so racing throwaway accounts cannot each claim a node.
    if (!isFreePlay({ amount: row.amount.toString() })) {
      try {
        await this.deps.wallet.nodeFor(user);
      } catch (error) {
        // No wallet for them: put the bounty back up for someone else, untouched.
        await this.deps.db
          .update(bounties)
          .set({ status: "posted", opponentId: null, updatedAt: new Date() })
          .where(
            and(
              eq(bounties.id, row.id),
              eq(bounties.status, "accepted"),
              eq(bounties.opponentId, user.id),
            ),
          );
        throw error;
      }
    }

    if (!isFreePlay({ amount: row.amount.toString() })) row = await this.lock(row);
    await this.createGame(row);
    return this.get(id);
  }

  private async lock(accepted: BountyRow): Promise<BountyRow> {
    const { box, config, log } = this.deps;
    const hold = newHold();
    let row = await this.move(accepted, "start_lock", {
      paymentHash: hold.paymentHash,
      preimageEnc: box.seal(hold.preimage),
    });
    try {
      const [challengerNode, opponentNode] = await Promise.all([
        this.nodeOf(row.challengerId),
        this.nodeOf(row.opponentId!),
      ]);
      const invoice = await opponentNode.newHoldInvoice({
        amount: row.amount,
        paymentHash: hold.paymentHash,
        description: `BeatMe bounty: ${GAMES[row.gameId].name}`,
        expirySeconds: INVOICE_EXPIRY_SECONDS,
      });
      await this.audit(row.id, "invoice", "Open");
      await this.deps.db.update(bounties).set({ invoice }).where(eq(bounties.id, row.id));

      const sent = await challengerNode.sendPayment({ invoice });
      await this.audit(
        row.id,
        "send",
        sent.status,
        sent.failedError ? { error: sent.failedError } : undefined,
      );
      if (sent.status === "Failed") throw new Error(sent.failedError ?? "payment failed");

      const status = await this.waitForInvoice(
        opponentNode,
        hold.paymentHash,
        ["Received"],
        config.BOUNTY_LOCK_TIMEOUT_SECONDS * 1000,
      );
      await this.audit(row.id, "poll", status);
      if (status !== "Received") throw new Error(`invoice is ${status}, not Received`);

      row = await this.move(row, "lock_succeeded");
      await this.deps.db.insert(walletTxns).values({
        userId: row.challengerId,
        kind: "bounty_locked",
        amount: row.amount,
        status: "succeeded",
        bountyId: row.id,
      });
      return row;
    } catch (error) {
      log.warn({ err: error, bountyId: row.id }, "bounty lock failed, releasing");
      await this.abortLock(row);
      throw new AppError(
        "lock_failed",
        "We couldn't lock the bounty, so nothing was taken. Please try again.",
      );
    }
  }

  /** Cancels the hold invoice (returning anything already held) and marks the lock failed. */
  private async abortLock(row: BountyRow) {
    if (row.paymentHash && row.opponentId) {
      try {
        const opponentNode = await this.nodeOf(row.opponentId);
        const cancelled = await opponentNode.cancelInvoice(row.paymentHash);
        await this.audit(row.id, "cancel", cancelled);
      } catch (error) {
        // No invoice was created, or it already ended. Expiry is the backstop either way.
        await this.audit(row.id, "cancel", "error", { error: String(error) });
      }
    }
    const current = await this.row(row.id);
    if (current.status === "accepted" || current.status === "locking") {
      await this.move(current, "lock_failed");
    }
  }

  private async waitForInvoice(
    node: FiberApi,
    paymentHash: string,
    wanted: InvoiceStatus[],
    timeoutMs: number,
  ): Promise<InvoiceStatus> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const status = await node.getInvoiceStatus(paymentHash);
      if (wanted.includes(status) || status === "Cancelled" || status === "Expired") return status;
      if (Date.now() >= deadline) return status;
      await sleep(250);
    }
  }

  private async createGame(row: BountyRow) {
    const seed = randomBytes(16).toString("hex");
    const clock = row.clockInitialMs;
    await this.deps.db.insert(games).values({
      bountyId: row.id,
      gameId: row.gameId,
      seed,
      state: getGameModule(row.gameId).init(seed) as object,
      remainingMs: [clock, clock],
    });
  }

  // -------------------------------------------------------------------------------------------
  // Referee
  // -------------------------------------------------------------------------------------------

  /** Both players are in: the game is on. */
  async startGame(id: string): Promise<BountyRow> {
    const row = await this.move(await this.row(id), "start_game");
    await this.deps.db
      .update(games)
      .set({ status: "active", updatedAt: new Date() })
      .where(eq(games.bountyId, id));
    return row;
  }

  /**
   * Records the outcome and pays out: settle to the opponent if they won, release otherwise.
   * Safe to call again after a crash; it picks up where it stopped.
   */
  async finishGame(id: string, outcome: GameOutcome): Promise<BountyRow> {
    await this.deps.db
      .update(games)
      .set({ status: "finished", outcome, updatedAt: new Date() })
      .where(eq(games.bountyId, id));
    const row = await this.row(id);
    if (isFreePlay({ amount: row.amount.toString() })) {
      // A free game that never started (a no-show) simply stays unplayed.
      return row.status === "in_game" ? this.move(row, "finish") : row;
    }
    return payoutForOutcome(outcome, row.challengerSeat as Seat) === "settle"
      ? this.settle(row)
      : this.release(row);
  }

  /** Pays the held bounty to the opponent. Idempotent: checks Fiber before acting. */
  private async settle(row: BountyRow): Promise<BountyRow> {
    if (row.status === "paid") return row;
    const opponentNode = await this.nodeOf(row.opponentId!);
    const hash = row.paymentHash!;
    let status = await opponentNode.getInvoiceStatus(hash);
    if (status === "Received") {
      await opponentNode.settleInvoice(hash, this.deps.box.open(row.preimageEnc!));
      status = await this.waitForInvoice(opponentNode, hash, ["Paid"], 30_000);
    }
    await this.audit(row.id, "settle", status);
    if (status !== "Paid")
      throw new AppError("fiber_unavailable", `Payout is still pending (${status}).`);
    // The payee is paid at once; the payer's side completes a moment later (seen on testnet).
    await this.confirmPayerSide(row, "Success");

    const paid = await this.move(row, "settle");
    await this.deps.db.insert(walletTxns).values([
      {
        userId: row.challengerId,
        kind: "bounty_paid_out",
        amount: row.amount,
        status: "succeeded",
        bountyId: row.id,
      },
      {
        userId: row.opponentId!,
        kind: "bounty_won",
        amount: row.amount,
        status: "succeeded",
        bountyId: row.id,
      },
    ]);
    return paid;
  }

  /** Waits until the challenger's own payment shows the expected final status. */
  private async confirmPayerSide(row: BountyRow, expected: "Success" | "Failed") {
    const payment = await waitForPayment(await this.nodeOf(row.challengerId), row.paymentHash!);
    await this.audit(row.id, "poll", `payer ${payment.status}`);
    if (payment.status !== expected) {
      throw new AppError("fiber_unavailable", `The payment is still settling (${payment.status}).`);
    }
  }

  /** Returns the held bounty to the challenger. Idempotent: checks Fiber before acting. */
  async release(row: BountyRow): Promise<BountyRow> {
    if (row.status === "released") return row;
    const opponentNode = await this.nodeOf(row.opponentId!);
    const hash = row.paymentHash!;
    let status = await opponentNode.getInvoiceStatus(hash);
    if (status === "Received" || status === "Open") status = await opponentNode.cancelInvoice(hash);
    await this.audit(row.id, "cancel", status);
    if (status !== "Cancelled" && status !== "Expired") {
      throw new AppError("fiber_unavailable", `Release is still pending (${status}).`);
    }
    // cancel_invoice answers at once, but the held funds return to the challenger a moment
    // later (seen on testnet). "released" must mean the money is back.
    await this.confirmPayerSide(row, "Failed");
    const released = await this.move(row, "release");
    await this.deps.db.insert(walletTxns).values({
      userId: row.challengerId,
      kind: "bounty_released",
      amount: row.amount,
      status: "succeeded",
      bountyId: row.id,
    });
    return released;
  }

  // -------------------------------------------------------------------------------------------
  // Housekeeping
  // -------------------------------------------------------------------------------------------

  /** Cancels posted bounties nobody accepted in time. */
  async expireStale(now = new Date()): Promise<number> {
    const stale = await this.deps.db
      .select()
      .from(bounties)
      .where(and(eq(bounties.status, "posted"), lt(bounties.expiresAt, now)));
    for (const row of stale) await this.move(row, "cancel").catch(() => undefined);
    return stale.length;
  }

  /**
   * After a restart: a bounty caught mid-lock is released and marked lock_failed; a game that
   * ended but was not paid out is paid out. Games still in progress are left to the game server.
   */
  async recover(): Promise<{ released: number; paidOut: number }> {
    const { db, log } = this.deps;
    let released = 0;
    let paidOut = 0;
    const stuck = await db
      .select({ bounty: bounties, outcome: games.outcome })
      .from(bounties)
      .leftJoin(games, eq(games.bountyId, bounties.id))
      .where(
        inArray(bounties.status, [
          "accepted",
          "locking",
          "locked",
          "in_game",
        ] satisfies BountyStatus[]),
      );

    for (const { bounty, outcome } of stuck) {
      try {
        const free = isFreePlay({ amount: bounty.amount.toString() });
        if (!free && (bounty.status === "accepted" || bounty.status === "locking")) {
          await this.abortLock(bounty);
          released++;
        } else if (outcome) {
          await this.finishGame(bounty.id, outcome as GameOutcome);
          paidOut++;
        }
      } catch (error) {
        log.error(
          { err: error, bountyId: bounty.id },
          "bounty recovery failed; will retry next run",
        );
      }
    }
    released += await this.retryStuckLocks();
    return { released, paidOut };
  }

  /**
   * Pays out games that ended but whose payout failed (a node was briefly unreachable). Runs
   * every minute; only games finished over a minute ago, so it never races a live payout.
   */
  async retryPayouts(olderThan = new Date(Date.now() - 60_000)): Promise<number> {
    const { db, log } = this.deps;
    const unpaid = await db
      .select({ id: bounties.id, outcome: games.outcome })
      .from(bounties)
      .innerJoin(games, eq(games.bountyId, bounties.id))
      .where(
        and(
          inArray(bounties.status, ["locked", "in_game"] satisfies BountyStatus[]),
          eq(games.status, "finished"),
          lt(games.updatedAt, olderThan),
        ),
      );
    let done = 0;
    for (const { id, outcome } of unpaid) {
      if (!outcome) continue;
      try {
        await this.finishGame(id, outcome as GameOutcome);
        done++;
      } catch (error) {
        log.warn({ err: error, bountyId: id }, "payout retry failed; will try again");
      }
    }
    return done;
  }

  /**
   * A failed lock is marked lock_failed even if cancelling its hold invoice failed too, which
   * would leave the challenger's payment held until it expires. Cancels any such invoice that is
   * still open or held. Runs at startup and with the expiry sweep.
   */
  async retryStuckLocks(since = new Date(Date.now() - 24 * 60 * 60 * 1000)): Promise<number> {
    const { db, log } = this.deps;
    const failed = await db
      .select()
      .from(bounties)
      .where(and(eq(bounties.status, "lock_failed"), gt(bounties.updatedAt, since)));
    let cancelled = 0;
    for (const row of failed) {
      if (!row.paymentHash || !row.opponentId) continue;
      try {
        const node = await this.nodeOf(row.opponentId);
        const status = await node.getInvoiceStatus(row.paymentHash);
        if (status === "Received" || status === "Open") {
          await this.audit(row.id, "cancel", await node.cancelInvoice(row.paymentHash));
          cancelled++;
        }
      } catch (error) {
        log.warn({ err: error, bountyId: row.id }, "could not check a failed lock; will retry");
      }
    }
    return cancelled;
  }
}
