import { ccc } from "@ckb-ccc/core";

/** Pays CKB on-chain. Withdrawals use it after the user's Fiber payment to the hub succeeds. */
export interface OnchainSender {
  /** Sends `amount` shannons to `address` and returns the transaction hash. */
  send(address: string, amount: bigint): Promise<string>;
}

/** How long to wait for the previous treasury transaction to be committed. */
const COMMIT_TIMEOUT_MS = 3 * 60_000;

/**
 * A treasury wallet on CKB testnet, signing with a plain-hex private key.
 *
 * Sends are serialised: each one first waits until the previous treasury transaction is
 * committed. Otherwise a second withdrawal a few seconds later tries to spend the first one's
 * change before the node knows it, and fails with TransactionFailedToResolve (seen on testnet).
 * The caller still gets its transaction hash as soon as its own transaction is sent.
 */
export function treasurySender(privateKeyHex: string): OnchainSender {
  const client = new ccc.ClientPublicTestnet();
  const signer = new ccc.SignerCkbPrivateKey(client, `0x${privateKeyHex}`);
  let previous: Promise<unknown> = Promise.resolve();

  const sendNow = async (address: string, amount: bigint) => {
    const { script } = await ccc.Address.fromString(address, client);
    const tx = ccc.Transaction.from({ outputs: [{ lock: script, capacity: amount }] });
    await tx.completeInputsByCapacity(signer);
    await tx.completeFeeBy(signer);
    return signer.sendTransaction(tx);
  };

  return {
    send(address, amount) {
      const sent = previous.then(() => sendNow(address, amount));
      // The next send waits for this one to be committed, whether or not it succeeded.
      previous = sent
        .then((hash) => client.waitTransaction(hash, 0, COMMIT_TIMEOUT_MS))
        .catch(() => undefined);
      return sent;
    },
  };
}
