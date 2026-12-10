import { createHash } from "node:crypto";

import { SHANNONS_PER_CKB, type ApiResponse, type Bounty, type GameOutcome } from "@beatme/shared";
import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { buildApp } from "../app.js";
import type { Database } from "../db/client.js";
import { bounties, games, payments, users, walletTxns } from "../db/schema.js";
import { testConfig } from "../testing/config.js";
import { createTestDatabase } from "../testing/db.js";
import { FakeFiberNetwork } from "../testing/fake-fiber.js";
import { signedInUser } from "../testing/users.js";

const CKB = SHANNONS_PER_CKB;
const config = testConfig({ BOUNTY_LOCK_TIMEOUT_SECONDS: "5" });

let database: Database;
let fiber: FakeFiberNetwork;
let app: FastifyInstance;

beforeAll(async () => {
  database = await createTestDatabase();
});

beforeEach(async () => {
  await app?.close();
  fiber = new FakeFiberNetwork();
  app = await buildApp({ config, db: database.db, fiber, onchain: null });
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await database.close();
});

let count = 0;
async function player(ckb: bigint) {
  const name = `p${++count}`;
  fiber.addNode(name, `http://fake-${name}`, ckb * CKB);
  return {
    ...(await signedInUser(database.db, { walletRpcUrl: `http://fake-${name}` })),
    node: name,
  };
}

type Player = Awaited<ReturnType<typeof player>>;

async function post(path: string, who: Player, payload?: Record<string, unknown>) {
  return app.inject({
    method: "POST",
    url: path,
    cookies: who.cookies,
    ...(payload ? { payload } : {}),
  });
}

async function postBounty(who: Player, amountCkb: bigint, gameId = "chess", mode = "friend") {
  const res = await post("/bounties", who, { gameId, amount: (amountCkb * CKB).toString(), mode });
  expect(res.statusCode).toBe(200);
  return res.json<ApiResponse<"createBounty">>().bounty;
}

async function accept(bounty: Bounty, who: Player) {
  return post(`/bounties/${bounty.id}/accept`, who);
}

/** Posts a 10 CKB bounty and has the opponent accept it: the bounty is locked. */
async function lockedBounty() {
  const challenger = await player(200n);
  const opponent = await player(50n);
  const bounty = await postBounty(challenger, 10n);
  const res = await accept(bounty, opponent);
  expect(res.statusCode).toBe(200);
  return { challenger, opponent, bounty: res.json<ApiResponse<"acceptBounty">>().bounty };
}

const winFor = (seat: 0 | 1): GameOutcome => ({ kind: "win", winner: seat, reason: "rules" });

