/** Words shared across the landing page and the app. */
import type { BountyStatus, ErrorCode, GameId } from "@beatme/shared";

export const common = {
  close: "Close",
  freePlay: "Free play",
  somethingWrong: "Something went wrong.",
  offline: "You seem to be offline. Check your connection and try again.",
  language: "Language",
  /** "5 min + 3 s". */
  clock: (minutes: number | null, seconds: number | null, increment: number) =>
    `${minutes !== null ? `${minutes} min` : `${seconds} s`}${increment > 0 ? ` + ${increment} s` : ""}`,

  status: {
    posted: "Waiting",
    accepted: "Accepted",
    locking: "Locking",
    locked: "Locked",
    in_game: "Playing",
    paid: "Paid out",
    released: "Released",
    finished: "Finished",
    lock_failed: "Lock failed",
    cancelled: "Cancelled",
  } satisfies Record<BountyStatus, string>,

  /**
   * Shown instead of the server's English message when the code is known. Codes whose message
   * carries live numbers (balance, limits) fall back to the server's text when left empty.
   */
  errors: {
    unauthorized: "Please sign in again.",
    forbidden: "You can't do that.",
    not_found: "That doesn't exist any more.",
    validation: "",
    conflict: "",
    rate_limited: "",
    age_not_confirmed: "Please confirm you are 18 or over first.",
    wallet_unavailable: "All game wallets are busy right now. Try again in a few minutes.",
    insufficient_balance: "",
    bounty_unavailable: "Someone else took this bounty, or it is no longer open.",
    bounty_too_large: "",
    too_many_open_bounties: "",
    too_many_reports: "You have sent too many reports. Try again later.",
    lock_failed: "The bounty could not be locked. Nothing was taken from anyone.",
    fiber_unavailable: "Fiber is not reachable right now. Try again in a minute.",
    internal: "Something went wrong on our side. Try again.",
  } satisfies Record<ErrorCode, string>,

  games: {
    chess: { name: "Chess", tagline: "The classic. Checkmate to win." },
    checkers: { name: "Draughts", tagline: "Jump, capture, crown. Captures are compulsory." },
    ayo: { name: "Ayo", tagline: "Sow seeds, capture more than half." },
    "connect-four": { name: "Connect Four", tagline: "Drop discs. Four in a row wins." },
    "ultimate-tic-tac-toe": {
      name: "Ultimate Tic-Tac-Toe",
      tagline: "Nine boards. Your move picks theirs.",
    },
    "dots-and-boxes": { name: "Dots and Boxes", tagline: "Close a box, move again." },
    reversi: { name: "Reversi", tagline: "Outflank and flip. Most discs wins." },
    "rock-paper-scissors": {
      name: "Rock-Paper-Scissors",
      tagline: "Best of 5. Read your opponent.",
    },
    battleship: { name: "Battleship", tagline: "Hide your fleet. Sink theirs." },
    ludo: { name: "Ludo", tagline: "Race home. Free play only." },
  } satisfies Record<GameId, { name: string; tagline: string }>,
};
