import { challengeEvent, fromHex, gameEvent, sha256Hex, type GameEvent } from "@beatme/p2p";
import type { Event, EventTemplate } from "nostr-tools/core";
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools/pure";
import { describe, expect, it } from "vitest";

import { handle } from "./handler.js";

const env = { REFEREE_SECRET: "42".repeat(32) };
const T0 = 1_800_000_000;

function player() {
  const sk = generateSecretKey();
  return { sk, pk: getPublicKey(sk) };
}
type Player = ReturnType<typeof player>;
// JSON round trip: what really reaches the referee over HTTP.
const sign = (who: Player, t: EventTemplate, at: number): Event =>
  JSON.parse(JSON.stringify(finalizeEvent({ ...t, created_at: at }, who.sk))) as Event;

/** A paid chess game, Kunle white (challenger), Ama black (opponent, owns the hold invoice). */
function game() {
  const kunle = player();
  const ama = player();
  const challenge = sign(
    kunle,
    challengeEvent(
      {
        game: "chess",
        clock: { initialMs: 60_000, incrementMs: 0 },
        amount: "1000000000",
        challengerSeat: 0,
        referee: "https://r.example",
        name: "Kunle",
      },
      ama.pk,
    ),
    T0,
  );
  const ev = (who: Player, body: GameEvent, at: number) =>
    sign(who, gameEvent(challenge.id, body), at);
  const events = [
    ev(ama, { type: "accept", name: "Ama" }, T0 + 1),
    ev(ama, { type: "locked" }, T0 + 5),
  ];
  let tip = challenge.id;
  let ply = 0;
  const move = (who: Player, from: string, to: string, at: number) => {
    const e = ev(who, { type: "move", ply: ply++, prev: tip, move: { from, to } }, at);
    tip = e.id;
    events.push(e);
  };
  return { kunle, ama, challenge, events, ev, move };
}

const get = (path: string) => handle(new Request(`http://r${path}`), env);
const claim = (body: unknown, nowMs?: number) =>
  handle(
    new Request("http://r/claim", { method: "POST", body: JSON.stringify(body) }),
    env,
    nowMs ?? (T0 + 30) * 1000,
  );

describe("referee", () => {
  it("answers health checks and CORS preflights", async () => {
    expect(await (await get("/health")).json()).toEqual({ ok: true });
    const pre = await handle(new Request("http://r/claim", { method: "OPTIONS" }), env);
    expect(pre.status).toBe(204);
    expect(pre.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("gives a stable payment hash per game, and refuses junk ids", async () => {
    const id = "ab".repeat(32);
    const a = (await (await get(`/hash/${id}`)).json()) as { paymentHash: string };
    expect(a.paymentHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(((await (await get(`/hash/${id}`)).json()) as { paymentHash: string }).paymentHash).toBe(
      a.paymentHash,
    );
    expect((await get("/hash/nope")).status).toBe(400);
  });

  it("reveals the preimage for the opponent's checkmate, and it unlocks the invoice's hash", async () => {
    const g = game();
    g.move(g.kunle, "f2", "f3", T0 + 6);
    g.move(g.ama, "e7", "e5", T0 + 7);
    g.move(g.kunle, "g2", "g4", T0 + 8);
    g.move(g.ama, "d8", "h4", T0 + 9);
    const res = await claim({ challenge: g.challenge, events: g.events });
    expect(res.status).toBe(200);
    const { preimage, outcome } = (await res.json()) as { preimage: string; outcome: unknown };
    expect(outcome).toEqual({ kind: "win", winner: 1, reason: "rules", detail: "checkmate" });
    const { paymentHash } = (await (await get(`/hash/${g.challenge.id}`)).json()) as {
      paymentHash: string;
    };
    expect(await sha256Hex(fromHex(preimage))).toBe(paymentHash);
  });

  it("keeps the preimage when the challenger wins, the game is unfinished, or a move is forged", async () => {
    const g = game();
    g.move(g.kunle, "e2", "e4", T0 + 6);
    expect((await claim({ challenge: g.challenge, events: g.events })).status).toBe(409);

    g.events.push(g.ev(g.ama, { type: "resign" }, T0 + 8));
    const lost = await claim({ challenge: g.challenge, events: g.events });
    expect(lost.status).toBe(409);
    expect(await lost.json()).not.toHaveProperty("preimage");

    const h = game();
    const forged = h.ev(h.ama, { type: "resign" }, T0 + 8);
    forged.pubkey = h.kunle.pk; // claims Kunle resigned, but Ama signed it
    expect((await claim({ challenge: h.challenge, events: [...h.events, forged] })).status).toBe(
      409,
    );
  });

  it("pays the opponent when the challenger runs out of time", async () => {
    const g = game();
    expect(
      (await claim({ challenge: g.challenge, events: g.events }, (T0 + 64) * 1000)).status,
    ).toBe(409);
    expect(
      (await claim({ challenge: g.challenge, events: g.events }, (T0 + 66) * 1000)).status,
    ).toBe(200);
  });

  it("refuses malformed claims", async () => {
    expect((await claim({ nope: true })).status).toBe(400);
    const bad = await handle(new Request("http://r/claim", { method: "POST", body: "{" }), env);
    expect(bad.status).toBe(400);
  });
});