describe("creating bounties", () => {
  it("posts a bounty with a random seat and a 24-hour expiry", async () => {
    const challenger = await player(200n);
    const bounty = await postBounty(challenger, 10n);
    expect(bounty).toMatchObject({
      status: "posted",
      amount: (10n * CKB).toString(),
      opponent: null,
    });
    expect([0, 1]).toContain(bounty.challengerSeat);
    const hours = (Date.parse(bounty.expiresAt) - Date.parse(bounty.createdAt)) / 3_600_000;
    expect(hours).toBeCloseTo(24, 1);
  });

  it("uses the game's standard clock unless the challenger picks one", async () => {
    const challenger = await player(200n);
    expect((await postBounty(challenger, 10n)).clock).toEqual({
      initialMs: 300_000,
      incrementMs: 3_000,
    });
    const res = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (10n * CKB).toString(),
      mode: "friend",
      clock: { initialMs: 600_000, incrementMs: 5_000 },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json<ApiResponse<"createBounty">>().bounty.clock).toEqual({
      initialMs: 600_000,
      incrementMs: 5_000,
    });
  });

  it("refuses a clock outside 30 seconds to 30 minutes, or over 30 seconds a move", async () => {
    const challenger = await player(200n);
    for (const clock of [
      { initialMs: 10_000, incrementMs: 0 },
      { initialMs: 31 * 60_000, incrementMs: 0 },
      { initialMs: 300_000, incrementMs: 31_000 },
      { initialMs: 300_000, incrementMs: -1 },
    ]) {
      const res = await post("/bounties", challenger, {
        gameId: "chess",
        amount: (10n * CKB).toString(),
        mode: "friend",
        clock,
      });
      expect(res.statusCode).toBe(400);
    }
  });

  it("refuses a bounty bigger than the challenger's balance", async () => {
    const challenger = await player(5n);
    const res = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (10n * CKB).toString(),
      mode: "open",
    });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: "insufficient_balance" } });
  });

  it("refuses a bounty before the 18+ confirmation", async () => {
    const challenger = await player(200n);
    await database.db
      .update(users)
      .set({ ageConfirmed: false })
      .where(eq(users.id, challenger.user.id));
    const res = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (10n * CKB).toString(),
      mode: "open",
    });
    expect(res.json()).toMatchObject({ error: { code: "age_not_confirmed" } });
  });

  it("refuses a bounty on Ludo but allows free play", async () => {
    const challenger = await player(200n);
    const paid = await post("/bounties", challenger, {
      gameId: "ludo",
      amount: (10n * CKB).toString(),
      mode: "open",
    });
    expect(paid.statusCode).toBe(400);
    expect((await postBounty(challenger, 0n, "ludo")).status).toBe("posted");
  });

  it("lists open bounties but not friend bounties", async () => {
    const challenger = await player(200n);
    const open = await postBounty(challenger, 10n, "chess", "open");
    const friend = await postBounty(challenger, 10n, "chess", "friend");
    const ids = (await app.inject({ method: "GET", url: "/bounties/open" }))
      .json<ApiResponse<"openBounties">>()
      .bounties.map((b) => b.id);
    expect(ids).toContain(open.id);
    expect(ids).not.toContain(friend.id);
  });

  it("caps bounties by account age: 50 CKB on day one, 200 after a day", async () => {
    const challenger = await player(500n);
    const tooBig = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (51n * CKB).toString(),
      mode: "friend",
    });
    expect(tooBig.statusCode).toBe(403);
    expect(tooBig.json()).toMatchObject({ error: { code: "bounty_too_large" } });
    expect((await postBounty(challenger, 50n)).status).toBe("posted");

    await database.db
      .update(users)
      .set({ createdAt: new Date(Date.now() - 2 * 24 * 3_600_000) })
      .where(eq(users.id, challenger.user.id));
    expect((await postBounty(challenger, 150n)).status).toBe("posted");
    const me = await app.inject({ method: "GET", url: "/me", cookies: challenger.cookies });
    expect(me.json<ApiResponse<"me">>().me.bountyCap).toBe((200n * CKB).toString());
  });

  it("allows at most 3 open bounties waiting at once, but any number of friend links", async () => {
    const challenger = await player(200n);
    for (let i = 0; i < 3; i++) await postBounty(challenger, 1n, "chess", "open");
    const fourth = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (1n * CKB).toString(),
      mode: "open",
    });
    expect(fourth.statusCode).toBe(409);
    expect(fourth.json()).toMatchObject({ error: { code: "too_many_open_bounties" } });
    expect((await postBounty(challenger, 1n, "chess", "friend")).status).toBe("posted");
  });

  it("lets only the challenger cancel, and only before acceptance", async () => {
    const challenger = await player(200n);
    const stranger = await player(0n);
    const bounty = await postBounty(challenger, 10n);
    expect((await post(`/bounties/${bounty.id}/cancel`, stranger)).statusCode).toBe(403);
    const res = await post(`/bounties/${bounty.id}/cancel`, challenger);
    expect(res.json<ApiResponse<"cancelBounty">>().bounty.status).toBe("cancelled");
  });
});

