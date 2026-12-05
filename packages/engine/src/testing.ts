/**
 * The conformance kit: one test suite every game module must pass. Import it from
 * "@beatme/engine/testing" in a game's test file. It uses Vitest, so never import it from
 * production code.
 */
import type { Seat } from "@beatme/shared";
import { describe, expect, it } from "vitest";

import type { GameModule } from "./module.js";
import { playMove } from "./play.js";
import { nextInt, seedRng, type RngState } from "./rng.js";

export interface ConformanceOptions {
  /** Moves with the wrong shape, which `moveSchema` must reject. */
  malformedMoves: unknown[];
  /** Random games to play to the end. Default 100. */
  playouts?: number;
  /** A game that runs longer than this fails the suite. Default 2,000 moves. */
  maxMoves?: number;
  /** Time budget for all playouts together. Default 60 s. */
  timeoutMs?: number;
}

/** Freezes a value and everything inside it, so any mutation throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/** Structural equality that treats only plain JSON values as equal. */
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return typeof a !== "number" || Number.isFinite(a);
  if (Array.isArray(a)) {
    return Array.isArray(b) && a.length === b.length && a.every((x, i) => sameJson(x, b[i]));
  }
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Object.getPrototypeOf(a) !== Object.prototype || Array.isArray(b)) return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  return (
    aKeys.length === bKeys.length &&
    aKeys.every((key) =>
      sameJson((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  );
}

/**
 * True if the value survives a JSON round trip unchanged, as Postgres storage requires.
 * Catches undefined, NaN, Infinity, Map, Set, Date and bigint.
 */
export function isJsonStable(value: unknown): boolean {
  try {
    return sameJson(value, JSON.parse(JSON.stringify(value)));
  } catch {
    return false;
  }
}

function pick<T>(items: readonly T[], rng: RngState): [T, RngState] {
  const [index, next] = nextInt(rng, items.length);
  return [items[index] as T, next];
}

/**
 * Plays one seeded random game to the end, checking the module's invariants after every move.
 * Throws a message naming the seed and the broken invariant.
 */
export function randomPlayout<S, M>(module: GameModule<S, M>, seed: string, maxMoves: number): S {
  let state = module.init(seed);
  let rng = seedRng(`playout:${seed}`);
  for (let moves = 0; module.result(state).status === "ongoing"; moves++) {
    if (moves >= maxMoves) throw new Error(`[${seed}] no result after ${maxMoves} moves`);

    const toMove = module.toMove(state);
    if (toMove.length === 0) throw new Error(`[${seed}] game is ongoing but nobody is to move`);

    let seat: Seat;
    [seat, rng] = pick(toMove, rng);
    const legal = module.legalMoves(state, seat);
    if (legal.length === 0) throw new Error(`[${seed}] seat ${seat} is to move but has no moves`);

    let move: M;
    [move, rng] = pick(legal, rng);
    if (!module.moveSchema.safeParse(move).success) {
      throw new Error(`[${seed}] legalMoves returned a move its own schema rejects`);
    }
    const reason = module.validate(state, move, seat);
    if (reason !== null) throw new Error(`[${seed}] a legal move was rejected: ${reason}`);

    // Applying to a frozen state proves the module never mutates its input.
    state = module.apply(deepFreeze(state), move, seat);
    if (!isJsonStable(state)) throw new Error(`[${seed}] state is not JSON-stable`);
    for (const viewer of [0, 1, null] as const) {
      if (!isJsonStable(module.view(state, viewer))) {
        throw new Error(`[${seed}] view for ${viewer} is not JSON-stable`);
      }
    }
  }
  return state;
}

export function testGameModule<S, M>(module: GameModule<S, M>, options: ConformanceOptions) {
  const { malformedMoves, playouts = 100, maxMoves = 2_000, timeoutMs = 60_000 } = options;

  describe(`${module.id}: conformance`, () => {
    it("starts with a game in progress and someone to move", () => {
      const state = module.init("start");
      expect(module.result(state)).toEqual({ status: "ongoing" });
      expect(module.toMove(state).length).toBeGreaterThan(0);
      expect(isJsonStable(state)).toBe(true);
    });

    it("starts the same way for the same seed", () => {
      expect(JSON.stringify(module.init("same"))).toBe(JSON.stringify(module.init("same")));
    });

    it("rejects malformed moves", () => {
      const state = module.init("malformed");
      for (const seat of module.toMove(state)) {
        for (const move of malformedMoves) {
          expect(playMove(module, state, move, seat)).toEqual({
            ok: false,
            reason: "That move is not in the right format",
          });
        }
      }
    });

    it("rejects a move from the seat that is not to move", () => {
      const state = module.init("turn");
      const toMove = module.toMove(state);
      if (toMove.length !== 1) return; // simultaneous games: both seats may move
      const seat = toMove[0]!;
      const waiting: Seat = seat === 0 ? 1 : 0;
      const move = module.legalMoves(state, seat)[0];
      expect(playMove(module, state, move, waiting)).toEqual({
        ok: false,
        reason: "It is not your turn",
      });
    });

    it(
      `plays ${playouts} random games to a valid end`,
      () => {
        const outcomes = new Set<string>();
        for (let i = 0; i < playouts; i++) {
          const seed = `${module.id}-${i}`;
          const end = randomPlayout(module, seed, maxMoves);
          const result = module.result(end);
          outcomes.add(result.status === "win" ? `win:${result.winner}` : result.status);

          expect(module.toMove(end), `[${seed}] nobody moves after the end`).toEqual([]);
          for (const seat of [0, 1] as const) {
            const move = module.legalMoves(module.init(seed), seat)[0];
            if (move !== undefined) {
              expect(playMove(module, end, move, seat)).toEqual({
                ok: false,
                reason: "The game is over",
              });
            }
          }
        }
        // With enough random games, both seats should win at least once.
        if (playouts >= 50) {
          expect([...outcomes].filter((o) => o.startsWith("win:")).sort()).toEqual([
            "win:0",
            "win:1",
          ]);
        }
      },
      timeoutMs,
    );
  });
}
