/**
 * The real-time game server. The server is the only authority: clients send moves, the game
 * module checks them, and each player receives only their own view of the state.
 *
 * - Clocks run on the server; reaching zero loses.
 * - A player away for `graceMs` forfeits (D8). A player who never shows up voids the game,
 *   which releases the bounty.
 * - When a game ends, the referee pays out and both players get `result` then `payment_update`.
 */
import { getGameModule } from "@beatme/games";
import {
  GAMES,
  MAX_GAME_MS,
  REPORTS_PER_DAY,
  otherSeat,
  type ClientMessage,
  type GameOutcome,
  type Seat,
} from "@beatme/shared";
import { and, count, eq, gt, inArray } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { FastifyBaseLogger } from "fastify";

import type { BountyService } from "../bounties/service.js";
import type { Db } from "../db/client.js";
import { bounties, games, reports, users } from "../db/schema.js";
import { AppError } from "../errors.js";
import { engineLikeTiming, type LoggedMove } from "./fair-play.js";
import { Room, type Connection } from "./room.js";

export interface GameServerOptions {
  /** How long a disconnected player has to come back. */
  graceMs: number;
  /** How long both players have to join before the game is void. */
  noShowMs: number;
  /** Longest a game may run before it ends as a draw (default MAX_GAME_MS). */
  maxGameMs?: number;
  now?: () => number;
}

export class GameServer {
  private readonly rooms = new Map<string, Room>();
  private readonly loading = new Map<string, Promise<Room>>();
  private readonly joined = new Map<Connection, Set<string>>();
  private readonly now: () => number;