describe("accepting and locking", () => {
  it("locks the bounty in a hold invoice: the challenger's 10 CKB is held, not paid", async () => {
    const { challenger, opponent, bounty } = await lockedBounty();
    expect(bounty).toMatchObject({ status: "locked", opponent: { id: opponent.user.id } });
    expect(bounty.gameRoomId).not.toBeNull();
    expect(fiber.balance(challenger.node)).toEqual({
      local: 190n * CKB,
      offered: 10n * CKB,
      received: 0n,
    });
    expect(fiber.balance(opponent.node)).toEqual({
      local: 50n * CKB,
      offered: 0n,
      received: 10n * CKB,
    });
  });

  it("keeps the preimage encrypted and audits every Fiber step", async () => {
    const { bounty } = await lockedBounty();
    const [row] = await database.db.select().from(bounties).where(eq(bounties.id, bounty.id));
    expect(row?.preimageEnc).toMatch(/^v1:/);
    expect(row?.paymentHash).toMatch(/^0x[0-9a-f]{64}$/);
    const steps = await database.db.select().from(payments).where(eq(payments.bountyId, bounty.id));
    expect(steps.map((s) => `${s.kind}:${s.fiberStatus}`)).toEqual([
      "invoice:Open",
      "send:Inflight",
      "poll:Received",
    ]);
  });

  it("creates the game room from the game's module and clock", async () => {
    const { bounty } = await lockedBounty();
    const [game] = await database.db.select().from(games).where(eq(games.bountyId, bounty.id));
    expect(game).toMatchObject({
      gameId: "chess",
      status: "waiting",
      remainingMs: [300_000, 300_000],
    });
  });

  it("starts both clocks at the challenger's chosen time", async () => {
    const challenger = await player(200n);
    const opponent = await player(50n);
    const res = await post("/bounties", challenger, {
      gameId: "chess",
      amount: (10n * CKB).toString(),
      mode: "friend",
      clock: { initialMs: 60_000, incrementMs: 1_000 },
    });
    const bounty = res.json<ApiResponse<"createBounty">>().bounty;
    expect((await accept(bounty, opponent)).statusCode).toBe(200);
    const [game] = await database.db.select().from(games).where(eq(games.bountyId, bounty.id));
    expect(game?.remainingMs).toEqual([60_000, 60_000]);
  });

  it("refuses to let the challenger accept their own bounty", async () => {
    const challenger = await player(200n);
    const bounty = await postBounty(challenger, 10n);
    expect((await accept(bounty, challenger)).statusCode).toBe(403);
  });

  it("puts the bounty back up if the opponent cannot get a wallet", async () => {
    const challenger = await player(200n);
    const bounty = await postBounty(challenger, 10n);
    // Every node in this database is taken: the newcomer cannot get one.
    const { cookies } = await signedInUser(database.db);
    const res = await app.inject({ method: "POST", url: `/bounties/${bounty.id}/accept`, cookies });
    expect(res.statusCode).toBe(503);
    expect((await app.bounties.get(bounty.id)).status).toBe("posted");
  });

  it("lets only one of two racing opponents accept", async () => {
    const challenger = await player(200n);
    const [a, b] = [await player(0n), await player(0n)];
    const bounty = await postBounty(challenger, 10n);
    const results = await Promise.all([accept(bounty, a), accept(bounty, b)]);
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409]);
    expect(fiber.balance(challenger.node).offered).toBe(10n * CKB);
  });

  it("fails the lock cleanly when the challenger can no longer pay: nothing moves", async () => {
    const challenger = await player(200n);
    const opponent = await player(0n);
    const bounty = await postBounty(challenger, 10n);
    // The challenger spends their balance before anyone accepts.
    await fiber.node(`http://fake-${challenger.node}`).sendPayment({
      invoice: (
        await fiber.hub.newInvoice({ amount: 195n * CKB, description: "spend", expirySeconds: 60 })
      ).invoice,
    });
    const res = await accept(bounty, opponent);
    expect(res.statusCode).toBe(502);
    expect(res.json()).toMatchObject({ error: { code: "lock_failed" } });
    expect((await app.bounties.get(bounty.id)).status).toBe("lock_failed");
    expect(fiber.balance(challenger.node)).toEqual({ local: 5n * CKB, offered: 0n, received: 0n });
  });

  it("releases a held payment if the lock is interrupted after paying", async () => {
    const challenger = await player(200n);
    const opponent = await player(0n);
    const bounty = await postBounty(challenger, 10n);
    // The status check fails, as if the opponent's node vanished right after the payment was held.
    fiber.failNext(opponent.node, "get_invoice");
    const res = await accept(bounty, opponent);
    expect(res.statusCode).toBe(502);
    expect(fiber.balance(challenger.node)).toEqual({
      local: 200n * CKB,
      offered: 0n,
      received: 0n,
    });
  });

  it("starts free play straight away with no Fiber payment", async () => {
    const challenger = await player(0n);
    const opponent = await player(0n);
    const bounty = await postBounty(challenger, 0n, "connect-four");
    const res = await accept(bounty, opponent);
    expect(res.json<ApiResponse<"acceptBounty">>().bounty).toMatchObject({ status: "accepted" });
    const started = await app.bounties.startGame(bounty.id);
    expect(started.status).toBe("in_game");
    expect((await app.bounties.finishGame(bounty.id, winFor(0))).status).toBe("finished");
  });
});

