import { createHmac } from "node:crypto";

import { ccc } from "@ckb-ccc/core";

/** A plain CKB cell (no type script, no data) sitting at a deposit address. */
export interface DepositCell {
  txHash: string;
  index: number;
  capacity: bigint;
}

/** What the deposit service needs from CKB. Tests use an in-memory version. */
export interface DepositChain {
  /** The user's own deposit address. The same user always gets the same address. */
  addressFor(userId: string): Promise<string>;
  /** Plain CKB cells currently at the user's deposit address. */
  cellsFor(userId: string): Promise<DepositCell[]>;
  /**
   * Moves exactly these cells (already recorded as deposits) to the treasury; returns the tx
   * hash. Never anything else: a cell not yet recorded must stay until it is credited.
   */
  sweep(userId: string, cells: DepositCell[]): Promise<string | null>;
}

/** Below this a sweep could not pay a 61 CKB cell plus its fee from the cells alone. */
const MIN_SWEEP = 62n * 100_000_000n;

/** A deposit counts once its transaction is this many blocks deep (about 30 s on testnet). */
const CONFIRMATIONS = 3n;

/**
 * Deposit addresses on CKB testnet. Each user's address comes from a private key derived from the
 * treasury key and their user id (HMAC-SHA256), so nothing extra is stored and only the server
 * can move what arrives there.
 */
export function testnetDepositChain(treasuryKeyHex: string): DepositChain {
  const client = new ccc.ClientPublicTestnet();
  const treasury = new ccc.SignerCkbPrivateKey(client, `0x${treasuryKeyHex}`);
  const signerFor = (userId: string) =>
    new ccc.SignerCkbPrivateKey(
      client,
      `0x${createHmac("sha256", Buffer.from(treasuryKeyHex, "hex")).update(`beatme/deposit/${userId}`).digest("hex")}`,
    );

  return {
    addressFor: (userId) => signerFor(userId).getRecommendedAddress(),

    async cellsFor(userId) {
      const { script } = await signerFor(userId).getRecommendedAddressObj();
      const tip = await client.getTip();
      const depth = new Map<string, bigint>();
      const cells: DepositCell[] = [];
      for await (const cell of client.findCellsByLock(script, null, true)) {
        // Only plain CKB counts: a cell with a type script or data is a token or something else.
        if (cell.cellOutput.type || cell.outputData !== "0x") continue;
        // Only deposits buried a few blocks deep, so a chain reorganisation cannot undo one.
        const txHash = cell.outPoint.txHash;
        if (!depth.has(txHash)) {
          const block = (await client.getTransaction(txHash))?.blockNumber;
          depth.set(txHash, block === undefined ? -1n : tip - block);
        }
        if (depth.get(txHash)! < CONFIRMATIONS) continue;
        cells.push({
          txHash: cell.outPoint.txHash,
          index: Number(cell.outPoint.index),
          capacity: cell.cellOutput.capacity,
        });
      }
      return cells;
    },

    async sweep(userId, cells) {
      if (cells.length === 0) return null;
      const signer = signerFor(userId);
      const { script: treasuryLock } = await treasury.getRecommendedAddressObj();
      // Spend exactly the recorded cells into one treasury output and take the fee out of that
      // output, so no other input is ever added. Too little to cover a cell plus fee: leave it.
      const total = cells.reduce((sum, c) => sum + c.capacity, 0n);
      if (total < MIN_SWEEP) return null;
      const tx = ccc.Transaction.from({
        inputs: cells.map((c) => ({ previousOutput: { txHash: c.txHash, index: c.index } })),
        outputs: [{ lock: treasuryLock, capacity: total }],
      });
      await tx.completeFeeChangeToOutput(signer, 0);
      if (tx.inputs.length !== cells.length) throw new Error("sweep would spend other cells");
      return signer.sendTransaction(tx);
    },
  };
}
