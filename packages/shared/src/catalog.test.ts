import { describe, expect, it } from "vitest";

import { GAMES, GAME_IDS, GAME_LIST } from "./catalog.js";

describe("game catalog", () => {
  it("lists all 10 games exactly once", () => {
    expect(GAME_LIST).toHaveLength(10);
    expect(GAME_LIST.map((g) => g.id).sort()).toEqual([...GAME_IDS].sort());
  });

  it("is indexed by id", () => {
    for (const id of GAME_IDS) {
      expect(GAMES[id].id).toBe(id);
    }
  });

  it("allows bounties on skill games only", () => {
    for (const game of GAME_LIST) {
      expect(game.bountyAllowed).toBe(game.tier !== "luck");
    }
    expect(GAMES.ludo.bountyAllowed).toBe(false);
  });

  it("puts the four headline games first", () => {
    expect(GAME_LIST.slice(0, 4).map((g) => g.id)).toEqual([
      "chess",
      "checkers",
      "ayo",
      "connect-four",
    ]);
  });

  it("has sensible clocks", () => {
    for (const { clock } of GAME_LIST) {
      expect(clock.initialMs).toBeGreaterThanOrEqual(30_000);
      expect(clock.incrementMs).toBeGreaterThanOrEqual(0);
    }
  });
});
