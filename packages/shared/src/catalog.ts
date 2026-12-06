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
