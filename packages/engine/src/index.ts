export type { AnyGameModule, GameModule, RulesResult } from "./module.js";
export {
  IllegalMoveError,
  playMove,
  runMatch,
  type PlayResult,
  type ScriptedMove,
} from "./play.js";
export { nextInt, rollDie, seedRng, shuffle, type RngState } from "./rng.js";
