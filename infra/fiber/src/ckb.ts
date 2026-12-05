import { ccc } from "@ckb-ccc/core";

let client: ccc.Client | undefined;

/** Public CKB testnet RPC, the same endpoint the testnet config gives fnn. */
export function testnet(): ccc.Client {
  client ??= new ccc.ClientPublicTestnet();
  return client;
}

/** A signer for a plain-hex private key (no 0x), the format fnn's ckb/key uses. */
export const signerFor = (keyHex: string) => new ccc.SignerCkbPrivateKey(testnet(), `0x${keyHex}`);

export async function addressOf(keyHex: string): Promise<string> {
  return (await signerFor(keyHex).getRecommendedAddressObj()).toString();
}

/** On-chain CKB held by an address (cells with no type script). */
export async function balanceOf(address: string): Promise<bigint> {
  const { script } = await ccc.Address.fromString(address, testnet());
  return testnet().getBalanceSingle(script);
}

/** Sends CKB from `fromKeyHex` to several addresses in one transaction. Returns the tx hash. */
export async function transfer(
  fromKeyHex: string,
  outputs: readonly { address: string; amount: bigint }[],
): Promise<string> {
  const signer = signerFor(fromKeyHex);
  const tx = ccc.Transaction.from({
    outputs: await Promise.all(
      outputs.map(async ({ address, amount }) => ({
        lock: (await ccc.Address.fromString(address, testnet())).script,
        capacity: amount,
      })),
    ),
  });
  await tx.completeInputsByCapacity(signer);
  await tx.completeFeeBy(signer);
  return signer.sendTransaction(tx);
}

export const formatCkb = (shannons: bigint): string => `${ccc.fixedPointToString(shannons)} CKB`;
