import type { Event, EventTemplate } from "nostr-tools/core";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { describe, expect, it } from "vitest";

import { challengeEvent, gameEvent } from "./build.js";
import type { GameEvent } from "./events.js";
import { decodeGeohash, encodeGeohash, nearbyCells } from "./geohash.js";
import { fromHex, refereePaymentHash, refereePreimage, sha256Hex } from "./referee.js";
import { liveClocks, opponentWon, replayGame } from "./replay.js";

const T0 = 1_800_000_000;

function player() {
  const sk = generateSecretKey();
  return { sk, pk: getPublicKey(sk) };
}
type Player = ReturnType<typeof player>;

const sign = (who: Player, template: EventTemplate, at: number): Event =>
  finalizeEvent({ ...template, created_at: at }, who.sk);

/** Kunle challenges Ama to chess: Kunle is white (seat 0), Ama black. */
function setup(amount = "0", clock = { initialMs: 60_000, incrementMs: 0 }) {
  const kunle = player();
  const ama = player();
  const challenge = sign(
    kunle,
    challengeEvent(
      {
        game: "chess",
        clock,
        amount,
        challengerSeat: 0,
        referee: "https://referee.example",
        name: "Kunle",
      },
      ama.pk,
    ),
    T0,
  );
  const id = challenge.id;
  const ev = (who: Player, body: GameEvent, at: number) => sign(who, gameEvent(id, body), at);
  const events: Event[] = [ev(ama, { type: "accept", name: "Ama" }, T0 + 1)];
  let tip = id;
  let ply = 0;
  /** Appends a move signed by `who`, chained to the last one. */
  const move = (who: Player, from: string, to: string, at: number) => {
    const event = ev(who, { type: "move", ply: ply++, prev: tip, move: { from, to } }, at);
    tip = event.id;
    events.push(event);
    return event;
  };
  return { kunle, ama, challenge, events, ev, move };
}

