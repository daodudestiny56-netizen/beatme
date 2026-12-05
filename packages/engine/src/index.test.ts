import { describe, expect, it } from "vitest";

import { ticTacToe } from "./fixtures/tic-tac-toe.js";
import { IllegalMoveError, playMove, runMatch } from "./index.js";
import type { GameModule } from "./module.js";
import { deepFreeze, isJsonStable, randomPlayout, testGameModule } from "./testing.js";

testGameModule(ticTacToe, { malformedMoves: [9, -1, 1.5, "4", null, { cell: 4 }] });

describe("playMove", () => {
  const start = ticTacToe.init("x");

  it("applies a legal move", () => {
    const played = playMove(ticTacToe, start, 4, 0);
    expect(played.ok && played.state.board[4]).toBe(0);
  });

  it("rejects a malformed move before anything else", () => {
    expect(playMove(ticTacToe, start, "4", 1)).toEqual({
      ok: false,
      reason: "That move is not in the right format",
    });
  });

  it("rejects a move out of turn", () => {
    expect(playMove(ticTacToe, start, 4, 1)).toEqual({ ok: false, reason: "It is not your turn" });
  });

  it("passes on the module's own reason", () => {
    const played = playMove(ticTacToe, start, 4, 0);
    if (!played.ok) throw new Error("setup failed");
    const again = playMove(ticTacToe, played.state, 4, 1);
    expect(again).toEqual({ ok: false, reason: "That square is taken" });
  });
});

describe("runMatch", () => {
  it("plays a scripted game to its result", () => {
    const { result } = runMatch(ticTacToe, "s", [
      { seat: 0, move: 0 },
      { seat: 1, move: 3 },
      { seat: 0, move: 1 },
      { seat: 1, move: 4 },
      { seat: 0, move: 2 },
    ]);
    expect(result).toEqual({ status: "win", winner: 0, detail: "three in a row" });
  });

  it("reports which move was illegal", () => {
    const play = () =>
      runMatch(ticTacToe, "s", [
        { seat: 0, move: 0 },
        { seat: 1, move: 0 },
      ]);
    expect(play).toThrow(IllegalMoveError);
    expect(play).toThrow("Move 2 is illegal: That square is taken");
  });

  it("refuses moves after the game is over", () => {
    const moves = [0, 3, 1, 4, 2].map((move, i) => ({ seat: (i % 2) as 0 | 1, move }));
    expect(() => runMatch(ticTacToe, "s", [...moves, { seat: 1, move: 8 }])).toThrow(
      "Move 6 is illegal: The game is over",
    );
  });
});

describe("test helpers", () => {
  it("deepFreeze makes nested mutation throw", () => {
    const value = deepFreeze({ a: { b: [1, 2] } });
    expect(() => {
      value.a.b.push(3);
    }).toThrow(TypeError);
  });

  it("isJsonStable spots values JSON cannot keep", () => {
    expect(isJsonStable({ a: [1, "x", null, true], b: { c: 0 } })).toBe(true);
    expect(isJsonStable({ a: undefined, b: 1 })).toBe(false);
    expect(isJsonStable([undefined])).toBe(false);
    expect(isJsonStable({ n: NaN })).toBe(false);
    expect(isJsonStable(new Map([["a", 1]]))).toBe(false);
    expect(isJsonStable({ at: new Date(0) })).toBe(false);
    expect(isJsonStable({ big: 1n })).toBe(false);
  });
});

describe("the conformance kit catches broken modules", () => {
  type T = typeof ticTacToe extends GameModule<infer S, infer M> ? [S, M] : never;
  const broken = (overrides: Partial<GameModule<T[0], T[1]>>) => ({ ...ticTacToe, ...overrides });
  const play =
    (module: GameModule<T[0], T[1]>, maxMoves = 100) =>
    () =>
      randomPlayout(module, "seed", maxMoves);

  it("passes a correct module", () => {
    expect(play(ticTacToe)).not.toThrow();
  });

  it("catches a module that mutates its input", () => {
    const mutating = broken({
      apply(state, move, seat) {
        state.board[move] = seat;
        return { ...state, next: seat === 0 ? 1 : 0 };
      },
    });
    expect(play(mutating)).toThrow(TypeError);
  });

  it("catches a game that never ends", () => {
    // Players pass the turn back and forth on an empty board forever.
    const endless = broken({
      result: () => ({ status: "ongoing" }),
      toMove: (state) => [state.next],
      legalMoves: () => [0],
      validate: () => null,
      apply: (state, _move, seat) => ({ ...state, next: seat === 0 ? 1 : 0 }),
    });
    expect(play(endless, 20)).toThrow("[seed] no result after 20 moves");
  });

  it("catches an ongoing game with nobody to move", () => {
    expect(play(broken({ toMove: () => [] }))).toThrow("game is ongoing but nobody is to move");
  });

  it("catches a seat that is to move but has no moves", () => {
    expect(play(broken({ legalMoves: () => [] }))).toThrow("seat 0 is to move but has no moves");
  });

  it("catches legal moves that the module's own schema rejects", () => {
    expect(play(broken({ legalMoves: () => [42] }))).toThrow("schema rejects");
  });

  it("catches legal moves that validate rejects", () => {
    expect(play(broken({ validate: () => "nope" }))).toThrow("a legal move was rejected: nope");
  });

  it("catches state that JSON cannot store", () => {
    const leaky = broken({
      apply: (state, move, seat) => ({ ...ticTacToe.apply(state, move, seat), at: new Date() }),
    });
    expect(play(leaky)).toThrow("state is not JSON-stable");
  });

  it("catches a view that JSON cannot send", () => {
    expect(play(broken({ view: () => ({ seen: new Set() }) }))).toThrow(
      "view for 0 is not JSON-stable",
    );
  });
});
