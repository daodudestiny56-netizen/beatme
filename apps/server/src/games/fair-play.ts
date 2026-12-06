/**
 * Fair-play checks run when a game ends, before the referee pays anything (PRD section 12).
 * A flagged game is void: the bounty stays locked in its hold invoice, so it is simply released
 * back to the challenger. Nobody has to claw money back.
 */
import type { Seat } from "@beatme/shared";

/** A move as the room logs it. */
export interface LoggedMove {
  seat: Seat;
  at: number;
}

/** The winner's first moves are skipped: openings are often played from memory, quickly. */
const OPENING_MOVES = 6;
/** Fewer timed moves than this is too little evidence to judge. */
const MIN_MOVES = 12;
/** Average thinking under this is blitz or premoves: too fast to tell a person from an engine. */
const MIN_MEAN_MS = 1_500;
/** People's think times swing widely; an engine relay's barely move. */
const MAX_VARIATION = 0.15;

/**
 * Chess move-time heuristic: flags a winner whose thinking time is metronome-regular, which is
 * how relaying an engine's moves at a fixed delay looks. Deliberately conservative: it misses
 * careful cheaters rather than flag normal players.
 */
export function engineLikeTiming(moves: readonly LoggedMove[], winner: Seat): boolean {
  const thinkTimes: number[] = [];
  for (let i = 1; i < moves.length; i++) {
    const move = moves[i]!;
    if (move.seat === winner && move.seat !== moves[i - 1]!.seat) {
      thinkTimes.push(move.at - moves[i - 1]!.at);
    }
  }
  const sample = thinkTimes.slice(OPENING_MOVES);
  if (sample.length < MIN_MOVES) return false;
  const mean = sample.reduce((sum, t) => sum + t, 0) / sample.length;
  if (mean < MIN_MEAN_MS) return false;
  const variance = sample.reduce((sum, t) => sum + (t - mean) ** 2, 0) / sample.length;
  return Math.sqrt(variance) / mean < MAX_VARIATION;
}
