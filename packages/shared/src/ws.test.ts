import { describe, expect, it } from "vitest";

import { ClientMessageSchema, ServerMessageSchema } from "./ws.js";

describe("ClientMessageSchema", () => {
  it.each([
    { type: "join", gameId: "g1" },
    { type: "move", gameId: "g1", moveId: "m1", move: { from: "e2", to: "e4" } },
    { type: "resign", gameId: "g1" },
    { type: "offer_draw", gameId: "g1" },
    { type: "respond_draw", gameId: "g1", accept: false },
  ])("accepts $type", (message) => {
    expect(ClientMessageSchema.safeParse(message).success).toBe(true);
  });

  it.each([
    ["an unknown type", { type: "settle", gameId: "g1" }],
    ["a move without an id", { type: "move", gameId: "g1", move: {} }],
    ["a missing game id", { type: "resign" }],
  ])("rejects %s", (_, message) => {
    expect(ClientMessageSchema.safeParse(message).success).toBe(false);
  });
});

describe("ServerMessageSchema", () => {
  it("accepts a payment update", () => {
    const message = {
      type: "payment_update",
      bountyId: "b1",
      status: "paid",
      amount: "1000000000",
    };
    expect(ServerMessageSchema.safeParse(message).success).toBe(true);
  });

  it("accepts a result", () => {
    const message = {
      type: "result",
      gameId: "g1",
      outcome: { kind: "win", winner: 1, reason: "rules", detail: "checkmate" },
    };
    expect(ServerMessageSchema.safeParse(message).success).toBe(true);
  });

  it("rejects a win without a winner", () => {
    const message = { type: "result", gameId: "g1", outcome: { kind: "win", reason: "rules" } };
    expect(ServerMessageSchema.safeParse(message).success).toBe(false);
  });
});
