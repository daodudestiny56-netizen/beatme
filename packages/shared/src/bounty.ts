import { z } from "zod";

import { IdSchema, SeatSchema, TimestampSchema, type Seat } from "./common.js";
import { GameIdSchema, TimeControlSchema } from "./games.js";
import { SHANNONS_PER_CKB, ShannonsSchema } from "./money.js";
import type { GameOutcome } from "./outcome.js";
import { PublicUserSchema } from "./user.js";

/** Smallest and largest bounty for the hackathon build; new accounts have lower caps (below). */
export const BOUNTY_MIN = 1n * SHANNONS_PER_CKB;
export const BOUNTY_MAX = 1_000n * SHANNONS_PER_CKB;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The largest bounty an account may post grows with its age (PRD section 12): fresh accounts are
 * where most cheating comes from, so they start small. Ordered from the oldest tier down.
 */
export const BOUNTY_CAP_TIERS: readonly { minAgeMs: number; cap: bigint }[] = [
  { minAgeMs: 7 * DAY_MS, cap: BOUNTY_MAX },
  { minAgeMs: DAY_MS, cap: 200n * SHANNONS_PER_CKB },
  { minAgeMs: 0, cap: 50n * SHANNONS_PER_CKB },
];

/** The bounty cap for an account created at `createdAt`. */
export function bountyCapFor(createdAt: Date | string, now = Date.now()): bigint {
  const age = now - new Date(createdAt).getTime();
  return (BOUNTY_CAP_TIERS.find((tier) => age >= tier.minAgeMs) ?? BOUNTY_CAP_TIERS.at(-1)!).cap;
}

/** How many open (publicly listed) bounties one account may have waiting at once. */
export const OPEN_BOUNTY_LIMIT = 3;

/** A bounty that stays `posted` this long without being accepted is cancelled. */
export const BOUNTY_POSTED_TTL_MS = 24 * 60 * 60 * 1000;

export const BOUNTY_STATUSES = [
  "posted",
  "accepted",
  "locking",
  "locked",
  "in_game",
  "paid",
  "released",
  "finished",
  "lock_failed",
  "cancelled",
] as const;
export const BountyStatusSchema = z.enum(BOUNTY_STATUSES);
export type BountyStatus = z.infer<typeof BountyStatusSchema>;

/**
 * `friend`: unlisted, anyone with the link can accept.
 * `open`: listed on the open bounties board.
 */
export const BountyModeSchema = z.enum(["friend", "open"]);
export type BountyMode = z.infer<typeof BountyModeSchema>;

export const BountySchema = z.object({
  id: IdSchema,
  gameId: GameIdSchema,
  /** "0" means free play: no Fiber payment at all. */
  amount: ShannonsSchema,
  mode: BountyModeSchema,
  status: BountyStatusSchema,
  challenger: PublicUserSchema,
  opponent: PublicUserSchema.nullable(),
  challengerSeat: SeatSchema,
  /** Each player's clock, chosen by the challenger. */
  clock: TimeControlSchema,
  /** Set once the game room exists (from `locked`, or `accepted` for free play). */
  gameRoomId: IdSchema.nullable(),
  createdAt: TimestampSchema,
  updatedAt: TimestampSchema,
  /** When a `posted` bounty is cancelled automatically. */
  expiresAt: TimestampSchema,
});
export type Bounty = z.infer<typeof BountySchema>;

export const isFreePlay = (bounty: Pick<Bounty, "amount">): boolean => bounty.amount === "0";

// ---------------------------------------------------------------------------
// State machine
// ---------------------------------------------------------------------------

export const BOUNTY_EVENTS = [
  "accept",
  "cancel",
  "start_lock",
  "lock_succeeded",
  "lock_failed",
  "start_game",
  "settle",
  "release",
  "finish",
] as const;
export type BountyEvent = (typeof BOUNTY_EVENTS)[number];

interface TransitionRule {
  to: BountyStatus;
  /** Statuses this event is allowed from, for paid bounties and for free play. */
  paid: readonly BountyStatus[];
  free: readonly BountyStatus[];
}

/**
 * Paid:  posted -> accepted -> locking -> locked -> in_game -> paid | released
 * Free:  posted -> accepted -> in_game -> finished
 * Side exits: posted -> cancelled; accepted | locking -> lock_failed; locked -> released (no game).
 */
const TRANSITIONS: Readonly<Record<BountyEvent, TransitionRule>> = {
  accept: { to: "accepted", paid: ["posted"], free: ["posted"] },
  cancel: { to: "cancelled", paid: ["posted"], free: ["posted"] },
  start_lock: { to: "locking", paid: ["accepted"], free: [] },
  lock_succeeded: { to: "locked", paid: ["locking"], free: [] },
  lock_failed: { to: "lock_failed", paid: ["accepted", "locking"], free: [] },
  start_game: { to: "in_game", paid: ["locked"], free: ["accepted"] },
  settle: { to: "paid", paid: ["in_game"], free: [] },
  release: { to: "released", paid: ["locked", "in_game"], free: [] },
  finish: { to: "finished", paid: [], free: ["in_game"] },
};

const TERMINAL: ReadonlySet<BountyStatus> = new Set([
  "paid",
  "released",
  "finished",
  "lock_failed",
  "cancelled",
]);

export class BountyTransitionError extends Error {
  constructor(
    readonly status: BountyStatus,
    readonly event: BountyEvent,
    readonly free: boolean,
  ) {
    super(`Cannot apply "${event}" to a ${free ? "free-play" : "paid"} bounty in "${status}"`);
    this.name = "BountyTransitionError";
  }
}

function nextStatus(status: BountyStatus, event: BountyEvent, free: boolean): BountyStatus | null {
  const rule = TRANSITIONS[event];
  return (free ? rule.free : rule.paid).includes(status) ? rule.to : null;
}

/** Returns the next status, or throws `BountyTransitionError` if the event is not allowed. */
export function transitionBounty(
  bounty: Pick<Bounty, "status" | "amount">,
  event: BountyEvent,
): BountyStatus {
  const free = isFreePlay(bounty);
  const next = nextStatus(bounty.status, event, free);
  if (next === null) throw new BountyTransitionError(bounty.status, event, free);
  return next;
}

export function canTransitionBounty(
  bounty: Pick<Bounty, "status" | "amount">,
  event: BountyEvent,
): boolean {
  return nextStatus(bounty.status, event, isFreePlay(bounty)) !== null;
}

export const isTerminalBountyStatus = (status: BountyStatus): boolean => TERMINAL.has(status);

/** True while the challenger's money is (or may be) held in a Fiber hold invoice. */
export const isBountyFundsLocked = (status: BountyStatus): boolean =>
  status === "locking" || status === "locked" || status === "in_game";

// ---------------------------------------------------------------------------
// Payout rule
// ---------------------------------------------------------------------------

/**
 * What the referee does with a locked bounty when the game ends.
 * The opponent is paid only if they won. Everything else releases the challenger's funds.
 * Abandoning or timing out counts as a loss for the player who left, so a losing challenger
 * cannot escape by closing the tab.
 */
export function payoutForOutcome(outcome: GameOutcome, challengerSeat: Seat): "settle" | "release" {
  return outcome.kind === "win" && outcome.winner !== challengerSeat ? "settle" : "release";
}