describe("replaying a phone-mode game", () => {
  it("plays chess to checkmate from signed moves, and the referee would pay the opponent", () => {
    const g = setup();
    g.move(g.kunle, "f2", "f3", T0 + 5);
    g.move(g.ama, "e7", "e5", T0 + 8);
    g.move(g.kunle, "g2", "g4", T0 + 10);
    g.move(g.ama, "d8", "h4", T0 + 12);
    const r = replayGame(g.challenge, g.events)!;
    expect(r.status).toBe("finished");
    expect(r.moves).toHaveLength(4);
    expect(r.outcome).toEqual({ kind: "win", winner: 1, reason: "rules", detail: "checkmate" });
    expect(opponentWon(r)).toBe(true);
  });

  it("is the same whatever order the events arrive in, with duplicates", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e4", T0 + 5);
    g.move(g.ama, "e7", "e5", T0 + 8);
    const shuffled = [...g.events].reverse().concat(g.events);
    expect(replayGame(g.challenge, shuffled)!.moves).toHaveLength(2);
  });

  it("ignores a move signed by someone else, out of turn, or not chained to the last move", () => {
    const g = setup();
    const first = g.move(g.kunle, "e2", "e4", T0 + 5);
    const stranger = player();
    g.events.push(
      g.ev(
        stranger,
        { type: "move", ply: 1, prev: first.id, move: { from: "e7", to: "e5" } },
        T0 + 6,
      ),
    );
    g.events.push(
      g.ev(
        g.kunle,
        { type: "move", ply: 1, prev: first.id, move: { from: "d2", to: "d4" } },
        T0 + 6,
      ),
    );
    g.events.push(
      g.ev(
        g.ama,
        { type: "move", ply: 1, prev: g.challenge.id, move: { from: "e7", to: "e5" } },
        T0 + 6,
      ),
    );
    const r = replayGame(g.challenge, g.events)!;
    expect(r.moves.map((m) => m.id)).toEqual([first.id]);
    expect(r.toMove).toEqual([1]);
  });

  it("rejects an event whose content was changed after signing", () => {
    const g = setup();
    const first = g.move(g.kunle, "e2", "e4", T0 + 5);
    const forged = { ...first, content: first.content.replace("e4", "e3") };
    expect(replayGame(g.challenge, [g.events[0]!, forged])!.moves).toHaveLength(0);
  });

  it("ignores an illegal move", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e5", T0 + 5);
    expect(replayGame(g.challenge, g.events)!.moves).toHaveLength(0);
  });

  it("waits for the lock before a paid game starts", () => {
    const g = setup("1000000000");
    expect(replayGame(g.challenge, g.events)!.status).toBe("locking");
    g.events.push(g.ev(g.ama, { type: "locked" }, T0 + 20));
    const r = replayGame(g.challenge, g.events)!;
    expect(r.status).toBe("active");
    expect(r.startedAt).toBe(T0 + 20);
  });

  it("only the opponent can accept or lock", () => {
    const g = setup("1000000000");
    const fakeAccept = g.ev(g.kunle, { type: "accept", name: "Me" }, T0 + 1);
    expect(replayGame(g.challenge, [fakeAccept])!.status).toBe("pending");
    g.events.push(g.ev(g.kunle, { type: "locked" }, T0 + 20));
    expect(replayGame(g.challenge, g.events)!.status).toBe("locking");
  });

  it("ends the game when a player resigns", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e4", T0 + 5);
    g.events.push(g.ev(g.kunle, { type: "resign" }, T0 + 9));
    const r = replayGame(g.challenge, g.events)!;
    expect(r.outcome).toEqual({ kind: "win", winner: 1, reason: "resign" });
    expect(opponentWon(r)).toBe(true);
  });

  it("draws when one player accepts the other's offer, and the referee pays nobody", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e4", T0 + 5);
    const offer = g.ev(g.ama, { type: "draw_offer", ply: 1 }, T0 + 6);
    g.events.push(offer);
    expect(replayGame(g.challenge, g.events)!.drawOffer).toEqual({ seat: 1, id: offer.id });
    g.events.push(g.ev(g.kunle, { type: "draw_accept", offer: offer.id }, T0 + 7));
    const r = replayGame(g.challenge, g.events)!;
    expect(r.outcome).toEqual({ kind: "draw", reason: "agreement" });
    expect(opponentWon(r)).toBe(false);
  });

  it("can't accept your own draw offer", () => {
    const g = setup();
    const offer = g.ev(g.ama, { type: "draw_offer", ply: 0 }, T0 + 6);
    g.events.push(offer, g.ev(g.ama, { type: "draw_accept", offer: offer.id }, T0 + 7));
    expect(replayGame(g.challenge, g.events)!.outcome).toBeNull();
  });

  it("runs the clocks from the signed times, with the increment", () => {
    const g = setup("0", { initialMs: 60_000, incrementMs: 2_000 });
    g.move(g.kunle, "e2", "e4", T0 + 11); // 10 s after the accept
    const r = replayGame(g.challenge, g.events)!;
    expect(r.remainingMs).toEqual([52_000, 60_000]);
    expect(liveClocks(r, (T0 + 16) * 1000)).toEqual([52_000, 55_000]);
  });

  it("decides a timeout for a player who stops moving", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e4", T0 + 5);
    expect(replayGame(g.challenge, g.events, T0 + 64)!.outcome).toBeNull();
    const r = replayGame(g.challenge, g.events, T0 + 66)!;
    expect(r.outcome).toEqual({ kind: "win", winner: 0, reason: "timeout" });
    expect(opponentWon(r)).toBe(false);
  });

  it("a move made after the flag fell loses on time", () => {
    const g = setup();
    g.move(g.kunle, "e2", "e4", T0 + 5);
    g.move(g.ama, "e7", "e5", T0 + 90);
    const r = replayGame(g.challenge, g.events)!;
    expect(r.moves).toHaveLength(1);
    expect(r.outcome).toEqual({ kind: "win", winner: 0, reason: "timeout" });
  });

  it("refuses a challenge for a game phones can't referee, or a bounty over the cap", () => {
    const kunle = player();
    const ama = player();
    const make = (game: string, amount: string) =>
      sign(
        kunle,
        {
          kind: 7420,
          created_at: 0,
          tags: [["p", ama.pk]],
          content: JSON.stringify({
            type: "challenge",
            v: 1,
            game,
            clock: { initialMs: 60_000, incrementMs: 0 },
            amount,
            challengerSeat: 0,
            referee: "https://r.example",
            name: "K",
          }),
        },
        T0,
      );
    expect(replayGame(make("battleship", "0"), [])).toBeNull();
    expect(replayGame(make("chess", "10000000001"), [])).toBeNull();
    expect(replayGame(make("chess", "10000000000"), [])).not.toBeNull();
  });
});

describe("the referee's secret", () => {
  it("gives each game its own preimage, and the hash is sha256 of it", async () => {
    const secret = fromHex("11".repeat(32));
    const a = await refereePreimage(secret, "a".repeat(64));
    const b = await refereePreimage(secret, "b".repeat(64));
    expect(a).toMatch(/^0x[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    expect(await refereePreimage(secret, "a".repeat(64))).toBe(a);
    expect(await refereePaymentHash(secret, "a".repeat(64))).toBe(await sha256Hex(fromHex(a)));
  });
});

describe("geohash", () => {
  it("matches the reference encoding", () => {
    expect(encodeGeohash(57.64911, 10.40744, 11)).toBe("u4pruydqqvj");
    const { lat, lon } = decodeGeohash("u4pruydqqvj");
    expect(lat).toBeCloseTo(57.64911, 4);
    expect(lon).toBeCloseTo(10.40744, 4);
  });

  it("finds a ~5 km cell and its 8 neighbours (Lagos)", () => {
    const cell = encodeGeohash(6.5244, 3.3792);
    expect(cell).toHaveLength(5);
    const cells = nearbyCells(cell);
    expect(cells).toHaveLength(9);
    expect(cells).toContain(cell);
  });
});
