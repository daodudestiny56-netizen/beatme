import type { AddressInfo } from "node:net";

import {
  REPORTS_PER_DAY,
  SHANNONS_PER_CKB,
  type ApiResponse,
  type Bounty,
  type GameSnapshot,
  type Seat,
  type ServerMessage,
} from "@beatme/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import WebSocket from "ws";

import { buildApp } from "../app.js";
import { SESSION_COOKIE } from "../auth/sessions.js";
import type { Database } from "../db/client.js";
import { games, reports } from "../db/schema.js";
import { testConfig } from "../testing/config.js";
import { createTestDatabase } from "../testing/db.js";
import { FakeFiberNetwork } from "../testing/fake-fiber.js";
import { signedInUser } from "../testing/users.js";

const CKB = SHANNONS_PER_CKB;
const GRACE_MS = 300;
const NO_SHOW_MS = 400;

let database: Database;
let fiber: FakeFiberNetwork;
let app: FastifyInstance;
let port: number;
const sockets: WebSocket[] = [];

beforeAll(async () => {
  database = await createTestDatabase();
});

beforeEach(async () => {
  fiber = new FakeFiberNetwork();
  app = await buildApp({
    config: testConfig(),
    db: database.db,
    fiber,
    onchain: null,
    gameOptions: { graceMs: GRACE_MS, noShowMs: NO_SHOW_MS },
  });
  await app.listen({ host: "127.0.0.1", port: 0 });
  port = (app.server.address() as AddressInfo).port;
});

afterEach(async () => {
  for (const s of sockets.splice(0)) s.terminate();
  await app.close();
});

afterAll(() => database.close());

let count = 0;
async function player(ckb: bigint) {
  const name = `g${++count}`;
  fiber.addNode(name, `http://fake-${name}`, ckb * CKB);
  return {
    ...(await signedInUser(database.db, { walletRpcUrl: `http://fake-${name}` })),
    node: name,
  };
}
type Player = Awaited<ReturnType<typeof player>>;

