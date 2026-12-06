/**
 * Battleship. See docs/rules/battleship.md.
 *
 * Cells are numbered row * 10 + column (0-99). Both players place their whole fleet at the same
 * time with one "place" move, then take turns firing one shot each, seat 0 first. A player sees
 * their own fleet, every shot and whether it hit, and an opponent's ship only once it is sunk.
 */
import { nextInt, seedRng, type GameModule, type RngState, type RulesResult } from "@beatme/engine";
import type { Seat } from "@beatme/shared";
import { z } from "zod";

export const SIZE = 10;
export const FLEET = [
  { name: "Carrier", length: 5 },
  { name: "Battleship", length: 4 },
  { name: "Cruiser", length: 3 },
  { name: "Submarine", length: 3 },
  { name: "Destroyer", length: 2 },
] as const;

const COORD = z
  .number()
  .int()
  .min(0)
  .max(SIZE - 1);
const ShipPlacementSchema = z.object({ row: COORD, col: COORD, horizontal: z.boolean() });

export const BattleshipMoveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("place"), ships: z.array(ShipPlacementSchema).length(FLEET.length) }),
  z.object({
    type: z.literal("fire"),
    cell: z
      .number()
      .int()
      .min(0)
      .max(SIZE * SIZE - 1),
  }),
]);
export type BattleshipMove = z.infer<typeof BattleshipMoveSchema>;
export type ShipPlacement = z.infer<typeof ShipPlacementSchema>;

export interface BattleshipState {
  /** Seeds the example fleets offered by `legalMoves`. */
  seed: string;
  /** Each seat's ships as lists of cells, in FLEET order. Secret until sunk. */
  fleets: [number[][] | null, number[][] | null];
  /** Cells each seat has fired at, in order. */
  shots: [number[], number[]];
  /** Who fires next, once both fleets are placed. */
  next: Seat;
  lastShot: { seat: Seat; cell: number; hit: boolean; sunk: number | null } | null;
}

export interface BattleshipView {
  phase: "placing" | "firing";
  /** The viewer's own fleet. Null for spectators or before placing. */
  yourFleet: number[][] | null;
  placed: [boolean, boolean];
  /** Every shot each seat has fired, and whether it hit. */
  shots: [{ cell: number; hit: boolean }[], { cell: number; hit: boolean }[]];
  /** The sunk ships of each seat's fleet. Only sunk ships are ever revealed. */
  sunk: [number[][], number[][]];
  next: Seat;
  lastShot: BattleshipState["lastShot"];
}

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

/** The cells a placement covers, or null if it runs off the board. */
function shipCells({ row, col, horizontal }: ShipPlacement, length: number): number[] | null {
  if ((horizontal ? col : row) + length > SIZE) return null;
  return Array.from({ length }, (_, i) =>
    horizontal ? row * SIZE + col + i : (row + i) * SIZE + col,
  );
}

/** Fleet cells for a full placement, or the reason it is not allowed. */
function placeFleet(ships: readonly ShipPlacement[]): number[][] | string {
  const fleet: number[][] = [];
  const used = new Set<number>();
  for (const [i, ship] of ships.entries()) {
    const spec = FLEET[i]!;
    const cells = shipCells(ship, spec.length);
    if (!cells) return `Your ${spec.name} runs off the board`;
    if (cells.some((c) => used.has(c))) return `Your ${spec.name} overlaps another ship`;
    cells.forEach((c) => used.add(c));
    fleet.push(cells);
  }
  return fleet;
}

/** A random legal fleet placement, for `legalMoves` and "place for me" in the UI. */
export function randomPlacement(rng: RngState): [ShipPlacement[], RngState] {
  let state = rng;
  for (;;) {
    const ships: ShipPlacement[] = [];
    for (const _ship of FLEET) {
      let row: number, col: number, flip: number;
      [row, state] = nextInt(state, SIZE);
      [col, state] = nextInt(state, SIZE);
      [flip, state] = nextInt(state, 2);
      ships.push({ row, col, horizontal: flip === 0 });
    }
    if (typeof placeFleet(ships) !== "string") return [ships, state];
  }
}

