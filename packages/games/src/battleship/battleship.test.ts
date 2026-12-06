import { playMove, seedRng } from "@beatme/engine";
import { testGameModule } from "@beatme/engine/testing";
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import {
  FLEET,
  battleship,
  randomPlacement,
  type BattleshipState,
  type ShipPlacement,
} from "./index.js";

testGameModule(battleship, {
  malformedMoves: [
    { type: "fire", cell: 100 },
    { type: "fire" },
    { type: "place", ships: [] },
    { type: "place", ships: Array(5).fill({ row: 0, col: 10, horizontal: true }) },
    { type: "bomb", cell: 3 },
    42,
    null,
  ],
  playouts: 100,
  maxMoves: 250,
});

/** Ships along rows 0, 2, 4, 6, 8 starting at column 0. */
const ROWS_FLEET: ShipPlacement[] = FLEET.map((_, i) => ({ row: i * 2, col: 0, horizontal: true }));
const ROWS_CELLS = [
  [0, 1, 2, 3, 4],
  [20, 21, 22, 23],
  [40, 41, 42],
  [60, 61, 62],
  [80, 81],
];

/** Both fleets placed: seat 0 along rows, seat 1 down columns. */
function placed(): BattleshipState {
  const columns: ShipPlacement[] = FLEET.map((_, i) => ({ row: 0, col: i * 2, horizontal: false }));
  let state = battleship.init("test");
  state = battleship.apply(state, { type: "place", ships: ROWS_FLEET }, 0);
  return battleship.apply(state, { type: "place", ships: columns }, 1);
}

const fire = (state: BattleshipState, seat: Seat, cell: number) =>
  battleship.apply(state, { type: "fire", cell }, seat);

describe("Battleship rules", () => {
  it("starts with both players placing at the same time", () => {
    const start = battleship.init("s");
    expect(battleship.toMove(start)).toEqual([0, 1]);
    expect(battleship.view(start, 0).phase).toBe("placing");
  });

  it("places a fleet as the right ship cells", () => {
    const state = battleship.apply(battleship.init("s"), { type: "place", ships: ROWS_FLEET }, 0);
    expect(state.fleets[0]).toEqual(ROWS_CELLS);
    expect(battleship.toMove(state)).toEqual([1]);
  });

  it("rejects ships off the board or overlapping", () => {
    const start = battleship.init("s");
    const offBoard = ROWS_FLEET.map((s, i) => (i === 0 ? { ...s, col: 6 } : s));
    expect(battleship.validate(start, { type: "place", ships: offBoard }, 0)).toBe(
      "Your Carrier runs off the board",
    );
    const overlap = ROWS_FLEET.map((s, i) => (i === 4 ? { row: 0, col: 3, horizontal: false } : s));
    expect(battleship.validate(start, { type: "place", ships: overlap }, 0)).toBe(
      "Your Destroyer overlaps another ship",
    );
  });

  it("allows ships to touch", () => {
    const touching = FLEET.map((_, i) => ({ row: i, col: 0, horizontal: true }));
    expect(
      battleship.validate(battleship.init("s"), { type: "place", ships: touching }, 0),
    ).toBeNull();
  });

  it("offers only legal random fleets and generates them reproducibly", () => {
    const start = battleship.init("s");
    const moves = battleship.legalMoves(start, 0);
    expect(moves).toHaveLength(6);
    for (const move of moves) expect(battleship.validate(start, move, 0)).toBeNull();
    expect(randomPlacement(seedRng("x"))[0]).toEqual(randomPlacement(seedRng("x"))[0]);
  });

  it("does not allow firing before both fleets are placed", () => {
    const state = battleship.apply(battleship.init("s"), { type: "place", ships: ROWS_FLEET }, 0);
    expect(battleship.validate(state, { type: "fire", cell: 0 }, 0)).toBe(
      "Wait until both fleets are placed",
    );
  });

  it("alternates shots, seat 0 first, and reports hits", () => {
    let state = placed();
    expect(battleship.toMove(state)).toEqual([0]);
    state = fire(state, 0, 0); // seat 1's Carrier is in column 0: hit
    expect(state.lastShot).toEqual({ seat: 0, cell: 0, hit: true, sunk: null });
    expect(state.next).toBe(1);
    state = fire(state, 1, 99); // seat 0 has nothing at 99: miss
    expect(state.lastShot?.hit).toBe(false);
    expect(battleship.validate(state, { type: "fire", cell: 0 }, 0)).toBe(
      "You have already fired at that square",
    );
  });

  it("reports a sunk ship and reveals it to the opponent", () => {
    let state = placed();
    // Seat 1's Destroyer is at column 8, rows 0-1: cells 8 and 18.
    state = fire(state, 0, 8);
    state = fire(state, 1, 99);
    state = fire(state, 0, 18);
    expect(state.lastShot).toEqual({ seat: 0, cell: 18, hit: true, sunk: 4 });
    expect(battleship.view(state, 0).sunk[1]).toEqual([[8, 18]]);
  });

  it("never shows a player the opponent's ships before they sink", () => {
    let state = placed();
    state = fire(state, 0, 0); // one hit on seat 1's Carrier
    const view = battleship.view(state, 0);
    expect(view.yourFleet).toEqual(ROWS_CELLS);
    expect(view.sunk[1]).toEqual([]);
    // Nothing in seat 0's view reveals seat 1's unhit Carrier cells (10, 20, 30, 40).
    expect(view.shots[0]).toEqual([{ cell: 0, hit: true }]);
    const opponentView = battleship.view(state, 1);
    expect(opponentView.yourFleet).not.toEqual(view.yourFleet);
    expect(battleship.view(state, null).yourFleet).toBeNull();
    expect(JSON.stringify(battleship.view(state, null))).not.toContain("[0,1,2,3,4]");
  });

  it("wins when the whole enemy fleet is sunk", () => {
    let state = placed();
    const targets = [0, 10, 20, 30, 40, 2, 12, 22, 32, 4, 14, 24, 6, 16, 26, 8, 18];
    for (const [i, cell] of targets.entries()) {
      state = fire(state, 0, cell);
      if (i < targets.length - 1) state = fire(state, 1, 99 - i);
    }
    expect(battleship.result(state)).toEqual({
      status: "win",
      winner: 0,
      detail: "whole fleet sunk",
    });
    expect(battleship.toMove(state)).toEqual([]);
    expect(playMove(battleship, state, { type: "fire", cell: 50 }, 1)).toEqual({
      ok: false,
      reason: "The game is over",
    });
  });
});