describe("the referee", () => {
  it("pays the opponent when they win", async () => {
    const { challenger, opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    const opponentSeat = bounty.challengerSeat === 0 ? 1 : 0;
    const done = await app.bounties.finishGame(bounty.id, winFor(opponentSeat));
    expect(done.status).toBe("paid");
    expect(fiber.balance(challenger.node)).toEqual({
      local: 190n * CKB,
      offered: 0n,
      received: 0n,
    });
    expect(fiber.balance(opponent.node)).toEqual({ local: 60n * CKB, offered: 0n, received: 0n });
    const history = await database.db
      .select()
      .from(walletTxns)
      .where(eq(walletTxns.bountyId, bounty.id));
    expect(history.map((t) => t.kind).sort()).toEqual([
      "bounty_locked",
      "bounty_paid_out",
      "bounty_won",
    ]);
  });

  it.each([
    ["the challenger wins", "challenger"],
    ["the game is drawn", "draw"],
    ["the game is void", "void"],
  ])("releases the bounty when %s", async (_, kind) => {
    const { challenger, opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    const outcome: GameOutcome =
      kind === "challenger"
        ? winFor(bounty.challengerSeat)
        : kind === "draw"
          ? { kind: "draw", reason: "agreement" }
          : { kind: "void", reason: "flagged" };
    expect((await app.bounties.finishGame(bounty.id, outcome)).status).toBe("released");
    expect(fiber.balance(challenger.node)).toEqual({
      local: 200n * CKB,
      offered: 0n,
      received: 0n,
    });
    expect(fiber.balance(opponent.node).local).toBe(50n * CKB);
  });

  it("pays out only once if finish is called twice", async () => {
    const { opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    const outcome = winFor(bounty.challengerSeat === 0 ? 1 : 0);
    await app.bounties.finishGame(bounty.id, outcome);
    await app.bounties.finishGame(bounty.id, outcome);
    expect(fiber.balance(opponent.node).local).toBe(60n * CKB);
  });
});

describe("the Fiber receipt", () => {
  const receipt = async (id: string) => {
    const res = await app.inject({ method: "GET", url: `/bounties/${id}/receipt` });
    expect(res.statusCode).toBe(200);
    return res.json<ApiResponse<"bountyReceipt">>().receipt;
  };

  it("keeps the preimage secret while the bounty is locked", async () => {
    const { bounty } = await lockedBounty();
    const locked = await receipt(bounty.id);
    expect(locked.paymentHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(locked.invoice).toBeTruthy();
    expect(locked.preimage).toBeNull();
    expect(locked.events.map((e) => `${e.kind} ${e.fiberStatus}`)).toEqual([
      "invoice Open",
      "send Inflight",
      "poll Received",
    ]);
  });

  it.each([
    ["the opponent wins: settled", "opponent", "settle Paid"],
    ["the challenger wins: cancelled", "challenger", "cancel Cancelled"],
  ])("reveals a preimage that hashes to the payment hash when %s", async (_, winner, step) => {
    const { bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    const seat = winner === "challenger" ? bounty.challengerSeat : bounty.challengerSeat ? 0 : 1;
    await app.bounties.finishGame(bounty.id, winFor(seat));
    const done = await receipt(bounty.id);
    const hash = createHash("sha256")
      .update(Buffer.from(done.preimage!.slice(2), "hex"))
      .digest("hex");
    expect(`0x${hash}`).toBe(done.paymentHash);
    expect(done.events.map((e) => `${e.kind} ${e.fiberStatus}`)).toContain(step);
  });
});

describe("recovery after a restart", () => {
  it("releases a bounty caught in the middle of locking", async () => {
    const { challenger, bounty } = await lockedBounty();
    // Rewind to "locking", as if the server died before recording the lock.
    await database.db.update(bounties).set({ status: "locking" }).where(eq(bounties.id, bounty.id));
    expect(await app.bounties.recover()).toEqual({ released: 1, paidOut: 0 });
    expect((await app.bounties.get(bounty.id)).status).toBe("lock_failed");
    expect(fiber.balance(challenger.node)).toEqual({
      local: 200n * CKB,
      offered: 0n,
      received: 0n,
    });
  });

  it("retries a payout that failed after the game ended", async () => {
    const { opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    fiber.failNext(opponent.node, "get_invoice"); // the opponent's node is briefly down
    const winner = bounty.challengerSeat === 0 ? 1 : 0;
    await expect(app.bounties.finishGame(bounty.id, winFor(winner))).rejects.toThrow();
    expect(await app.bounties.retryPayouts(new Date(Date.now() + 1_000))).toBe(1);
    expect((await app.bounties.get(bounty.id)).status).toBe("paid");
    expect(fiber.balance(opponent.node).local).toBe(60n * CKB);
  });

  it("still returns held funds when cancelling a failed lock fails the first time", async () => {
    const { challenger, opponent, bounty } = await lockedBounty();
    await database.db.update(bounties).set({ status: "locking" }).where(eq(bounties.id, bounty.id));
    fiber.failNext(opponent.node, "cancel_invoice"); // the opponent's node is briefly down
    await app.bounties.recover();
    expect((await app.bounties.get(bounty.id)).status).toBe("lock_failed");
    // The retry pass cancelled the invoice that was still held.
    expect(fiber.balance(challenger.node)).toEqual({
      local: 200n * CKB,
      offered: 0n,
      received: 0n,
    });
  });

  it("finishes a payout that was interrupted", async () => {
    const { opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    fiber.failNext(opponent.node, "settle_invoice");
    const outcome = winFor(bounty.challengerSeat === 0 ? 1 : 0);
    await expect(app.bounties.finishGame(bounty.id, outcome)).rejects.toThrow();
    expect((await app.bounties.get(bounty.id)).status).toBe("in_game");

    expect(await app.bounties.recover()).toMatchObject({ paidOut: 1 });
    expect((await app.bounties.get(bounty.id)).status).toBe("paid");
    expect(fiber.balance(opponent.node).local).toBe(60n * CKB);
  });

  it("expires posted bounties nobody accepted", async () => {
    const challenger = await player(200n);
    const bounty = await postBounty(challenger, 10n);
    expect(
      await app.bounties.expireStale(new Date(Date.now() + 25 * 3_600_000)),
    ).toBeGreaterThanOrEqual(1);
    expect((await app.bounties.get(bounty.id)).status).toBe("cancelled");
  });
});

describe("the player's profile", () => {
  const stats = async (who: Player) =>
    (await app.inject({ method: "GET", url: "/me/stats", cookies: who.cookies })).json<
      ApiResponse<"myStats">
    >().stats;

  it("counts wins, losses and draws, and what the winner was paid", async () => {
    const { challenger, opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    await app.bounties.finishGame(bounty.id, winFor(bounty.challengerSeat === 0 ? 1 : 0));

    expect(await stats(opponent)).toEqual({
      played: 1,
      won: 1,
      lost: 0,
      drawn: 0,
      earned: (10n * CKB).toString(),
    });
    expect(await stats(challenger)).toEqual({
      played: 1,
      won: 0,
      lost: 1,
      drawn: 0,
      earned: "0",
    });
  });

  it("leaves void games out of the record", async () => {
    const { opponent, bounty } = await lockedBounty();
    await app.bounties.startGame(bounty.id);
    await app.bounties.finishGame(bounty.id, { kind: "void", reason: "no_show" });
    expect((await stats(opponent)).played).toBe(0);
  });

  it("renames the player, accepting tone marks and refusing junk", async () => {
    const who = await player(10n);
    const rename = (displayName: string) => post("/me/profile", who, { displayName });

    const ok = await rename("  Adéṣọlá O'Brien ");
    expect(ok.statusCode).toBe(200);
    expect(ok.json<ApiResponse<"updateProfile">>().me.displayName).toBe("Adéṣọlá O'Brien");

    for (const bad of ["a", "x".repeat(25), "<script>", " -dash first"]) {
      expect((await rename(bad)).statusCode).toBe(400);
    }
  });
});
