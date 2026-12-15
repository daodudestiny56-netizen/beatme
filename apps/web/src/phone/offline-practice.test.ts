import { connectFour, type ConnectFourState } from "@beatme/games";
import { describe, expect, it } from "vitest";

import {
  chooseOfflineMove,
  chooseConnectFourMove,
  createOfflineMatch,
  OFFLINE_GAMES,
  playOfflineMove,
  readPracticeProgress,
  recordPracticeResult,
  savePracticeProgress,
  utcDay,
  type PracticeProgress,
} from "./offline-practice.js";

const position = (moves: number[]): ConnectFourState =>
  moves.reduce(
    (state, move) => connectFour.apply(state, move, state.next),
    connectFour.init("test"),
  );

const emptyProgress = (): PracticeProgress => ({
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  dailyStreak: 0,
  bestDailyStreak: 0,
  dailyResults: {},
});

describe("offline Connect Four practice", () => {
  it("takes a winning move when one is available", () => {
    const state = position([0, 6, 1, 6, 2, 5]);
    expect(chooseConnectFourMove(state, 0, "easy", "daily")).toBe(3);
  });

  it("blocks an opponent's immediate win", () => {
    const state = position([0, 6, 1, 6, 2, 5]);
    expect(chooseConnectFourMove(state, 1, "easy", "daily")).toBe(3);
  });

  it("chooses a legal move deterministically for the same position and seed", () => {
    const state = connectFour.init("test");
    const first = chooseConnectFourMove(state, 1, "standard", "2026-12-15");
    expect(connectFour.legalMoves(state, 1)).toContain(first);
    expect(chooseConnectFourMove(state, 1, "standard", "2026-12-15")).toBe(first);
  });
});

describe("offline game bots", () => {
  it.each(OFFLINE_GAMES)("plays a legal deterministic bot move in %s", (game) => {
    const initial = createOfflineMatch(game, "practice", "bot-test", "standard");
    const playerMove = chooseOfflineMove(initial, 0, "easy", "player");
    const afterPlayer = playOfflineMove(initial, playerMove, 0);
    expect(afterPlayer.error).toBeNull();

    const firstBotMove = chooseOfflineMove(afterPlayer.match, 1, "standard", "bot");
    const repeatedBotMove = chooseOfflineMove(afterPlayer.match, 1, "standard", "bot");
    expect(firstBotMove).toEqual(repeatedBotMove);
    expect(playOfflineMove(afterPlayer.match, firstBotMove, 1).error).toBeNull();
  });
});

describe("offline practice progress", () => {
  it("keeps missed days from breaking the daily win streak", () => {
    const first = recordPracticeResult(emptyProgress(), "win", "2026-12-10");
    const afterGap = recordPracticeResult(first, "win", "2026-12-15");
    expect(afterGap.dailyStreak).toBe(2);
    expect(afterGap.bestDailyStreak).toBe(2);
  });

  it("allows a later retry win to count without downgrading an existing daily win", () => {
    const first = recordPracticeResult(emptyProgress(), "loss", "2026-12-15");
    const retry = recordPracticeResult(first, "win", "2026-12-15");
    const laterLoss = recordPracticeResult(retry, "loss", "2026-12-15");
    expect(retry.dailyStreak).toBe(1);
    expect(laterLoss.dailyStreak).toBe(1);
    expect(laterLoss.dailyResults["2026-12-15"]).toBe("win");
  });

  it("round-trips saved progress and reports storage failures", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    const progress = recordPracticeResult(emptyProgress(), "win", "2026-12-15");

    expect(savePracticeProgress(progress, storage)).toBe(true);
    expect(readPracticeProgress(storage)).toEqual({ progress, warning: null });
    expect(
      savePracticeProgress(progress, {
        getItem: () => null,
        setItem: () => {
          throw new Error("storage unavailable");
        },
      }),
    ).toBe(false);
  });

  it("uses UTC dates for the shared daily challenge", () => {
    expect(utcDay(new Date("2026-12-15T00:30:00+01:00"))).toBe("2026-12-14");
  });
});
