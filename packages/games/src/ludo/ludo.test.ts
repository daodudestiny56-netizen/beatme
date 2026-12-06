import { testGameModule } from "@beatme/engine/testing";
import { GAMES } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import { HOME, START, ludo, squareOf, type LudoState } from "./index.js";

testGameModule(ludo, {
  malformedMoves: [4, -1, 1.5, "0", null, { token: 0 }],
  playouts: 100,
});

/** A state with seat 0 to play `dice`, tokens placed as given. */
function position(
  tokens: LudoState["tokens"],
  dice: number,
  sixes = dice === 6 ? 1 : 0,
): LudoState {
  return { ...ludo.init("pos"), tokens, next: 0, dice, sixes, rolls: [], lastMove: null };
}

describe("Ludo rules", () => {
  it("is free play only", () => {
    expect(GAMES.ludo.bountyAllowed).toBe(false);
  });

  it("starts with every token in the yard and a playable six", () => {
    const start = ludo.init("seed-1");
    expect(start.tokens).toEqual([
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ]);
    // Rolls are skipped until someone rolls a 6, the only way out of the yard.
    expect(start.dice).toBe(6);
    expect(start.rolls.at(-1)).toEqual({ seat: start.next, roll: 6, skipped: null });
    expect(start.rolls.slice(0, -1).every((r) => r.skipped === "no move")).toBe(true);
  });

  it("rolls the same dice for the same seed", () => {
    expect(ludo.init("abc")).toEqual(ludo.init("abc"));
  });

  it("needs a 6 to leave the yard", () => {
    const state = position(
      [
        [-1, -1, -1, 10],
        [-1, -1, -1, -1],
      ],
      3,
    );
    expect(ludo.legalMoves(state, 0)).toEqual([3]);
    expect(ludo.validate(state, 0, 0)).toBe("You need a 6 to leave the yard (you rolled 3)");
    const six = position(
      [
        [-1, -1, -1, 10],
        [-1, -1, -1, -1],
      ],
      6,
    );
    expect(ludo.legalMoves(six, 0)).toEqual([0, 1, 2, 3]);
    expect(ludo.apply(six, 0, 0).tokens[0][0]).toBe(0);
  });

  it("captures an opponent's token by landing on it", () => {
    // Seat 0 at progress 3 (square 3) rolls 2: square 5. Seat 1 at progress 31 is on square 5.
    expect(squareOf(1, 31)).toBe(5);
    const state = position(
      [
        [3, -1, -1, -1],
        [31, -1, -1, -1],
      ],
      2,
    );
    const next = ludo.apply(state, 0, 0);
    expect(next.tokens[1][0]).toBe(-1);
    expect(next.lastMove?.captured).toBe(true);
  });

  it("never captures on a safe square", () => {
    // Square 8 is a star square. Seat 1 at progress 34 is on square 8.
    expect(squareOf(1, 34)).toBe(8);
    const state = position(
      [
        [5, -1, -1, -1],
        [34, -1, -1, -1],
      ],
      3,
    );
    const next = ludo.apply(state, 0, 0);
    expect(next.tokens[1][0]).toBe(34);
    expect(next.lastMove?.captured).toBe(false);
  });

  it("needs an exact roll to reach home", () => {
    const state = position(
      [
        [53, HOME, HOME, HOME],
        [-1, -1, -1, -1],
      ],
      5,
    );
    expect(ludo.validate(state, 0, 0)).toBe("You need an exact roll to reach home");
    expect(ludo.validate(state, 1, 0)).toBe("That token is already home");
    const exact = position(
      [
        [53, HOME, HOME, HOME],
        [-1, -1, -1, -1],
      ],
      3,
    );
    const done = ludo.apply(exact, 0, 0);
    expect(ludo.result(done)).toEqual({ status: "win", winner: 0, detail: "all tokens home" });
    expect(ludo.toMove(done)).toEqual([]);
  });

  it("enters the home column instead of going round again", () => {
    const state = position(
      [
        [48, -1, -1, -1],
        [-1, -1, -1, -1],
      ],
      5,
    );
    const next = ludo.apply(state, 0, 0);
    expect(next.tokens[0][0]).toBe(53);
    expect(squareOf(0, 53)).toBeNull();
  });

  it("gives another roll after a 6, and passes the turn otherwise", () => {
    const afterSix = ludo.apply(
      position(
        [
          [10, -1, -1, -1],
          [20, -1, -1, -1],
        ],
        6,
      ),
      0,
      0,
    );
    expect(afterSix.rolls[0]?.seat).toBe(0);
    const afterThree = ludo.apply(
      position(
        [
          [10, -1, -1, -1],
          [20, -1, -1, -1],
        ],
        3,
      ),
      0,
      0,
    );
    expect(afterThree.rolls[0]?.seat).toBe(1);
  });

  it("forfeits the turn on a third six in a row", () => {
    // Seat 0 is playing its second six. Try RNG seeds until the next roll is a third six.
    const tokens: LudoState["tokens"] = [
      [10, 20, -1, -1],
      [5, -1, -1, -1],
    ];
    for (let i = 0; i < 200; i++) {
      const state: LudoState = { ...position(tokens, 6, 2), rng: ludo.init(`s${i}`).rng };
      const next = ludo.apply(state, 0, 0);
      if (next.rolls[0]?.roll === 6) {
        expect(next.rolls[0]).toEqual({ seat: 0, roll: 6, skipped: "third six" });
        expect(next.rolls[1]?.seat).toBe(1);
        return;
      }
    }
    throw new Error("no seed produced a six");
  });

  it("hides the dice RNG from every player", () => {
    const state = ludo.init("secret");
    for (const seat of [0, 1, null] as const) {
      expect(ludo.view(state, seat)).not.toHaveProperty("rng");
    }
    expect(START[1]).toBe(26);
  });
});