  constructor(
    private readonly deps: {
      db: Db;
      bounties: BountyService;
      log: Pick<FastifyBaseLogger, "error" | "warn">;
    },
    private readonly options: GameServerOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  /** Loads a room from the database once; later calls share it. */
  async room(gameRowId: string): Promise<Room> {
    const existing = this.rooms.get(gameRowId);
    if (existing) return existing;
    let pending = this.loading.get(gameRowId);
    if (!pending) {
      pending = this.load(gameRowId).finally(() => this.loading.delete(gameRowId));
      this.loading.set(gameRowId, pending);
    }
    return pending;
  }

  private async load(gameRowId: string): Promise<Room> {
    const challenger = alias(users, "challenger");
    const opponent = alias(users, "opponent");
    const [row] = await this.deps.db
      .select({ game: games, bounty: bounties, challenger, opponent })
      .from(games)
      .innerJoin(bounties, eq(games.bountyId, bounties.id))
      .innerJoin(challenger, eq(bounties.challengerId, challenger.id))
      .innerJoin(opponent, eq(bounties.opponentId, opponent.id))
      .where(eq(games.id, gameRowId))
      .limit(1);
    if (!row) throw new AppError("not_found", "That game does not exist.");
    const { game, bounty } = row;
    const pub = (u: typeof users.$inferSelect) => ({
      id: u.id,
      displayName: u.displayName,
      address: u.address,
    });
    const seatOfChallenger = bounty.challengerSeat as Seat;
    const players =
      seatOfChallenger === 0
        ? [pub(row.challenger), pub(row.opponent)]
        : [pub(row.opponent), pub(row.challenger)];
    const room = new Room(
      {
        gameRowId,
        bountyId: bounty.id,
        module: getGameModule(game.gameId),
        state: game.state,
        moves: game.moves as unknown[],
        remainingMs: [game.remainingMs[0] ?? 0, game.remainingMs[1] ?? 0],
        incrementMs: GAMES[game.gameId].clock.incrementMs,
        players: players as [(typeof players)[0], (typeof players)[0]],
        status: game.status,
        outcome: (game.outcome as GameOutcome | null) ?? null,
      },
      this.now,
    );
    this.rooms.set(gameRowId, room);
    if (room.status === "waiting") {
      room.setTimer(
        "no-show",
        this.options.noShowMs,
        () => void room.enqueue(() => this.noShow(room)),
      );
    }
    if (room.status === "active") {
      this.scheduleClock(room);
      // The limit counts from the game's creation, so a restart does not give it a fresh hour.
      this.scheduleTimeLimit(room, game.createdAt.getTime());
    }
    return room;
  }

  async snapshot(gameRowId: string, viewerId: string) {
    const room = await this.room(gameRowId);
    const view = room.snapshot(viewerId);
    this.unloadIfDone(room); // a finished game loaded only to be looked at need not stay
    return view;
  }

  async handle(conn: Connection, message: ClientMessage): Promise<void> {
    const room = await this.room(message.gameId);
    await room.enqueue(async () => {
      if (message.type === "join") return this.join(room, conn);
      const seat = room.seatOf(conn.userId);
      if (seat === null) throw new AppError("forbidden", "Only the two players can do that.");
      switch (message.type) {
        case "move":
          return this.move(room, conn, seat, message.moveId, message.move);
        case "resign":
          if (room.status !== "active")
            throw new AppError("conflict", "The game is not in progress.");
          return this.end(room, { kind: "win", winner: otherSeat(seat), reason: "resign" });
        case "offer_draw":
          return this.offerDraw(room, seat);
        case "respond_draw":
          return this.respondDraw(room, seat, message.accept);
        case "report":
          return this.report(room, seat, conn);
      }
    });
  }

  private async join(room: Room, conn: Connection) {
    room.connections.add(conn);
    let joinedRooms = this.joined.get(conn);
    if (!joinedRooms) this.joined.set(conn, (joinedRooms = new Set()));
    joinedRooms.add(room.gameRowId);

    const seat = room.seatOf(conn.userId);
    if (seat !== null) {
      room.clearTimer(`away:${seat}`);
      this.tellOpponent(room, seat, { connected: true, forfeitAt: null });
    }
    if (room.status === "waiting" && room.isConnected(0) && room.isConnected(1)) {
      room.clearTimer("no-show");
      await this.deps.bounties.startGame(room.bountyId);
      room.start();
      this.scheduleClock(room);
      this.scheduleTimeLimit(room);
    }
    room.broadcastState();
  }

  private async move(room: Room, conn: Connection, seat: Seat, moveId: string, rawMove: unknown) {
    const played = room.move(seat, rawMove);
    if (!played.ok) {
      conn.send({ type: "move_rejected", gameId: room.gameRowId, moveId, reason: played.reason });
      return;
    }
    if (played.outcome) return this.end(room, played.outcome);
    await this.persist(room);
    this.scheduleClock(room);
    room.broadcastState();
  }

  private offerDraw(room: Room, seat: Seat) {
    if (room.status !== "active") throw new AppError("conflict", "The game is not in progress.");
    room.drawOfferBy = seat;
    room.broadcast({ type: "draw_offered", gameId: room.gameRowId, by: seat });
  }

  private async respondDraw(room: Room, seat: Seat, accept: boolean) {
    if (room.status !== "active" || room.drawOfferBy !== otherSeat(seat)) {
      throw new AppError("conflict", "There is no draw offer to answer.");
    }
    if (accept) return this.end(room, { kind: "draw", reason: "agreement" });
    room.drawOfferBy = null;
    room.broadcast({ type: "draw_declined", gameId: room.gameRowId, by: seat });
  }

  /**
   * A player reports their opponent for review. The game carries on and pays out on its real
   * result: if a report ended the game or released the bounty, a losing challenger could use it
   * to escape paying. Cheating found in review is dealt with afterwards; the automatic timing
   * check (`engineLikeTiming`) is what acts during the game. Limited per day against spam.
   */
  private async report(room: Room, seat: Seat, conn: Connection) {
    if (room.status !== "active") throw new AppError("conflict", "The game is not in progress.");
    const reporterId = room.players[seat].id;
    const [already] = await this.deps.db
      .select({ id: reports.id })
      .from(reports)
      .where(and(eq(reports.gameRowId, room.gameRowId), eq(reports.reporterId, reporterId)))
      .limit(1);
    if (already) {
      conn.send({ type: "report_received", gameId: room.gameRowId });
      return;
    }
    const [recent] = await this.deps.db
      .select({ n: count() })
      .from(reports)
      .where(
        and(
          eq(reports.reporterId, reporterId),
          gt(reports.createdAt, new Date(this.now() - 24 * 60 * 60 * 1000)),
        ),
      );
    if ((recent?.n ?? 0) >= REPORTS_PER_DAY) {
      throw new AppError(
        "too_many_reports",
        `You can report up to ${REPORTS_PER_DAY} games a day. Finish this one or resign.`,
      );
    }
    await this.deps.db.insert(reports).values({
      gameRowId: room.gameRowId,
      reporterId,
      reportedId: room.players[otherSeat(seat)].id,
    });
    conn.send({ type: "report_received", gameId: room.gameRowId });
  }

  /** A connection closed: if a player is now away, start their forfeit countdown. */
  disconnect(conn: Connection): void {
    for (const gameRowId of this.joined.get(conn) ?? []) {
      const room = this.rooms.get(gameRowId);
      if (!room) continue;
      void room.enqueue(() => {
        room.connections.delete(conn);
        this.unloadIfDone(room);
        const seat = room.seatOf(conn.userId);
        if (seat === null || room.isConnected(seat) || room.status !== "active") return;
        const forfeitAt = this.now() + this.options.graceMs;
        this.tellOpponent(room, seat, { connected: false, forfeitAt });
        room.setTimer(
          `away:${seat}`,
          this.options.graceMs,
          () =>
            void room.enqueue(async () => {
              if (room.status === "active" && !room.isConnected(seat)) {
                await this.end(room, { kind: "win", winner: otherSeat(seat), reason: "abandon" });
              }
            }),
        );
      });
    }
    this.joined.delete(conn);
  }

  private tellOpponent(
    room: Room,
    seat: Seat,
    status: { connected: boolean; forfeitAt: number | null },
  ) {
    const opponentId = room.players[otherSeat(seat)].id;
    for (const c of room.connections) {
      if (c.userId === opponentId) {
        c.send({ type: "opponent_connection", gameId: room.gameRowId, ...status });
      }
    }
  }

  /** Wakes up when the first running clock would reach zero. */
  private scheduleClock(room: Room) {
    const running = room.running();
    if (running.length === 0) return room.clearTimer("clock");
    const remaining = room.liveRemaining();
    const soonest = Math.min(...running.map((seat) => remaining[seat]));
    room.setTimer(
      "clock",
      soonest + 5,
      () =>
        void room.enqueue(() => {
          if (room.status !== "active") return;
          room.tickClocks();
          const flagged = room.running().find((seat) => room.remainingMs[seat] === 0);
          if (flagged === undefined) return this.scheduleClock(room);
          return this.end(room, { kind: "win", winner: otherSeat(flagged), reason: "timeout" });
        }),
    );
  }

  /** Ends a game that reaches MAX_GAME_MS as a draw, so its bounty is released in time. */
  private scheduleTimeLimit(room: Room, startedAt = this.now()) {
    const limit = this.options.maxGameMs ?? MAX_GAME_MS;
    room.setTimer(
      "time-limit",
      Math.max(0, startedAt + limit - this.now()),
      () =>
        void room.enqueue(() => {
          if (room.status !== "active") return;
          return this.end(room, { kind: "draw", reason: "rules", detail: "time limit reached" });
        }),
    );
  }

  private noShow(room: Room) {
    if (room.status !== "waiting") return;
    return this.end(room, { kind: "void", reason: "no_show" });
  }

  private async persist(room: Room) {
    await this.deps.db
      .update(games)
      .set({
        state: room.state,
        moves: room.moves,
        remainingMs: room.remainingMs,
        // Saved with the final state, so an unloaded room never comes back as still active.
        status: room.status,
        outcome: room.outcome,
        updatedAt: new Date(),
      })
      .where(eq(games.id, room.gameRowId));
  }

  /** Ends the game, tells both players, then pays out. */
  private async end(room: Room, result: GameOutcome) {
    let outcome = result;
    // Fair play: a chess win with engine-like timing is void, so the bounty is released.
    if (
      outcome.kind === "win" &&
      room.module.id === "chess" &&
      engineLikeTiming(room.moves as LoggedMove[], outcome.winner)
    ) {
      this.deps.log.warn(
        { gameRowId: room.gameRowId, winner: outcome.winner },
        "chess win flagged for engine-like move timing",
      );
      outcome = { kind: "void", reason: "flagged" };
    }
    if (room.status === "active") room.tickClocks();
    room.outcome = outcome;
    room.status = "finished";
    room.clearTimers();
    await this.persist(room);
    room.broadcast({ type: "result", gameId: room.gameRowId, outcome });
    room.broadcastState();
    try {
      const bounty = await this.deps.bounties.finishGame(room.bountyId, outcome);
      room.broadcast({
        type: "payment_update",
        bountyId: room.bountyId,
        status: bounty.status,
        amount: bounty.amount.toString(),
      });
    } catch (error) {
      // The outcome is saved; the payout retry (every minute) completes it.
      this.deps.log.error({ err: error, bountyId: room.bountyId }, "payout after game failed");
    }
    this.unloadIfDone(room);
  }

  /** A finished room nobody is watching is dropped from memory (it is saved in the database). */
  private unloadIfDone(room: Room) {
    if (room.status === "finished" && room.connections.size === 0) {
      room.clearTimers();
      this.rooms.delete(room.gameRowId);
    }
  }

  /**
   * After a restart: loads every game still waiting or in progress, so its no-show, clock and
   * time-limit timers run again even if nobody reconnects, and every bounty gets resolved.
   */
  async resume(): Promise<number> {
    const open = await this.deps.db
      .select({ id: games.id })
      .from(games)
      .where(inArray(games.status, ["waiting", "active"]));
    for (const { id } of open) await this.room(id);
    return open.length;
  }

  /** Stops every timer (server shutdown). */
  close(): void {
    for (const room of this.rooms.values()) room.clearTimers();
  }
}
