import { playMove } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import { describe, expect, it } from "vitest";

import { ROUND_LIMIT, rockPaperScissors as rps, type RpsChoice, type RpsState } from "./index.js";

testGameModule(rps, {
  malformedMoves: ["lizard", "Rock", 0, null, { choice: "rock" }],
  playouts: 200,
});

/** Plays whole rounds: each pair is [seat 0's choice, seat 1's choice]. */
function rounds(pairs: [RpsChoice, RpsChoice][], start = rps.init("")): RpsState {
  return pairs.reduce((state, [a, b]) => rps.apply(rps.apply(state, a, 0), b, 1), start);
}

describe("Rock-Paper-Scissors rules", () => {
  it("lets both players choose at once", () => {
    const start = rps.init("");
    expect(rps.toMove(start)).toEqual([0, 1]);
    // Seat 1 may choose first.
    const played = playMove(rps, start, "rock", 1);
    expect(played.ok).toBe(true);
    if (played.ok) expect(rps.toMove(played.state)).toEqual([0]);
  });

  it("keeps a choice secret from the opponent until both have chosen", () => {
    const state = rps.apply(rps.init(""), "scissors", 0);
    const opponentView = rps.view(state, 1);
    expect(opponentView.yourChoice).toBeNull();
    expect(opponentView.chosen).toEqual([true, false]);
    expect(JSON.stringify(opponentView)).not.toContain("scissors");
    expect(JSON.stringify(rps.view(state, null))).not.toContain("scissors");
    expect(rps.view(state, 0).yourChoice).toBe("scissors");
  });

  it("refuses a second choice in the same round", () => {
    const state = rps.apply(rps.init(""), "rock", 0);
    expect(rps.validate(state, "paper", 0)).toBe("You have already chosen this round");
    expect(playMove(rps, state, "paper", 0)).toEqual({ ok: false, reason: "It is not your turn" });
  });

  it("reveals and scores the round once both have chosen", () => {
    const state = rounds([["rock", "scissors"]]);
    expect(state.rounds).toEqual([{ choices: ["rock", "scissors"], winner: 0 }]);
    expect(state.score).toEqual([1, 0]);
    expect(state.pending).toEqual([null, null]);
    expect(rps.view(state, 1).rounds[0]?.choices).toEqual(["rock", "scissors"]);
  });

  it.each([
    ["rock", "scissors", 0],
    ["scissors", "paper", 0],
    ["paper", "rock", 0],
    ["scissors", "rock", 1],
    ["paper", "scissors", 1],
    ["rock", "paper", 1],
    ["rock", "rock", null],
  ] as const)("%s against %s: winner %s", (a, b, winner) => {
    expect(rounds([[a, b]]).rounds[0]?.winner).toBe(winner);
  });

  it("wins the match at 3 round wins", () => {
    const state = rounds([
      ["rock", "scissors"],
      ["rock", "paper"],
      ["paper", "paper"], // tie, replayed
      ["paper", "rock"],
      ["scissors", "paper"],
    ]);
    expect(state.score).toEqual([3, 1]);
    expect(rps.result(state)).toEqual({ status: "win", winner: 0, detail: "3-1" });
    expect(rps.toMove(state)).toEqual([]);
  });

  it(`stops after ${ROUND_LIMIT} rounds: the leader wins, or it is a draw`, () => {
    const ties = Array.from({ length: ROUND_LIMIT }, (): [RpsChoice, RpsChoice] => [
      "rock",
      "rock",
    ]);
    expect(rps.result(rounds(ties))).toEqual({
      status: "draw",
      detail: `${ROUND_LIMIT} rounds, 0-0`,
    });
    const oneWin: [RpsChoice, RpsChoice][] = [["rock", "paper"], ...ties.slice(1)];
    expect(rps.result(rounds(oneWin))).toMatchObject({ status: "win", winner: 1 });
  });
});
