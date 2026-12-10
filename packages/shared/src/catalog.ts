/**
 * The game catalog, with no runtime dependencies, so the landing page can show it without
 * loading zod. Import it from "@beatme/shared/catalog" in the browser.
 */
export const APP_NAME = "BeatMe";

export const GAME_IDS = [
  "chess",
  "checkers",
  "ayo",
  "connect-four",
  "ultimate-tic-tac-toe",
  "dots-and-boxes",
  "reversi",
  "rock-paper-scissors",
  "battleship",
  "ludo",
] as const;

export type GameId = (typeof GAME_IDS)[number];

export type GameTier = "headline" | "quick" | "luck";

/** Each player's clock: starting time plus time added after every move. */
export interface TimeControl {
  initialMs: number;
  incrementMs: number;
}

export interface GameInfo {
  id: GameId;
  name: string;
  tier: GameTier;
  /** Only skill games may carry a bounty. Luck games are free play only. */
  bountyAllowed: boolean;
  tagline: string;
  clock: TimeControl;
}

const minutes = (m: number) => m * 60_000;
const seconds = (s: number) => s * 1_000;

/** The game catalog, in the order the Games tab shows it. */
export const GAME_LIST: readonly GameInfo[] = [
  {
    id: "chess",
    name: "Chess",
    tier: "headline",
    bountyAllowed: true,
    tagline: "The classic. Checkmate to win.",
    clock: { initialMs: minutes(5), incrementMs: seconds(3) },
  },
  {
    id: "checkers",
    name: "Draughts",
    tier: "headline",
    bountyAllowed: true,
    tagline: "Jump, capture, crown. Captures are compulsory.",
    clock: { initialMs: minutes(5), incrementMs: seconds(3) },
  },
  {
    id: "ayo",
    name: "Ayo",
    tier: "headline",
    bountyAllowed: true,
    tagline: "Sow seeds, capture more than half.",
    clock: { initialMs: minutes(3), incrementMs: seconds(2) },
  },
  {
    id: "connect-four",
    name: "Connect Four",
    tier: "headline",
    bountyAllowed: true,
    tagline: "Drop discs. Four in a row wins.",
    clock: { initialMs: minutes(2), incrementMs: seconds(2) },
  },
  {
    id: "ultimate-tic-tac-toe",
    name: "Ultimate Tic-Tac-Toe",
    tier: "quick",
    bountyAllowed: true,
    tagline: "Nine boards. Your move picks theirs.",
    clock: { initialMs: minutes(3), incrementMs: seconds(2) },
  },
  {
    id: "dots-and-boxes",
    name: "Dots and Boxes",
    tier: "quick",
    bountyAllowed: true,
    tagline: "Close a box, move again.",
    clock: { initialMs: minutes(3), incrementMs: seconds(2) },
  },
  {
    id: "reversi",
    name: "Reversi",
    tier: "quick",
    bountyAllowed: true,
    tagline: "Outflank and flip. Most discs wins.",
    clock: { initialMs: minutes(4), incrementMs: seconds(2) },
  },
  {
    id: "rock-paper-scissors",
    name: "Rock-Paper-Scissors",
    tier: "quick",
    bountyAllowed: true,
    tagline: "Best of 5. Read your opponent.",
    clock: { initialMs: seconds(60), incrementMs: seconds(5) },
  },
  {
    id: "battleship",
    name: "Battleship",
    tier: "quick",
    bountyAllowed: true,
    tagline: "Hide your fleet. Sink theirs.",
    clock: { initialMs: minutes(5), incrementMs: seconds(2) },
  },
  {
    id: "ludo",
    name: "Ludo",
    tier: "luck",
    bountyAllowed: false,
    tagline: "Race home. Free play only.",
    clock: { initialMs: minutes(5), incrementMs: seconds(3) },
  },
];

export const GAMES: Readonly<Record<GameId, GameInfo>> = Object.fromEntries(
  GAME_LIST.map((game) => [game.id, game]),
) as Record<GameId, GameInfo>;

/**
 * The challenger picks the clock when posting a bounty. Two full 30-minute clocks leave an hour
 * for increments inside MAX_GAME_MS (2 hours), which the 3-hour hold invoice outlives.
 */
export const CLOCK_LIMITS = {
  minInitialMs: seconds(30),
  maxInitialMs: minutes(30),
  maxIncrementMs: seconds(30),
} as const;

/** Standard time controls offered for every game, from bullet to rapid. */
const STANDARD_CLOCKS: readonly TimeControl[] = [
  { initialMs: minutes(1), incrementMs: seconds(1) },
  { initialMs: minutes(3), incrementMs: seconds(2) },
  { initialMs: minutes(5), incrementMs: seconds(3) },
  { initialMs: minutes(10), incrementMs: seconds(5) },
  { initialMs: minutes(15), incrementMs: seconds(10) },
  { initialMs: minutes(30), incrementMs: 0 },
];

export const sameClock = (a: TimeControl, b: TimeControl): boolean =>
  a.initialMs === b.initialMs && a.incrementMs === b.incrementMs;

/** The time controls to offer for a game: its default plus the standard ones, shortest first. */
export function clockPresets(gameId: GameId): TimeControl[] {
  const presets = [GAMES[gameId].clock, ...STANDARD_CLOCKS];
  return presets
    .filter((clock, i) => presets.findIndex((other) => sameClock(other, clock)) === i)
    .sort((a, b) => a.initialMs - b.initialMs || a.incrementMs - b.incrementMs);
}

export function isClockAllowed(clock: TimeControl): boolean {
  return (
    Number.isInteger(clock.initialMs) &&
    Number.isInteger(clock.incrementMs) &&
    clock.initialMs >= CLOCK_LIMITS.minInitialMs &&
    clock.initialMs <= CLOCK_LIMITS.maxInitialMs &&
    clock.incrementMs >= 0 &&
    clock.incrementMs <= CLOCK_LIMITS.maxIncrementMs
  );
}

/** "5 min + 3 s", "45 s", "30 min". */
export function formatClock(clock: TimeControl): string {
  const base =
    clock.initialMs >= 60_000 && clock.initialMs % 60_000 === 0
      ? `${clock.initialMs / 60_000} min`
      : `${Math.round(clock.initialMs / 1000)} s`;
  return clock.incrementMs > 0 ? `${base} + ${clock.incrementMs / 1000} s` : base;
}
