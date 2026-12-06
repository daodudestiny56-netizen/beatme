/**
 * One live game. The room holds the authoritative state, clocks and connections; every message
 * runs through `enqueue`, so a room handles one thing at a time.
 */
import { playMove, type AnyGameModule } from "@beatme/engine";
import type {
  GameOutcome,
  GamePlayer,
  GameSnapshot,
  PublicUser,
  Seat,
  ServerMessage,
} from "@beatme/shared";

export interface Connection {
  userId: string;
  send(message: ServerMessage): void;
}

export interface RoomInit {
  gameRowId: string;
  bountyId: string;
  module: AnyGameModule;
  state: unknown;
  moves: unknown[];
  remainingMs: [number, number];
  incrementMs: number;
  /** Seat 0 and seat 1 players. */
  players: [PublicUser, PublicUser];
  status: GameSnapshot["status"];
  outcome: GameOutcome | null;
}

export class Room {
  readonly gameRowId: string;
  readonly bountyId: string;
  readonly module: AnyGameModule;
  readonly players: [PublicUser, PublicUser];
  readonly incrementMs: number;
  state: unknown;
  moves: unknown[];
  remainingMs: [number, number];
  status: GameSnapshot["status"];
  outcome: GameOutcome | null;
  drawOfferBy: Seat | null = null;
  /** When the running clocks last started counting (epoch ms). */
  private clockStartedAt = 0;
  readonly connections = new Set<Connection>();
  readonly timers = new Map<string, NodeJS.Timeout>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    init: RoomInit,
    private readonly now: () => number,
  ) {
    this.gameRowId = init.gameRowId;
    this.bountyId = init.bountyId;
    this.module = init.module;
    this.players = init.players;
    this.incrementMs = init.incrementMs;
    this.state = init.state;
    this.moves = init.moves;
    this.remainingMs = init.remainingMs;
    this.status = init.status;
    this.outcome = init.outcome;
    this.clockStartedAt = now();
  }

  /** Runs `task` after everything already queued for this room. */
  enqueue<T>(task: () => Promise<T> | T): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  seatOf(userId: string): Seat | null {
    if (this.players[0].id === userId) return 0;
    if (this.players[1].id === userId) return 1;
    return null;
  }

  isConnected(seat: Seat): boolean {
    const id = this.players[seat].id;
    return [...this.connections].some((c) => c.userId === id);
  }

  /** Seats whose clocks run now. */
  running(): Seat[] {
    return this.status === "active" ? this.module.toMove(this.state) : [];
  }

  /** Charges elapsed time to the running clocks and restarts the count. */
  tickClocks(): void {
    const now = this.now();
    const elapsed = now - this.clockStartedAt;
    for (const seat of this.running()) {
      this.remainingMs[seat] = Math.max(0, this.remainingMs[seat] - elapsed);
    }
    this.clockStartedAt = now;
  }

  /** Remaining time as of now, without changing the stored clocks. */
  liveRemaining(): [number, number] {
    const elapsed = this.now() - this.clockStartedAt;
    const live: [number, number] = [...this.remainingMs];
    for (const seat of this.running()) live[seat] = Math.max(0, live[seat] - elapsed);
    return live;
  }

  start(): void {
    this.status = "active";
    this.clockStartedAt = this.now();
  }

  /**
   * Applies a move from `seat`. Returns the rules result, or the reason it was refused.
   * Clocks are charged first; a player out of time cannot move.
   */
  move(
    seat: Seat,
    rawMove: unknown,
  ): { ok: true; outcome: GameOutcome | null } | { ok: false; reason: string } {
    if (this.status !== "active") return { ok: false, reason: "The game has not started" };
    this.tickClocks();
    if (this.remainingMs[seat] === 0) return { ok: false, reason: "Your time is up" };

    const played = playMove(this.module, this.state, rawMove, seat);
    if (!played.ok) return played;
    this.state = played.state;
    // Keep the parsed move, not the raw message: no client-supplied extras in the database.
    this.moves.push({ seat, move: played.move as unknown, at: this.now() });
    this.remainingMs[seat] += this.incrementMs;
    this.drawOfferBy = null;

    const result = this.module.result(this.state);
    if (result.status === "win") {
      return {
        ok: true,
        outcome: {
          kind: "win",
          winner: result.winner,
          reason: "rules",
          ...(result.detail ? { detail: result.detail } : {}),
        },
      };
    }
    if (result.status === "draw") {
      return {
        ok: true,
        outcome: {
          kind: "draw",
          reason: "rules",
          ...(result.detail ? { detail: result.detail } : {}),
        },
      };
    }
    return { ok: true, outcome: null };
  }

  snapshot(viewerId: string | null): GameSnapshot {
    const yourSeat = viewerId === null ? null : this.seatOf(viewerId);
    const toMove = this.outcome ? [] : this.module.toMove(this.state);
    const players = ([0, 1] as const).map((seat): GamePlayer => ({
      seat,
      user: this.players[seat],
      connected: this.isConnected(seat),
    })) as [GamePlayer, GamePlayer];
    return {
      id: this.gameRowId,
      bountyId: this.bountyId,
      gameId: this.module.id,
      status: this.status,
      players,
      yourSeat,
      turn: this.status === "active" && toMove.length === 1 ? toMove[0]! : null,
      view: this.module.view(this.state, yourSeat),
      moveCount: this.moves.length,
      clock: { remainingMs: this.liveRemaining(), running: this.running(), serverTime: this.now() },
      drawOfferBy: this.drawOfferBy,
      outcome: this.outcome,
    };
  }

  /** Sends each connection its own view: never the opponent's secrets. */
  broadcastState(): void {
    for (const connection of this.connections) {
      connection.send({ type: "state", game: this.snapshot(connection.userId) });
    }
  }

  broadcast(message: ServerMessage): void {
    for (const connection of this.connections) connection.send(message);
  }

  setTimer(name: string, ms: number, fn: () => void): void {
    this.clearTimer(name);
    const timer = setTimeout(fn, Math.max(0, ms));
    timer.unref();
    this.timers.set(name, timer);
  }

  clearTimer(name: string): void {
    const timer = this.timers.get(name);
    if (timer) clearTimeout(timer);
    this.timers.delete(name);
  }

  clearTimers(): void {
    for (const name of [...this.timers.keys()]) this.clearTimer(name);
  }
}
