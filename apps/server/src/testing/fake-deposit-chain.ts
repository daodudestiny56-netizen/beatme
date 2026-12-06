import { createHash, randomBytes } from "node:crypto";

import type { DepositCell, DepositChain } from "../wallet/deposit-chain.js";

/** Deposit addresses in memory: tests "send" CKB to a user and watch it get credited. */
export class FakeDepositChain implements DepositChain {
  private readonly cells = new Map<string, DepositCell[]>();
  readonly swept: string[] = [];
  /** Set to false to keep cells in place after a sweep (as if the sweep were still pending). */
  sweepWorks = true;

  /** Someone sends `capacity` shannons to the user's deposit address. */
  send(userId: string, capacity: bigint): DepositCell {
    const cell = { txHash: `0x${randomBytes(32).toString("hex")}`, index: 0, capacity };
    this.cells.set(userId, [...(this.cells.get(userId) ?? []), cell]);
    return cell;
  }

  addressFor(userId: string): Promise<string> {
    const tag = createHash("sha256").update(userId).digest("hex").slice(0, 40);
    return Promise.resolve(`ckt1qzda0cr08m85hc8jlnfp3zer7xulejywt49kt2rr0vthywaa50xwsq${tag}`);
  }

  cellsFor(userId: string): Promise<DepositCell[]> {
    return Promise.resolve([...(this.cells.get(userId) ?? [])]);
  }

  /** Cells sent but not yet "confirmed": invisible to cellsFor, like a deposit 1 block deep. */
  readonly unconfirmed = new Map<string, DepositCell[]>();

  sweep(userId: string, cells: DepositCell[]): Promise<string | null> {
    if (cells.length === 0) return Promise.resolve(null);
    this.swept.push(userId);
    if (this.sweepWorks) {
      const taken = new Set(cells.map((c) => `${c.txHash}:${c.index}`));
      this.cells.set(
        userId,
        (this.cells.get(userId) ?? []).filter((c) => !taken.has(`${c.txHash}:${c.index}`)),
      );
    }
    return Promise.resolve(`0x${randomBytes(32).toString("hex")}`);
  }

  /** A deposit that only becomes visible (confirmed) later. */
  sendUnconfirmed(userId: string, capacity: bigint): DepositCell {
    const cell = { txHash: `0x${randomBytes(32).toString("hex")}`, index: 0, capacity };
    this.unconfirmed.set(userId, [...(this.unconfirmed.get(userId) ?? []), cell]);
    return cell;
  }

  /** The unconfirmed deposits reach the required depth. */
  confirm(userId: string) {
    this.cells.set(userId, [
      ...(this.cells.get(userId) ?? []),
      ...(this.unconfirmed.get(userId) ?? []),
    ]);
    this.unconfirmed.delete(userId);
  }
}