const phaseOf = (state: BattleshipState) =>
  state.fleets[0] && state.fleets[1] ? "firing" : "placing";

/** Ships of `seat`'s fleet whose every cell has been hit by the opponent. */
function sunkShips(state: BattleshipState, seat: Seat): number[][] {
  const fleet = state.fleets[seat];
  if (!fleet) return [];
  const hits = new Set(state.shots[other(seat)]);
  return fleet.filter((ship) => ship.every((c) => hits.has(c)));
}

function result(state: BattleshipState): RulesResult {
  if (phaseOf(state) === "placing") return { status: "ongoing" };
  for (const seat of [0, 1] as const) {
    if (sunkShips(state, seat).length === FLEET.length) {
      return { status: "win", winner: other(seat), detail: "whole fleet sunk" };
    }
  }
  return { status: "ongoing" };
}

/** How many example fleets `legalMoves` offers during placement. */
const SAMPLE_FLEETS = 6;

export const battleship: GameModule<BattleshipState, BattleshipMove, BattleshipView> = {
  id: "battleship",
  moveSchema: BattleshipMoveSchema,

  init: (seed) => ({ seed, fleets: [null, null], shots: [[], []], next: 0, lastShot: null }),

  toMove(state) {
    if (phaseOf(state) === "placing") return ([0, 1] as const).filter((s) => !state.fleets[s]);
    return result(state).status === "ongoing" ? [state.next] : [];
  },

  // Placement has billions of options, so offer a few random fleets: every one is legal.
  legalMoves(state, seat) {
    if (phaseOf(state) === "placing") {
      if (state.fleets[seat]) return [];
      let rng = seedRng(`${state.seed}:fleet:${seat}`);
      return Array.from({ length: SAMPLE_FLEETS }, () => {
        let ships: ShipPlacement[];
        [ships, rng] = randomPlacement(rng);
        return { type: "place" as const, ships };
      });
    }
    const fired = new Set(state.shots[seat]);
    return Array.from({ length: SIZE * SIZE }, (_, cell) => cell)
      .filter((cell) => !fired.has(cell))
      .map((cell) => ({ type: "fire" as const, cell }));
  },

  validate(state, move, seat) {
    if (move.type === "place") {
      if (phaseOf(state) === "firing" || state.fleets[seat]) return "Your fleet is already placed";
      const fleet = placeFleet(move.ships);
      return typeof fleet === "string" ? fleet : null;
    }
    if (phaseOf(state) === "placing") return "Wait until both fleets are placed";
    if (state.shots[seat].includes(move.cell)) return "You have already fired at that square";
    return null;
  },

  apply(state, move, seat) {
    if (move.type === "place") {
      const fleets: BattleshipState["fleets"] = [...state.fleets];
      fleets[seat] = placeFleet(move.ships) as number[][];
      return { ...state, fleets };
    }
    const shots: BattleshipState["shots"] = [[...state.shots[0]], [...state.shots[1]]];
    shots[seat].push(move.cell);
    const target = state.fleets[other(seat)] ?? [];
    const shipIndex = target.findIndex((ship) => ship.includes(move.cell));
    const hits = new Set(shots[seat]);
    const sunk = shipIndex >= 0 && target[shipIndex]!.every((c) => hits.has(c)) ? shipIndex : null;
    return {
      ...state,
      shots,
      next: other(seat),
      lastShot: { seat, cell: move.cell, hit: shipIndex >= 0, sunk },
    };
  },

  result,

  view(state, seat) {
    const shotsBy = (shooter: Seat) => {
      const target = new Set((state.fleets[other(shooter)] ?? []).flat());
      return state.shots[shooter].map((cell) => ({ cell, hit: target.has(cell) }));
    };
    return {
      phase: phaseOf(state),
      yourFleet: seat === null ? null : state.fleets[seat],
      placed: [state.fleets[0] !== null, state.fleets[1] !== null],
      shots: [shotsBy(0), shotsBy(1)],
      sunk: [sunkShips(state, 0), sunkShips(state, 1)],
      next: state.next,
      lastShot: state.lastShot,
    };
  },
};
