/**
 * Dev tool: sends testnet CKB from the treasury to an address, e.g. to test a deposit without
 * waiting on the public faucet. Reads TREASURY_PRIVATE_KEY from .env; testnet only.
 *
 *   pnpm --filter @beatme/server exec tsx scripts/send-testnet.ts <address> <ckb>
 */
import { existsSync } from "node:fs";

import { ccc } from "@ckb-ccc/core";

if (existsSync(".env")) process.loadEnvFile(".env");
const [address, ckb] = process.argv.slice(2);
const key = process.env.TREASURY_PRIVATE_KEY;
if (!address || !ckb || !key) {
  console.error("usage: send-testnet.ts <ckt1 address> <ckb>  (needs TREASURY_PRIVATE_KEY)");
  process.exit(1);
}
if (!address.startsWith("ckt1")) {
  console.error("testnet addresses only (ckt1...)");
  process.exit(1);
}

const client = new ccc.ClientPublicTestnet();
const signer = new ccc.SignerCkbPrivateKey(client, `0x${key.replace(/^0x/, "")}`);
const { script } = await ccc.Address.fromString(address, client);
const tx = ccc.Transaction.from({ outputs: [{ lock: script, capacity: ccc.fixedPointFrom(ckb) }] });
await tx.completeInputsByCapacity(signer);
await tx.completeFeeBy(signer);
const hash = await signer.sendTransaction(tx);
console.log(hash);
await client.waitTransaction(hash, 0, 180_000);
console.log("committed");
// The CKB client keeps a connection open; leave once the job is done.
process.exit(0);
