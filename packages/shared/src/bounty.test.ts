import { describe, expect, it } from "vitest";

import {
  BOUNTY_EVENTS,
  BOUNTY_STATUSES,
  BOUNTY_MAX,
  BountyTransitionError,
  bountyCapFor,
  canTransitionBounty,
  isBountyFundsLocked,
  isTerminalBountyStatus,
  payoutForOutcome,
  transitionBounty,
  type BountyEvent,
  type BountyStatus,
} from "./bounty.js";
import type { GameOutcome } from "./outcome.js";

const PAID = "1000000000";
const FREE = "0";

/** Every legal transition. Anything not listed here must be rejected. */
const LEGAL: Record<"paid" | "free", [BountyStatus, BountyEvent, BountyStatus][]> = {
  paid: [
    ["posted", "accept", "accepted"],
    ["posted", "cancel", "cancelled"],
    ["accepted", "start_lock", "locking"],
    ["accepted", "lock_failed", "lock_failed"],
    ["locking", "lock_succeeded", "locked"],
    ["locking", "lock_failed", "lock_failed"],
    ["locked", "start_game", "in_game"],
    ["locked", "release", "released"],
    ["in_game", "settle", "paid"],
    ["in_game", "release", "released"],
  ],
  free: [
    ["posted", "accept", "accepted"],
    ["posted", "cancel", "cancelled"],
    ["accepted", "start_game", "in_game"],
    ["in_game", "finish", "finished"],
  ],
};

describe("bounty state machine", () => {
  for (const kind of ["paid", "free"] as const) {
    const amount = kind === "paid" ? PAID : FREE;

    describe(`${kind} bounties`, () => {
      for (const status of BOUNTY_STATUSES) {
        for (const event of BOUNTY_EVENTS) {
          const legal = LEGAL[kind].find(([from, ev]) => from === status && ev === event);

          if (legal) {
            it(`${status} --${event}--> ${legal[2]}`, () => {
              expect(transitionBounty({ status, amount }, event)).toBe(legal[2]);
              expect(canTransitionBounty({ status, amount }, event)).toBe(true);
            });
          } else {
            it(`rejects ${event} from ${status}`, () => {
              expect(() => transitionBounty({ status, amount }, event)).toThrow(
                BountyTransitionError,
              );
              expect(canTransitionBounty({ status, amount }, event)).toBe(false);
            });
          }
        }
      }
    });
  }

  it("never leaves a terminal status", () => {
    for (const status of BOUNTY_STATUSES.filter(isTerminalBountyStatus)) {
      for (const event of BOUNTY_EVENTS) {
        expect(canTransitionBounty({ status, amount: PAID }, event)).toBe(false);
        expect(canTransitionBounty({ status, amount: FREE }, event)).toBe(false);
      }
    }
  });

  it("explains a rejected transition", () => {
    expect(() => transitionBounty({ status: "posted", amount: PAID }, "settle")).toThrow(
      'Cannot apply "settle" to a paid bounty in "posted"',
    );
  });

  it("knows when the challenger's funds are locked", () => {
    const locked = BOUNTY_STATUSES.filter(isBountyFundsLocked);
    expect(locked).toEqual(["locking", "locked", "in_game"]);
  });
});

describe("payoutForOutcome", () => {
  const challengerSeat = 0;
  const cases: [string, GameOutcome, "settle" | "release"][] = [
    ["opponent wins by the rules", { kind: "win", winner: 1, reason: "rules" }, "settle"],
    ["challenger resigns", { kind: "win", winner: 1, reason: "resign" }, "settle"],
    ["challenger runs out of time", { kind: "win", winner: 1, reason: "timeout" }, "settle"],
    ["challenger abandons the game", { kind: "win", winner: 1, reason: "abandon" }, "settle"],
    ["challenger wins", { kind: "win", winner: 0, reason: "rules" }, "release"],
    ["opponent abandons the game", { kind: "win", winner: 0, reason: "abandon" }, "release"],
    ["draw by the rules", { kind: "draw", reason: "rules" }, "release"],
    ["draw by agreement", { kind: "draw", reason: "agreement" }, "release"],
    ["game flagged for cheating", { kind: "void", reason: "flagged" }, "release"],
    ["server fault", { kind: "void", reason: "server_error" }, "release"],
  ];

  for (const [name, outcome, expected] of cases) {
    it(`${name}: ${expected}`, () => {
      expect(payoutForOutcome(outcome, challengerSeat)).toBe(expected);
    });
  }

  it("works when the challenger sits in seat 1", () => {
    expect(payoutForOutcome({ kind: "win", winner: 0, reason: "rules" }, 1)).toBe("settle");
    expect(payoutForOutcome({ kind: "win", winner: 1, reason: "rules" }, 1)).toBe("release");
  });
});

describe("bountyCapFor", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const ago = (hours: number) => new Date(now - hours * 3_600_000);
  const CKB = 100_000_000n;

  it("starts new accounts at 50 CKB", () => {
    expect(bountyCapFor(ago(0), now)).toBe(50n * CKB);
    expect(bountyCapFor(ago(23.9), now)).toBe(50n * CKB);
  });

  it("raises the cap to 200 CKB after a day and to the maximum after a week", () => {
    expect(bountyCapFor(ago(24), now)).toBe(200n * CKB);
    expect(bountyCapFor(ago(7 * 24 - 1), now)).toBe(200n * CKB);
    expect(bountyCapFor(ago(7 * 24), now)).toBe(BOUNTY_MAX);
    expect(bountyCapFor(ago(400 * 24).toISOString(), now)).toBe(BOUNTY_MAX);
  });
});
