import type { Seat } from "@beatme/shared";

import type { AnyGameModule, GameModule, RulesResult } from "./module.js";

/** On success, `move` is the parsed move: only the fields the game defines, nothing extra. */
export type PlayResult<S, M = unknown> =
  { ok: true; state: S; move: M } | { ok: false; reason: string };

/**
 * The one way the server applies an untrusted move: parse the shape, check the game is not
 * over, check it is this seat's turn, check legality, then apply.
 */
export function playMove<S, M>(
  module: GameModule<S, M>,
  state: S,
  rawMove: unknown,
  seat: Seat,
): PlayResult<S, M> {
  const parsed = module.moveSchema.safeParse(rawMove);
  if (!parsed.success) return { ok: false, reason: "That move is not in the right format" };
  if (module.result(state).status !== "ongoing") return { ok: false, reason: "The game is over" };
  if (!module.toMove(state).includes(seat)) return { ok: false, reason: "It is not your turn" };
  const reason = module.validate(state, parsed.data, seat);
  if (reason !== null) return { ok: false, reason };
  return { ok: true, state: module.apply(state, parsed.data, seat), move: parsed.data };
}

export interface ScriptedMove {
  seat: Seat;
  move: unknown;
}

export class IllegalMoveError extends Error {
  constructor(
    readonly index: number,
    readonly reason: string,
  ) {
    super(`Move ${index + 1} is illegal: ${reason}`);
    this.name = "IllegalMoveError";
  }
}

/** Plays a list of moves from the start. Throws `IllegalMoveError` on the first illegal one. */
export function runMatch(
  module: AnyGameModule,
  seed: string,
  moves: readonly ScriptedMove[],
): { state: unknown; result: RulesResult } {
  let state: unknown = module.init(seed);
  moves.forEach(({ seat, move }, index) => {
    const played = playMove(module, state, move, seat);
    if (!played.ok) throw new IllegalMoveError(index, played.reason);
    state = played.state;
  });
  return { state, result: module.result(state) };
}