/** A WebSocket client that records every message and can wait for one. */
async function connect(who: Player) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`, {
    headers: { cookie: `${SESSION_COOKIE}=${who.cookies[SESSION_COOKIE]}` },
  });
  sockets.push(socket);
  const inbox: ServerMessage[] = [];
  const waiters: { match: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }[] =
    [];
  socket.on("message", (raw: Buffer) => {
    const message = JSON.parse(raw.toString()) as ServerMessage;
    inbox.push(message);
    for (const w of waiters.splice(0)) {
      if (w.match(message)) w.resolve(message);
      else waiters.push(w);
    }
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", () => resolve());
    socket.once("error", reject);
  });
  const next = <T extends ServerMessage["type"]>(
    type: T,
    where: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true,
  ) =>
    new Promise<Extract<ServerMessage, { type: T }>>((resolve, reject) => {
      const match = (m: ServerMessage) =>
        m.type === type && where(m as Extract<ServerMessage, { type: T }>);
      const seen = inbox.find(match);
      if (seen) return resolve(seen as Extract<ServerMessage, { type: T }>);
      const timer = setTimeout(() => reject(new Error(`no ${type} message within 3 s`)), 3_000);
      waiters.push({
        match,
        resolve: (m) => (clearTimeout(timer), resolve(m as Extract<ServerMessage, { type: T }>)),
      });
    });
  return {
    socket,
    inbox,
    next,
    send: (message: object) => socket.send(JSON.stringify(message)),
    /** Clears the inbox so `next` only sees new messages. */
    reset: () => inbox.splice(0),
  };
}
type Client = Awaited<ReturnType<typeof connect>>;

async function bountyGame(gameId = "chess", amountCkb = 10n) {
  const challenger = await player(200n);
  const opponent = await player(50n);
  const created = await app.inject({
    method: "POST",
    url: "/bounties",
    cookies: challenger.cookies,
    payload: { gameId, amount: (amountCkb * CKB).toString(), mode: "friend" },
  });
  const posted = created.json<ApiResponse<"createBounty">>().bounty;
  const accepted = await app.inject({
    method: "POST",
    url: `/bounties/${posted.id}/accept`,
    cookies: opponent.cookies,
  });
  const bounty = accepted.json<ApiResponse<"acceptBounty">>().bounty;
  return { challenger, opponent, bounty, gameId: bounty.gameRoomId! };
}

/** Both players connected and joined; returns clients by seat. */
async function seated(bounty: Bounty, challenger: Player, opponent: Player, gameId: string) {
  const c = await connect(challenger);
  const o = await connect(opponent);
  c.send({ type: "join", gameId });
  o.send({ type: "join", gameId });
  await c.next("state", (m) => m.game.status === "active");
  await o.next("state", (m) => m.game.status === "active");
  const bySeat: [Client, Client] = bounty.challengerSeat === 0 ? [c, o] : [o, c];
  const opponentSeat: Seat = bounty.challengerSeat === 0 ? 1 : 0;
  return { bySeat, opponentSeat };
}

let moveId = 0;
const chessMove = (uci: string) => ({ from: uci.slice(0, 2), to: uci.slice(2, 4) });
async function play(bySeat: [Client, Client], gameId: string, line: string[]) {
  for (const [i, uci] of line.entries()) {
    const client = bySeat[i % 2]!;
    client.send({ type: "move", gameId, moveId: `m${++moveId}`, move: chessMove(uci) });
    await client.next("state", (m) => m.game.moveCount === i + 1);
  }
}
const FOOLS_MATE = ["f2f3", "e7e5", "g2g4", "d8h4"]; // black (seat 1) wins
const SCHOLARS_MATE = ["e2e4", "e7e5", "f1c4", "b8c6", "d1h5", "g8f6", "h5f7"]; // white (seat 0) wins

describe("game server", () => {
  it("plays a full chess game over WebSocket and the bounty settles to the winner", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    await play(bySeat, gameId, opponentSeat === 1 ? FOOLS_MATE : SCHOLARS_MATE);

    for (const client of bySeat) {
      expect((await client.next("result")).outcome).toEqual({
        kind: "win",
        winner: opponentSeat,
        reason: "rules",
        detail: "checkmate",
      });
      expect(await client.next("payment_update")).toMatchObject({
        status: "paid",
        amount: (10n * CKB).toString(),
      });
    }
    expect(fiber.balance(opponent.node).local).toBe(60n * CKB);
    expect(fiber.balance(challenger.node)).toEqual({
      local: 190n * CKB,
      offered: 0n,
      received: 0n,
    });
    const [row] = await database.db.select().from(games).where(eq(games.id, gameId));
    expect(row).toMatchObject({ status: "finished", outcome: { winner: opponentSeat } });
    // Only the parsed move is stored: nothing a client adds to a move reaches the database.
    expect(Object.keys((row!.moves as { move: object }[])[0]!.move).sort()).toEqual(["from", "to"]);
    expect(row?.moves).toHaveLength(opponentSeat === 1 ? 4 : 7);
  });

  it("sends each player their own seat and the shared board", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    const [white, black] = await Promise.all(
      bySeat.map((c) => c.next("state", (m) => m.game.status === "active")),
    );
    expect(white?.game.yourSeat).toBe(0);
    expect(black?.game.yourSeat).toBe(1);
    expect(white?.game.turn).toBe(0);
    expect(white?.game.clock.running).toEqual([0]);
  });

  it("rejects illegal and out-of-turn moves without changing the game", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    bySeat[1].send({ type: "move", gameId, moveId: "early", move: chessMove("e7e5") });
    expect(await bySeat[1].next("move_rejected")).toMatchObject({
      moveId: "early",
      reason: "It is not your turn",
    });
    bySeat[0].send({ type: "move", gameId, moveId: "bad", move: chessMove("e2e5") });
    expect(await bySeat[0].next("move_rejected")).toMatchObject({
      moveId: "bad",
      reason: "That move is not allowed",
    });
    expect(
      (
        await app.inject({ method: "GET", url: `/games/${gameId}`, cookies: challenger.cookies })
      ).json<ApiResponse<"getGame">>().game.moveCount,
    ).toBe(0);
  });

  it("ends on resignation: the challenger resigns and the opponent is paid", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    bySeat[bounty.challengerSeat].send({ type: "resign", gameId });
    const result = await bySeat[opponentSeat].next("result");
    expect(result.outcome).toEqual({ kind: "win", winner: opponentSeat, reason: "resign" });
    expect(await bySeat[opponentSeat].next("payment_update")).toMatchObject({ status: "paid" });
  });

  it("agrees a draw and releases the bounty", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    bySeat[0].send({ type: "offer_draw", gameId });
    expect(await bySeat[1].next("draw_offered")).toMatchObject({ by: 0 });
    bySeat[1].send({ type: "respond_draw", gameId, accept: true });
    expect((await bySeat[0].next("result")).outcome).toEqual({ kind: "draw", reason: "agreement" });
    expect(await bySeat[0].next("payment_update")).toMatchObject({ status: "released" });
    expect(fiber.balance(challenger.node).local).toBe(200n * CKB);
  });

  it("forfeits a player who stays away past the grace period", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    const challengerSeat = bounty.challengerSeat;
    bySeat[challengerSeat].socket.close();
    const away = await bySeat[opponentSeat].next("opponent_connection");
    expect(away).toMatchObject({ connected: false });
    expect(away.forfeitAt).toBeGreaterThan(Date.now() - 50);
    const result = await bySeat[opponentSeat].next("result");
    expect(result.outcome).toEqual({ kind: "win", winner: opponentSeat, reason: "abandon" });
    expect(await bySeat[opponentSeat].next("payment_update")).toMatchObject({ status: "paid" });
  });

  it("cancels the forfeit when the player comes back in time", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    bySeat[bounty.challengerSeat].socket.close();
    await bySeat[opponentSeat].next("opponent_connection", (m) => !m.connected);
    const back = await connect(challenger);
    back.send({ type: "join", gameId });
    expect(
      await bySeat[opponentSeat].next("opponent_connection", (m) => m.connected),
    ).toMatchObject({ forfeitAt: null });
    await new Promise((resolve) => setTimeout(resolve, GRACE_MS + 150));
    expect(bySeat[opponentSeat].inbox.some((m) => m.type === "result")).toBe(false);
  });

  it("ends a game on time: the player whose clock runs out loses", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    await database.db
      .update(games)
      .set({ remainingMs: [200, 300_000] })
      .where(eq(games.id, gameId));
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    const result = await bySeat[1].next("result");
    expect(result.outcome).toEqual({ kind: "win", winner: 1, reason: "timeout" });
  });

  it("voids a game nobody finishes joining and releases the bounty", async () => {
    const { challenger, bounty, gameId } = await bountyGame();
    const alone = await connect(challenger);
    alone.send({ type: "join", gameId });
    expect((await alone.next("result")).outcome).toEqual({ kind: "void", reason: "no_show" });
    expect(await alone.next("payment_update")).toMatchObject({ status: "released" });
    expect(fiber.balance(challenger.node).local).toBe(200n * CKB);
    expect(bounty.status).toBe("locked");
  });

  it("never shows a player the opponent's Battleship fleet", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame("battleship", 0n);
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    const ships = (row: number) =>
      Array.from({ length: 5 }, (_, i) => ({ row: (row + i * 2) % 10, col: 0, horizontal: true }));
    bySeat[0].send({
      type: "move",
      gameId,
      moveId: "p0",
      move: { type: "place", ships: ships(0) },
    });
    bySeat[1].send({
      type: "move",
      gameId,
      moveId: "p1",
      move: { type: "place", ships: ships(1) },
    });
    const view = (m: { game: GameSnapshot }) =>
      m.game.view as { phase: string; yourFleet: number[][] | null };
    const zero = await bySeat[0].next("state", (m) => view(m).phase === "firing");
    const one = await bySeat[1].next("state", (m) => view(m).phase === "firing");
    expect(view(zero).yourFleet?.[0]).toEqual([0, 1, 2, 3, 4]);
    expect(view(one).yourFleet?.[0]).toEqual([10, 11, 12, 13, 14]);
    expect(JSON.stringify(view(zero))).not.toContain("[10,11,12,13,14]");
  });

  it("refuses a WebSocket without a session", async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    sockets.push(socket);
    socket.on("error", () => undefined); // the refused upgrade also emits an error
    const status = await new Promise<number | undefined>((resolve) => {
      socket.once("unexpected-response", (_req, res) => resolve(res.statusCode));
      socket.once("open", () => resolve(undefined));
    });
    expect(status).toBe(401);
  });

  it("answers bad messages with an error and keeps the connection", async () => {
    const { challenger } = await bountyGame();
    const client = await connect(challenger);
    client.socket.send("not json");
    expect(await client.next("error")).toMatchObject({ code: "validation" });
    client.send({ type: "teleport" });
    expect(
      await client.next("error", (m) => m.message === "That message is not valid."),
    ).toBeDefined();
    expect(client.socket.readyState).toBe(WebSocket.OPEN);
  });
});

describe("restarts", () => {
  it("resumes open games after a restart so their timers still resolve the bounty", async () => {
    const { challenger, bounty } = await bountyGame();
    // Nobody ever connects. A fresh server (as after a restart) must still void the no-show.
    await app.close();
    app = await buildApp({
      config: testConfig(),
      db: database.db,
      fiber,
      onchain: null,
      gameOptions: { graceMs: GRACE_MS, noShowMs: NO_SHOW_MS },
    });
    await app.ready();
    expect(await app.games.resume()).toBeGreaterThanOrEqual(1);
    await new Promise((r) => setTimeout(r, NO_SHOW_MS + 400));
    expect((await app.bounties.get(bounty.id)).status).toBe("released");
    expect(fiber.balance(challenger.node).local).toBe(200n * CKB);
  });
});

describe("socket limits", () => {
  it("closes a connection that floods the server with messages", async () => {
    const { challenger, gameId } = await bountyGame();
    const client = await connect(challenger);
    const closed = new Promise<number>((resolve) => client.socket.once("close", resolve));
    for (let i = 0; i < 100; i++) client.send({ type: "join", gameId });
    expect(await closed).toBe(1008);
  });
});

describe("time limit", () => {
  it("ends a game that runs past the time limit as a draw and releases the bounty", async () => {
    await app.close();
    app = await buildApp({
      config: testConfig(),
      db: database.db,
      fiber,
      onchain: null,
      gameOptions: { graceMs: GRACE_MS, noShowMs: NO_SHOW_MS, maxGameMs: 500 },
    });
    await app.listen({ port: 0, host: "127.0.0.1" });
    port = (app.server.address() as AddressInfo).port;
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    expect((await bySeat[0].next("result")).outcome).toEqual({
      kind: "draw",
      reason: "rules",
      detail: "time limit reached",
    });
    expect(await bySeat[0].next("payment_update")).toMatchObject({ status: "released" });
    expect(fiber.balance(challenger.node).local).toBe(200n * CKB);
  });
});

describe("fair play", () => {
  it("records a report for review, but the game carries on and pays out on its result", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    const reporter = bySeat[bounty.challengerSeat];
    reporter.send({ type: "report", gameId });
    await reporter.next("report_received");
    reporter.send({ type: "report", gameId }); // a second report of the same game is not stored twice
    reporter.reset();
    await reporter.next("report_received");
    const stored = await database.db.select().from(reports).where(eq(reports.gameRowId, gameId));
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      reporterId: challenger.user.id,
      reportedId: opponent.user.id,
    });

    // Reporting is not a way out: the challenger then loses and the opponent is still paid.
    reporter.send({ type: "resign", gameId });
    expect((await bySeat[opponentSeat].next("result")).outcome).toMatchObject({ kind: "win" });
    expect(await bySeat[opponentSeat].next("payment_update")).toMatchObject({ status: "paid" });
    expect(fiber.balance(opponent.node).local).toBe(60n * CKB);
  });

  it("allows only a few reports a day", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    // Earlier today the challenger already reported two other games.
    for (let i = 0; i < REPORTS_PER_DAY; i++) {
      const other = await bountyGame();
      await database.db.insert(reports).values({
        gameRowId: other.gameId,
        reporterId: challenger.user.id,
        reportedId: opponent.user.id,
      });
    }
    const { bySeat } = await seated(bounty, challenger, opponent, gameId);
    const reporter = bySeat[bounty.challengerSeat];
    reporter.send({ type: "report", gameId });
    expect(await reporter.next("error")).toMatchObject({ code: "too_many_reports" });
    const game = await app.inject({
      method: "GET",
      url: `/games/${gameId}`,
      cookies: challenger.cookies,
    });
    expect(game.json<ApiResponse<"getGame">>().game.status).toBe("active");
  });

  it("voids a chess win whose move times look like an engine, releasing the bounty", async () => {
    const { challenger, opponent, bounty, gameId } = await bountyGame();
    const { bySeat, opponentSeat } = await seated(bounty, challenger, opponent, gameId);
    // The opponent "thought" for exactly 4 s on each of 30 moves; the challenger varied.
    const room = await app.games.room(gameId);
    let at = Date.now() - 600_000;
    room.moves = Array.from({ length: 60 }, (_, i) => {
      const seat = i % 2 === 0 ? 0 : 1;
      at += seat === opponentSeat ? 4_000 : 2_000 + (i % 7) * 1_500;
      return { seat, move: null, at };
    });
    bySeat[bounty.challengerSeat].send({ type: "resign", gameId });
    expect((await bySeat[0].next("result")).outcome).toEqual({ kind: "void", reason: "flagged" });
    expect(await bySeat[0].next("payment_update")).toMatchObject({ status: "released" });
    expect(fiber.balance(opponent.node).local).toBe(50n * CKB);
  });
});
