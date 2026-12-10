import { describe, expect, it } from "vitest";

import {
  GAMES,
  GAME_IDS,
  GAME_LIST,
  clockPresets,
  formatClock,
  isClockAllowed,
  sameClock,
} from "./catalog.js";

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

describe("time controls", () => {
  it("offers each game's standard clock among sorted, unique presets", () => {
    for (const game of GAME_LIST) {
      const presets = clockPresets(game.id);
      expect(presets.some((clock) => sameClock(clock, game.clock))).toBe(true);
      expect(presets.every(isClockAllowed)).toBe(true);
      const keys = presets.map((c) => `${c.initialMs}+${c.incrementMs}`);
      expect(new Set(keys).size).toBe(keys.length);
      const starts = presets.map((c) => c.initialMs);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
  });

  it("allows 30 seconds to 30 minutes, plus up to 30 seconds a move", () => {
    expect(isClockAllowed({ initialMs: 30_000, incrementMs: 0 })).toBe(true);
    expect(isClockAllowed({ initialMs: 1_800_000, incrementMs: 30_000 })).toBe(true);
    expect(isClockAllowed({ initialMs: 29_999, incrementMs: 0 })).toBe(false);
    expect(isClockAllowed({ initialMs: 1_800_001, incrementMs: 0 })).toBe(false);
    expect(isClockAllowed({ initialMs: 60_000, incrementMs: 30_001 })).toBe(false);
    expect(isClockAllowed({ initialMs: 60_000.5, incrementMs: 0 })).toBe(false);
  });

  it("formats clocks for people", () => {
    expect(formatClock({ initialMs: 300_000, incrementMs: 3_000 })).toBe("5 min + 3 s");
    expect(formatClock({ initialMs: 1_800_000, incrementMs: 0 })).toBe("30 min");
    expect(formatClock({ initialMs: 45_000, incrementMs: 2_000 })).toBe("45 s + 2 s");
  });
});
