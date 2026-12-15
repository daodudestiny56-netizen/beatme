import { nextInt, seedRng } from "@beatme/engine";
import { connectFour, type ConnectFourState } from "@beatme/games";
import type { Seat } from "@beatme/shared";

export type BotDifficulty = "easy" | "standard";
export type PracticeOutcome = "win" | "loss" | "draw";

export interface PracticeProgress {
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  dailyStreak: number;
  bestDailyStreak: number;
  dailyResults: Record<string, PracticeOutcome>;
}

export interface ProgressRead {
  progress: PracticeProgress;
  warning: string | null;
}

type ProgressStorage = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "beatme.phone.offline-practice.v1";
const EMPTY_PROGRESS: PracticeProgress = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  dailyStreak: 0,
  bestDailyStreak: 0,
  dailyResults: {},
};

const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
const terminal = (state: ConnectFourState) => connectFour.result(state);

function chooseTiedMove(moves: number[], state: ConnectFourState, seed: string): number {
  const [index] = nextInt(
    seedRng(`${seed}:${state.board.map((seat) => seat ?? "-").join("")}`),
    moves.length,
  );
  return moves[index]!;
}

function orderedMoves(state: ConnectFourState, seat: Seat): number[] {
  return connectFour.legalMoves(state, seat).sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b));
}

function immediateWins(state: ConnectFourState, seat: Seat): number[] {
  return connectFour.legalMoves(state, seat).filter((move) => {
    const result = terminal(connectFour.apply(state, move, seat));
    return result.status === "win" && result.winner === seat;
  });
}

function evaluate(state: ConnectFourState, perspective: Seat): number {
  const board = state.board;
  const opponent = otherSeat(perspective);
  let score = 0;

  for (let row = 0; row < 6; row++) {
    const center = board[row * 7 + 3];
    if (center === perspective) score += 4;
    else if (center === opponent) score -= 4;
  }

  const scoreWindow = (cells: number[]) => {
    const own = cells.filter((cell) => board[cell] === perspective).length;
    const theirs = cells.filter((cell) => board[cell] === opponent).length;
    if (own > 0 && theirs > 0) return;
    const values = [0, 1, 8, 48, 10_000];
    if (own > 0) score += values[own]!;
    else if (theirs > 0) score -= values[theirs]!;
  };

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ] as const) {
        const endRow = row + 3 * dr;
        const endCol = col + 3 * dc;
        if (endRow < 0 || endRow >= 6 || endCol < 0 || endCol >= 7) continue;
        scoreWindow(Array.from({ length: 4 }, (_, i) => (row + i * dr) * 7 + col + i * dc));
      }
    }
  }
  return score;
}

function search(
  state: ConnectFourState,
  perspective: Seat,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const result = terminal(state);
  if (result.status === "win")
    return result.winner === perspective ? 100_000 + depth : -100_000 - depth;
  if (result.status === "draw") return 0;
  if (depth === 0) return evaluate(state, perspective);

  const seat = state.next;
  const maximizing = seat === perspective;
  let best = maximizing ? -Infinity : Infinity;
  for (const move of orderedMoves(state, seat)) {
    const child = connectFour.apply(state, move, seat);
    const value = search(child, perspective, depth - 1, alpha, beta);
    if (maximizing) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseConnectFourMove(
  state: ConnectFourState,
  seat: Seat,
  difficulty: BotDifficulty,
  seed: string,
): number {
  const legal = orderedMoves(state, seat);
  if (legal.length === 0) throw new Error("Connect Four bot was asked to move with no legal moves");

  const wins = immediateWins(state, seat);
  if (wins.length > 0) return chooseTiedMove(wins, state, seed);

  const opponent = otherSeat(seat);
  const threats = immediateWins(state, opponent);
  if (threats.length > 0) {
    const blocks = legal.filter((move) => {
      const afterMove = connectFour.apply(state, move, seat);
      return immediateWins(afterMove, opponent).length === 0;
    });
    if (blocks.length > 0) return chooseTiedMove(blocks, state, seed);
  }

  if (difficulty === "easy") {
    const centerMoves = legal.filter((move) => Math.abs(3 - move) <= 1);
    return chooseTiedMove(centerMoves.length > 0 ? centerMoves : legal, state, seed);
  }

  let bestScore = -Infinity;
  let bestMoves: number[] = [];
  for (const move of legal) {
    const score = search(connectFour.apply(state, move, seat), seat, 4, -Infinity, Infinity);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (score === bestScore) {
      bestMoves.push(move);
    }
  }
  return chooseTiedMove(bestMoves, state, seed);
}

export function utcDay(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function isOutcome(value: unknown): value is PracticeOutcome {
  return value === "win" || value === "loss" || value === "draw";
}

function isProgress(value: unknown): value is PracticeProgress {
  if (!value || typeof value !== "object") return false;
  const progress = value as Partial<PracticeProgress>;
  return (
    Number.isInteger(progress.gamesPlayed) &&
    Number.isInteger(progress.wins) &&
    Number.isInteger(progress.losses) &&
    Number.isInteger(progress.draws) &&
    Number.isInteger(progress.dailyStreak) &&
    Number.isInteger(progress.bestDailyStreak) &&
    !!progress.dailyResults &&
    typeof progress.dailyResults === "object" &&
    !Array.isArray(progress.dailyResults) &&
    Object.entries(progress.dailyResults).every(
      ([day, outcome]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && isOutcome(outcome),
    )
  );
}

export function readPracticeProgress(storage?: ProgressStorage): ProgressRead {
  try {
    const target = storage ?? window.localStorage;
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) return { progress: { ...EMPTY_PROGRESS, dailyResults: {} }, warning: null };
    const saved: unknown = JSON.parse(raw);
    if (!isProgress(saved)) throw new Error("Saved progress has an unsupported format");
    return { progress: saved, warning: null };
  } catch {
    return {
      progress: { ...EMPTY_PROGRESS, dailyResults: {} },
      warning: "Progress could not be loaded from this device. You can still play.",
    };
  }
}

export function savePracticeProgress(
  progress: PracticeProgress,
  storage?: ProgressStorage,
): boolean {
  try {
    (storage ?? window.localStorage).setItem(STORAGE_KEY, JSON.stringify(progress));
    return true;
  } catch {
    return false;
  }
}

function dailyStreak(dailyResults: Record<string, PracticeOutcome>): number {
  let streak = 0;
  for (const day of Object.keys(dailyResults).sort().reverse()) {
    if (dailyResults[day] !== "win") break;
    streak++;
  }
  return streak;
}

export function recordPracticeResult(
  progress: PracticeProgress,
  outcome: PracticeOutcome,
  dailyDay?: string,
): PracticeProgress {
  const dailyResults = { ...progress.dailyResults };
  if (dailyDay && dailyResults[dailyDay] !== "win") dailyResults[dailyDay] = outcome;

  for (const day of Object.keys(dailyResults).sort().slice(0, -60)) delete dailyResults[day];
  const streak = dailyStreak(dailyResults);
  return {
    gamesPlayed: progress.gamesPlayed + 1,
    wins: progress.wins + Number(outcome === "win"),
    losses: progress.losses + Number(outcome === "loss"),
    draws: progress.draws + Number(outcome === "draw"),
    dailyStreak: streak,
    bestDailyStreak: Math.max(progress.bestDailyStreak, streak),
    dailyResults,
  };
}
