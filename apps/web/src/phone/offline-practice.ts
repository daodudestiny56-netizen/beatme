import { nextInt, seedRng, type GameModule, type RulesResult } from "@beatme/engine";
import {
  ayo,
  checkers,
  chess,
  connectFour,
  type AyoState,
  type CheckersState,
  type ChessState,
  type ConnectFourState,
} from "@beatme/games";
import type { Seat } from "@beatme/shared";

export type BotDifficulty = "easy" | "standard";
export type PracticeOutcome = "win" | "loss" | "draw";
export const OFFLINE_GAMES = ["chess", "checkers", "ayo", "connect-four"] as const;
export type OfflineGameId = (typeof OFFLINE_GAMES)[number];

interface MatchBase {
  mode: "daily" | "practice";
  day: string | null;
  seed: string;
  difficulty: BotDifficulty;
  moves: number;
}

export type OfflineMatch =
  | (MatchBase & { game: "chess"; state: ChessState })
  | (MatchBase & { game: "checkers"; state: CheckersState })
  | (MatchBase & { game: "ayo"; state: AyoState })
  | (MatchBase & { game: "connect-four"; state: ConnectFourState });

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

export function createOfflineMatch(
  game: OfflineGameId,
  mode: MatchBase["mode"],
  seed: string,
  difficulty: BotDifficulty,
  day: string | null = null,
): OfflineMatch {
  const base = { mode, day, seed, difficulty, moves: 0 };
  switch (game) {
    case "chess":
      return { ...base, game, state: chess.init(seed) };
    case "checkers":
      return { ...base, game, state: checkers.init(seed) };
    case "ayo":
      return { ...base, game, state: ayo.init(seed) };
    case "connect-four":
      return { ...base, game, state: connectFour.init(seed) };
  }
}

export function offlineResult(match: OfflineMatch): RulesResult {
  switch (match.game) {
    case "chess":
      return chess.result(match.state);
    case "checkers":
      return checkers.result(match.state);
    case "ayo":
      return ayo.result(match.state);
    case "connect-four":
      return connectFour.result(match.state);
  }
}

export function offlineTurn(match: OfflineMatch): Seat | null {
  switch (match.game) {
    case "chess":
      return chess.toMove(match.state)[0] ?? null;
    case "checkers":
      return checkers.toMove(match.state)[0] ?? null;
    case "ayo":
      return ayo.toMove(match.state)[0] ?? null;
    case "connect-four":
      return connectFour.toMove(match.state)[0] ?? null;
  }
}

export function offlineView(match: OfflineMatch): unknown {
  switch (match.game) {
    case "chess":
      return chess.view(match.state, 0);
    case "checkers":
      return checkers.view(match.state, 0);
    case "ayo":
      return ayo.view(match.state, 0);
    case "connect-four":
      return connectFour.view(match.state, 0);
  }
}

function applyMove<S, M, V>(
  module: GameModule<S, M, V>,
  state: S,
  move: unknown,
  seat: Seat,
): { state: S; error: string | null } {
  const parsed = module.moveSchema.safeParse(move);
  if (!parsed.success) return { state, error: "That move is not allowed" };
  const error = module.validate(state, parsed.data, seat);
  return error ? { state, error } : { state: module.apply(state, parsed.data, seat), error: null };
}

export function playOfflineMove(
  match: OfflineMatch,
  move: unknown,
  seat: Seat,
): { match: OfflineMatch; error: string | null } {
  if (offlineTurn(match) !== seat) return { match, error: "That player is not up next" };
  switch (match.game) {
    case "chess": {
      const applied = applyMove(chess, match.state, move, seat);
      return {
        match: { ...match, state: applied.state, moves: match.moves + (applied.error ? 0 : 1) },
        error: applied.error,
      };
    }
    case "checkers": {
      const applied = applyMove(checkers, match.state, move, seat);
      return {
        match: { ...match, state: applied.state, moves: match.moves + (applied.error ? 0 : 1) },
        error: applied.error,
      };
    }
    case "ayo": {
      const applied = applyMove(ayo, match.state, move, seat);
      return {
        match: { ...match, state: applied.state, moves: match.moves + (applied.error ? 0 : 1) },
        error: applied.error,
      };
    }
    case "connect-four": {
      const applied = applyMove(connectFour, match.state, move, seat);
      return {
        match: { ...match, state: applied.state, moves: match.moves + (applied.error ? 0 : 1) },
        error: applied.error,
      };
    }
  }
}

function chooseSeeded<T>(moves: T[], seed: string): T {
  if (moves.length === 0) throw new Error("Offline bot was asked to move with no legal moves");
  const [index] = nextInt(seedRng(seed), moves.length);
  return moves[index]!;
}

function chooseBest<T>(moves: T[], score: (move: T) => number, seed: string): T {
  if (moves.length === 0) throw new Error("Offline bot was asked to move with no legal moves");
  let best = -Infinity;
  let candidates: T[] = [];
  for (const move of moves) {
    const value = score(move);
    if (value > best) {
      best = value;
      candidates = [move];
    } else if (value === best) {
      candidates.push(move);
    }
  }
  return chooseSeeded(candidates, seed);
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function chessMaterial(fen: string, seat: Seat): number {
  let score = 0;
  for (const piece of fen.split(" ")[0]!) {
    const value = PIECE_VALUE[piece.toLowerCase()] ?? 0;
    score += (piece === piece.toUpperCase() ? 1 : -1) * value;
  }
  return seat === 0 ? score : -score;
}

function chooseChessMove(state: ChessState, seat: Seat, difficulty: BotDifficulty, seed: string) {
  const moves = chess.legalMoves(state, seat);
  if (difficulty === "easy") return chooseSeeded(moves, seed);
  const before = chessMaterial(state.fen, seat);
  return chooseBest(
    moves,
    (move) => {
      const next = chess.apply(state, move, seat);
      const result = chess.result(next);
      if (result.status === "win") return result.winner === seat ? 100_000 : -100_000;
      const givesCheck = chess.view(next, otherSeat(seat)).inCheck;
      return chessMaterial(next.fen, seat) - before + Number(givesCheck) * 0.25;
    },
    seed,
  );
}

function pieceScore(state: CheckersState, seat: Seat): number {
  return state.board.reduce(
    (score, piece) => score + (piece ? (piece.seat === seat ? 1 : -1) * (piece.king ? 1.5 : 1) : 0),
    0,
  );
}

export function chooseOfflineMove(
  match: OfflineMatch,
  seat: Seat,
  difficulty: BotDifficulty,
  seed: string,
): unknown {
  const positionSeed = `${seed}:${match.game}:${match.moves}`;
  switch (match.game) {
    case "chess":
      return chooseChessMove(match.state, seat, difficulty, positionSeed);
    case "checkers": {
      const moves = checkers.legalMoves(match.state, seat);
      return difficulty === "easy"
        ? chooseSeeded(moves, positionSeed)
        : chooseBest(
            moves,
            (move) => pieceScore(checkers.apply(match.state, move, seat), seat),
            positionSeed,
          );
    }
    case "ayo": {
      const moves = ayo.legalMoves(match.state, seat);
      return difficulty === "easy"
        ? chooseSeeded(moves, positionSeed)
        : chooseBest(
            moves,
            (move) => ayo.apply(match.state, move, seat).captured[seat],
            positionSeed,
          );
    }
    case "connect-four":
      return chooseConnectFourMove(match.state, seat, difficulty, positionSeed);
  }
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
